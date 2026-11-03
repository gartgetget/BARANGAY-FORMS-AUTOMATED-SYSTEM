import express, { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import path from 'path';
import { fileURLToPath } from 'url';
import 'dotenv/config';
import {
  connectDb,
  closeDb,
  getDb,
  col,
  getNextId,
  toApp,
  toAppList,
  COLLECTIONS,
} from './server/db.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET?.trim();
  if (!secret) {
    throw new Error('JWT_SECRET must be configured.');
  }
  return secret;
}

interface AuthUser {
  id: number;
  email: string;
  role: 'resident' | 'staff' | 'admin';
  full_name: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

const ALLOWED_STATUSES = ['Submitted', 'Under Review', 'Needs Correction', 'Approved', 'Ready for Pickup', 'Released', 'Rejected'];

const toObjectIdValue = (value: string | number): number => {
  const n = typeof value === 'number' ? value : parseInt(String(value), 10);
  if (Number.isNaN(n)) {
    throw Object.assign(new Error('Invalid numeric id.'), { status: 400 });
  }
  return n;
};

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));
  app.use('/api', async (_req: Request, res: Response, next: NextFunction) => {
    if (!process.env.MONGODB_URI?.trim()) {
      return res.status(503).json({
        error: 'Server setup incomplete: add MONGODB_URI to the Vercel environment variables.',
      });
    }

    try {
      await connectDb();
      next();
    } catch (err) {
      const errorName = err instanceof Error ? err.name : 'UnknownError';
      const errorCode =
        typeof err === 'object' && err !== null && 'code' in err
          ? String(err.code)
          : undefined;
      console.error('[Barangay Kaong System] API database initialization failed:', {
        errorName,
        errorCode,
      });

      let error = 'Database setup failed. Check the Vercel function logs for the error type.';
      if (errorName === 'MongoParseError') {
        error = 'MONGODB_URI is not a valid MongoDB connection string.';
      } else if (errorCode === '18' || errorCode === '8000') {
        error = 'MongoDB authentication failed. Verify the database username and password in MONGODB_URI.';
      } else if (errorName === 'MongoServerSelectionError') {
        error = 'Cannot reach MongoDB. Verify the Atlas network access list allows Vercel and check MONGODB_URI.';
      } else if (err instanceof Error && err.message.includes('SEED_')) {
        error = err.message;
      }

      res.status(503).json({
        error,
      });
    }
  });

  // Auth Middleware
  const authenticateToken = (req: Request, res: Response, next: NextFunction) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
      return res.status(401).json({ error: 'Authentication required. Please sign in.' });
    }

    try {
      const decoded = jwt.verify(token, getJwtSecret()) as AuthUser;
      req.user = decoded;
      next();
    } catch {
      return res.status(403).json({ error: 'Invalid or expired session. Please log in again.' });
    }
  };

  const requireStaffOrAdmin = (req: Request, res: Response, next: NextFunction) => {
    if (!req.user || (req.user.role !== 'staff' && req.user.role !== 'admin')) {
      return res.status(403).json({ error: 'Access denied. Barangay staff privileges required.' });
    }
    next();
  };

  // --- AUTH ROUTES ---

  // Register
  app.post('/api/auth/register', async (req: Request, res: Response) => {
    try {
      const { full_name, email, password, contact_number, address_purok, birthdate, civil_status } = req.body;

      if (!full_name || !email || !password || !contact_number || !address_purok) {
        return res.status(400).json({ error: 'Please provide full name, email, password, contact number, and Purok address.' });
      }

      if (password.length < 6) {
        return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
      }

      const normalizedEmail = String(email).toLowerCase().trim();
      const existingUser = await col(COLLECTIONS.users).findOne({ email: normalizedEmail });
      if (existingUser) {
        return res.status(409).json({ error: 'An account with this email address already exists.' });
      }

      const passwordHash = await bcrypt.hash(password, 10);
      const now = new Date();
      const newId = await getNextId(getDb(), COLLECTIONS.users);

      await col(COLLECTIONS.users).insertOne({
        _id: newId,
        email: normalizedEmail,
        password_hash: passwordHash,
        full_name: String(full_name).trim(),
        role: 'resident',
        contact_number: String(contact_number).trim(),
        address_purok: String(address_purok).trim(),
        birthdate: birthdate || null,
        civil_status: civil_status || 'Single',
        is_verified: 1,
        created_at: now,
      });

      const newUser = await col(COLLECTIONS.users).findOne(
        { _id: newId },
        { projection: { password_hash: 0 } }
      );

      const safeUser = toApp(newUser);

      const token = jwt.sign(
        { id: newId, email: safeUser!.email, role: safeUser!.role, full_name: safeUser!.full_name },
        getJwtSecret(),
        { expiresIn: '7d' }
      );

      return res.status(201).json({
        message: 'Registration successful! Welcome to Barangay Kaong Services.',
        user: safeUser,
        token
      });
    } catch (err: any) {
      console.error('Registration error:', err);
      if (err.code === 11000) {
        return res.status(409).json({ error: 'An account with this email address already exists.' });
      }
      return res.status(500).json({ error: 'Failed to complete registration: ' + err.message });
    }
  });

  // Login
  app.post('/api/auth/login', async (req: Request, res: Response) => {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        return res.status(400).json({ error: 'Email and password are required.' });
      }

      const user = await col(COLLECTIONS.users).findOne({ email: String(email).toLowerCase().trim() });
      if (!user) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      const passwordValid = await bcrypt.compare(password, user.password_hash);
      if (!passwordValid) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      const token = jwt.sign(
        { id: user._id, email: user.email, role: user.role, full_name: user.full_name },
        getJwtSecret(),
        { expiresIn: '7d' }
      );

      const { _id, password_hash: _, ...rest } = user;
      const safeUser = { ...rest, id: _id };

      return res.json({
        message: 'Logged in successfully.',
        user: safeUser,
        token
      });
    } catch (err: any) {
      console.error('Login error:', err);
      return res.status(500).json({ error: 'Authentication failed: ' + err.message });
    }
  });

  // Get current session
  app.get('/api/auth/me', authenticateToken, async (req: Request, res: Response) => {
    const user = await col(COLLECTIONS.users).findOne(
      { _id: toObjectIdValue(req.user!.id) },
      { projection: { password_hash: 0 } }
    );

    if (!user) {
      return res.status(404).json({ error: 'User account not found.' });
    }

    return res.json({ user: toApp(user) });
  });

  // --- DOCUMENT CATALOG & REQUIREMENTS ---

  // List all documents with their requirements
  app.get('/api/documents', async (_req: Request, res: Response) => {
    try {
      const docs = await col(COLLECTIONS.documents).find({ is_active: 1 }).sort({ _id: 1 }).toArray();
      const reqs = await col(COLLECTIONS.requirements).find({}).sort({ _id: 1 }).toArray();

      const documentsWithRequirements = toAppList(docs).map(doc => ({
        ...doc,
        requirements: toAppList(reqs.filter(r => r.document_id === doc.id))
      }));

      return res.json({ documents: documentsWithRequirements });
    } catch (err: any) {
      return res.status(500).json({ error: 'Failed to retrieve documents: ' + err.message });
    }
  });

  // Get single document with requirements
  app.get('/api/documents/:id', async (req: Request, res: Response) => {
    try {
      const doc = await col(COLLECTIONS.documents).findOne({ _id: toObjectIdValue(req.params.id) });
      if (!doc) {
        return res.status(404).json({ error: 'Document not found.' });
      }
      const requirements = await col(COLLECTIONS.requirements)
        .find({ document_id: doc._id })
        .sort({ _id: 1 })
        .toArray();
      return res.json({ document: { ...toApp(doc), requirements: toAppList(requirements) } });
    } catch (err: any) {
      if ((err as any).status === 400) {
        return res.status(400).json({ error: err.message });
      }
      return res.status(500).json({ error: 'Failed to retrieve document: ' + err.message });
    }
  });

  // Staff/Admin: Add requirement to a document
  app.post('/api/documents/:id/requirements', authenticateToken, requireStaffOrAdmin, async (req: Request, res: Response) => {
    try {
      const { title, tagalog_title, description, is_mandatory } = req.body;
      if (!title) {
        return res.status(400).json({ error: 'Requirement title is required.' });
      }

      const doc = await col(COLLECTIONS.documents).findOne({ _id: toObjectIdValue(req.params.id) });
      if (!doc) {
        return res.status(404).json({ error: 'Document not found.' });
      }

      const newId = await getNextId(getDb(), COLLECTIONS.requirements);
      await col(COLLECTIONS.requirements).insertOne({
        _id: newId,
        document_id: doc._id,
        title: String(title).trim(),
        tagalog_title: tagalog_title ? String(tagalog_title).trim() : String(title).trim(),
        description: description || '',
        is_mandatory: is_mandatory === false ? 0 : 1,
        created_at: new Date(),
      });

      const newRequirement = await col(COLLECTIONS.requirements).findOne({ _id: newId });
      return res.status(201).json({ requirement: toApp(newRequirement), message: 'Requirement added successfully.' });
    } catch (err: any) {
      return res.status(500).json({ error: 'Failed to add requirement: ' + err.message });
    }
  });

  // Staff/Admin: Update requirement
  app.put('/api/requirements/:id', authenticateToken, requireStaffOrAdmin, async (req: Request, res: Response) => {
    try {
      const { title, tagalog_title, description, is_mandatory } = req.body;
      const existing = await col(COLLECTIONS.requirements).findOne({ _id: toObjectIdValue(req.params.id) });
      if (!existing) {
        return res.status(404).json({ error: 'Requirement not found.' });
      }

      const $set: Record<string, any> = {};
      if (title !== undefined) $set.title = String(title).trim();
      if (tagalog_title !== undefined) $set.tagalog_title = String(tagalog_title).trim();
      if (description !== undefined) $set.description = description;
      if (is_mandatory !== undefined) $set.is_mandatory = is_mandatory ? 1 : 0;

      if (Object.keys($set).length > 0) {
        await col(COLLECTIONS.requirements).updateOne({ _id: existing._id }, { $set });
      }

      const updated = await col(COLLECTIONS.requirements).findOne({ _id: existing._id });
      return res.json({ requirement: toApp(updated), message: 'Requirement updated successfully.' });
    } catch (err: any) {
      return res.status(500).json({ error: 'Failed to update requirement: ' + err.message });
    }
  });

  // Staff/Admin: Delete requirement
  app.delete('/api/requirements/:id', authenticateToken, requireStaffOrAdmin, async (req: Request, res: Response) => {
    try {
      const existing = await col(COLLECTIONS.requirements).findOne({ _id: toObjectIdValue(req.params.id) });
      if (!existing) {
        return res.status(404).json({ error: 'Requirement not found.' });
      }

      await col(COLLECTIONS.requirements).deleteOne({ _id: existing._id });
      return res.json({ message: 'Requirement deleted successfully.' });
    } catch (err: any) {
      return res.status(500).json({ error: 'Failed to delete requirement: ' + err.message });
    }
  });

  // --- RESIDENT REQUEST SUBMISSION & TRACKING ---

  // Submit a new document request with user input and uploads
  app.post('/api/requests', authenticateToken, async (req: Request, res: Response) => {
    try {
      const userId = req.user!.id;
      const {
        document_id,
        purpose,
        specific_details,
        authorized_pickup,
        uploads
      } = req.body;

      if (!document_id || !purpose) {
        return res.status(400).json({ error: 'Document selection and purpose are required.' });
      }

      const document = await col(COLLECTIONS.documents).findOne({ _id: toObjectIdValue(document_id), is_active: 1 });
      if (!document) {
        return res.status(404).json({ error: 'Selected document does not exist or is inactive.' });
      }

      // Generate sequential Queue Number and Tracking Number
      const totalRequests = await col(COLLECTIONS.requests).countDocuments();
      const queueNumber = totalRequests + 1;
      const padNum = String(queueNumber).padStart(4, '0');
      const trackingNumber = `KNG-${new Date().getFullYear()}-${padNum}`;
      const now = new Date();

      const requestId = await getNextId(getDb(), COLLECTIONS.requests);

      // Insert Request
      await col(COLLECTIONS.requests).insertOne({
        _id: requestId,
        tracking_number: trackingNumber,
        user_id: userId,
        document_id: document._id,
        purpose: String(purpose).trim(),
        specific_details: specific_details ? String(specific_details).trim() : null,
        status: 'Submitted',
        staff_remarks: null,
        payment_verified: false,
        document_generated: false,
        queue_number: queueNumber,
        created_at: now,
        updated_at: now,
      });

      // Insert Initial Status History
      await col(COLLECTIONS.statusHistory).insertOne({
        _id: await getNextId(getDb(), COLLECTIONS.statusHistory),
        request_id: requestId,
        changed_by_user_id: userId,
        previous_status: null,
        new_status: 'Submitted',
        remarks: 'Request submitted online by resident. Waiting for staff review in first-come first-served queue.',
        created_at: now,
      });

      // Insert Authorized Pickup if specified
      if (authorized_pickup && authorized_pickup.authorized_name) {
        await col(COLLECTIONS.authorizedPickups).insertOne({
          _id: await getNextId(getDb(), COLLECTIONS.authorizedPickups),
          request_id: requestId,
          authorized_name: String(authorized_pickup.authorized_name).trim(),
          relationship: String(authorized_pickup.relationship).trim(),
          valid_id_type: String(authorized_pickup.valid_id_type).trim(),
          valid_id_number: authorized_pickup.valid_id_number ? String(authorized_pickup.valid_id_number).trim() : 'Presented at Pickup',
          contact_number: authorized_pickup.contact_number ? String(authorized_pickup.contact_number).trim() : '',
          created_at: now,
        });
      }

      // Insert Uploaded Requirements / ID Files
      if (Array.isArray(uploads) && uploads.length > 0) {
        const uploadDocs = [];
        for (const file of uploads) {
          if (file.file_name && file.file_url) {
            uploadDocs.push({
              _id: await getNextId(getDb(), COLLECTIONS.uploads),
              request_id: requestId,
              requirement_id: file.requirement_id ? toObjectIdValue(file.requirement_id) : null,
              file_name: String(file.file_name),
              file_url: String(file.file_url),
              file_type: file.file_type || 'image/jpeg',
              file_size: Number(file.file_size) || 0,
              uploaded_at: now,
            });
          }
        }
        if (uploadDocs.length > 0) {
          await col(COLLECTIONS.uploads).insertMany(uploadDocs);
        }
      }

      const created = await col(COLLECTIONS.requests).findOne({ _id: requestId });
      const savedUploads = await col(COLLECTIONS.uploads).find({ request_id: requestId }).toArray();
      const savedPickup = await col(COLLECTIONS.authorizedPickups).findOne({ request_id: requestId });

      return res.status(201).json({
        message: 'Your document request has been successfully submitted and queued!',
        request: {
          ...toApp(created),
          uploads: toAppList(savedUploads),
          authorized_pickup: savedPickup ? toApp(savedPickup) : null
        }
      });
    } catch (err: any) {
      console.error('Request submission error:', err);
      if ((err as any).status === 400) {
        return res.status(400).json({ error: err.message });
      }
      if (err.code === 11000) {
        return res.status(409).json({ error: 'Duplicate tracking number generated. Please try again.' });
      }
      return res.status(500).json({ error: 'Failed to submit document request: ' + err.message });
    }
  });

  // Get current resident's requests
  app.get('/api/requests/my', authenticateToken, async (req: Request, res: Response) => {
    try {
      const userId = req.user!.id;
      const userRequests = await col(COLLECTIONS.requests)
        .find({ user_id: userId })
        .sort({ _id: -1 })
        .toArray();

      const fullRequests = [];
      for (const r of userRequests) {
        const document = await col(COLLECTIONS.documents).findOne(
          { _id: r.document_id },
          { projection: { name: 1, tagalog_name: 1, processing_fee: 1, processing_days: 1 } }
        );
        const reqUploads = await col(COLLECTIONS.uploads)
          .find({ request_id: r._id })
          .toArray();
        const pickup = await col(COLLECTIONS.authorizedPickups).findOne({ request_id: r._id });
        const history = await col(COLLECTIONS.statusHistory)
          .find({ request_id: r._id })
          .sort({ _id: 1 })
          .toArray();

        fullRequests.push({
          ...toApp(r),
          document_name: document?.name,
          document_tagalog_name: document?.tagalog_name,
          processing_fee: document?.processing_fee,
          processing_days: document?.processing_days,
          uploads: toAppList(reqUploads),
          authorized_pickup: pickup ? toApp(pickup) : null,
          history: toAppList(history),
        });
      }

      return res.json({ requests: fullRequests });
    } catch (err: any) {
      return res.status(500).json({ error: 'Failed to retrieve your requests: ' + err.message });
    }
  });

  // Staff/Admin: Monitor & handle ALL document requests
  app.get('/api/requests/all', authenticateToken, requireStaffOrAdmin, async (_req: Request, res: Response) => {
    try {
      const allRequests = await col(COLLECTIONS.requests).find({}).sort({ queue_number: 1 }).toArray();
      const users = await col(COLLECTIONS.users).find({}).toArray();
      const documents = await col(COLLECTIONS.documents).find({}).toArray();

      const userMap = new Map(users.map(u => [u._id, u]));
      const documentMap = new Map(documents.map(d => [d._id, d]));

      const enriched = [];
      for (const r of allRequests) {
        const resident = userMap.get(r.user_id);
        const document = documentMap.get(r.document_id);
        const uploadCount = await col(COLLECTIONS.uploads).countDocuments({ request_id: r._id });
        const hasPickup = await col(COLLECTIONS.authorizedPickups).countDocuments({ request_id: r._id });

        enriched.push({
          ...toApp(r),
          document_name: document?.name,
          document_tagalog_name: document?.tagalog_name,
          processing_fee: document?.processing_fee,
          processing_days: document?.processing_days,
          resident_name: resident?.full_name,
          resident_email: resident?.email,
          resident_contact: resident?.contact_number,
          resident_purok: resident?.address_purok,
          upload_count: uploadCount,
          has_pickup: hasPickup,
        });
      }

      return res.json({ requests: enriched });
    } catch (err: any) {
      return res.status(500).json({ error: 'Failed to retrieve all requests: ' + err.message });
    }
  });

  // Staff/Admin: Full details of a single request (uploads, pickups, history)
  app.get('/api/requests/:id/details', authenticateToken, requireStaffOrAdmin, async (req: Request, res: Response) => {
    try {
      const record = await col(COLLECTIONS.requests).findOne({ _id: toObjectIdValue(req.params.id) });
      if (!record) {
        return res.status(404).json({ error: 'Document request not found.' });
      }

      const document = await col(COLLECTIONS.documents).findOne({ _id: record.document_id });
      const resident = await col(COLLECTIONS.users).findOne({ _id: record.user_id });
      const uploads = await col(COLLECTIONS.uploads).find({ request_id: record._id }).toArray();
      const pickup = await col(COLLECTIONS.authorizedPickups).findOne({ request_id: record._id });

      const historyRaw = await col(COLLECTIONS.statusHistory)
        .find({ request_id: record._id })
        .sort({ _id: 1 })
        .toArray();
      const users = await col(COLLECTIONS.users).find({}).toArray();
      const userMap = new Map(users.map(u => [u._id, u]));

      const history = toAppList(historyRaw).map(h => ({
        ...h,
        changed_by_name: h.changed_by_user_id ? userMap.get(h.changed_by_user_id)?.full_name : undefined,
      }));

      return res.json({
        request: {
          ...toApp(record),
          document_name: document?.name,
          document_tagalog_name: document?.tagalog_name,
          processing_fee: document?.processing_fee,
          processing_days: document?.processing_days,
          resident_name: resident?.full_name,
          resident_email: resident?.email,
          resident_contact: resident?.contact_number,
          resident_purok: resident?.address_purok,
          uploads: toAppList(uploads),
          authorized_pickup: pickup ? toApp(pickup) : null,
          history,
        }
      });
    } catch (err: any) {
      if ((err as any).status === 400) {
        return res.status(400).json({ error: err.message });
      }
      return res.status(500).json({ error: 'Failed to retrieve request details: ' + err.message });
    }
  });

  const deleteRequestRecord = async (requestId: number) => {
    await col(COLLECTIONS.uploads).deleteMany({ request_id: requestId });
    await col(COLLECTIONS.authorizedPickups).deleteMany({ request_id: requestId });
    await col(COLLECTIONS.statusHistory).deleteMany({ request_id: requestId });
    await col(COLLECTIONS.requests).deleteOne({ _id: requestId });
  };

  app.delete('/api/requests/:id', authenticateToken, async (req: Request, res: Response) => {
    try {
      const requestId = toObjectIdValue(req.params.id);
      const existing = await col(COLLECTIONS.requests).findOne({ _id: requestId });

      if (!existing) {
        return res.status(404).json({ error: 'Document request not found.' });
      }

      if (req.user!.role === 'resident' && existing.user_id !== req.user!.id) {
        return res.status(403).json({ error: 'You can only delete your own requests.' });
      }

      await deleteRequestRecord(requestId);
      return res.json({ message: 'Request deleted successfully.' });
    } catch (err: any) {
      if ((err as any).status === 400) {
        return res.status(400).json({ error: err.message });
      }
      return res.status(500).json({ error: 'Failed to delete request: ' + err.message });
    }
  });

  app.delete('/api/requests/bulk-delete', authenticateToken, async (req: Request, res: Response) => {
    try {
      const { ids } = req.body;
      const requestIds = Array.isArray(ids)
        ? ids.map((value: any) => toObjectIdValue(value))
        : [];

      if (requestIds.length === 0) {
        return res.status(400).json({ error: 'Please select at least one request to delete.' });
      }

      const records = await col(COLLECTIONS.requests).find({ _id: { $in: requestIds } }).toArray();
      if (records.length === 0) {
        return res.status(404).json({ error: 'No matching requests found.' });
      }

      if (req.user!.role === 'resident') {
        const unauthorized = records.filter(record => record.user_id !== req.user!.id);
        if (unauthorized.length > 0) {
          return res.status(403).json({ error: 'You can only delete your own requests.' });
        }
      }

      for (const record of records) {
        await deleteRequestRecord(record._id);
      }

      return res.json({ message: `${records.length} request(s) deleted successfully.` });
    } catch (err: any) {
      if ((err as any).status === 400) {
        return res.status(400).json({ error: err.message });
      }
      return res.status(500).json({ error: 'Failed to delete selected requests: ' + err.message });
    }
  });

  // Staff/Admin: Handle a request (update status + remarks)
  app.put('/api/requests/:id/status', authenticateToken, requireStaffOrAdmin, async (req: Request, res: Response) => {
    try {
      const { status, remarks, payment_verified } = req.body;

      if (!status || !ALLOWED_STATUSES.includes(status)) {
        return res.status(400).json({ error: `Invalid status. Must be one of: ${ALLOWED_STATUSES.join(', ')}.` });
      }

      if ((status === 'Needs Correction' || status === 'Rejected') && !remarks || !String(remarks || '').trim()) {
        return res.status(400).json({ error: 'Staff remarks are required when marking a request as Needs Correction or Rejected.' });
      }

      const existing = await col(COLLECTIONS.requests).findOne({ _id: toObjectIdValue(req.params.id) });
      if (!existing) {
        return res.status(404).json({ error: 'Document request not found.' });
      }

      if (existing.status === 'Released' || existing.status === 'Rejected') {
        return res.status(409).json({ error: `This request is already finalized (${existing.status}) and can no longer be changed.` });
      }

      const normalizedPaymentVerified = Boolean(payment_verified);
      await col(COLLECTIONS.requests).updateOne(
        { _id: existing._id },
        {
          $set: {
            status,
            staff_remarks: remarks ? String(remarks).trim() : null,
            payment_verified: normalizedPaymentVerified,
            updated_at: new Date(),
          }
        }
      );

      await col(COLLECTIONS.statusHistory).insertOne({
        _id: await getNextId(getDb(), COLLECTIONS.statusHistory),
        request_id: existing._id,
        changed_by_user_id: req.user!.id,
        previous_status: existing.status,
        new_status: status,
        remarks: remarks ? String(remarks).trim() : null,
        created_at: new Date(),
      });

      const updated = await col(COLLECTIONS.requests).findOne({ _id: existing._id });
      return res.json({
        message: `Request ${existing.tracking_number} marked as "${status}".`,
        request: toApp(updated)
      });
    } catch (err: any) {
      if ((err as any).status === 400) {
        return res.status(400).json({ error: err.message });
      }
      return res.status(500).json({ error: 'Failed to update request status: ' + err.message });
    }
  });

  // Track request by tracking number
  app.get('/api/requests/track/:trackingNumber', async (req: Request, res: Response) => {
    try {
      const trackingNumber = String(req.params.trackingNumber).trim().toUpperCase();
      const requestItem = await col(COLLECTIONS.requests).findOne({ tracking_number: trackingNumber });

      if (!requestItem) {
        return res.status(404).json({ error: 'No document request found with this tracking code.' });
      }

      const document = await col(COLLECTIONS.documents).findOne(
        { _id: requestItem.document_id },
        { projection: { name: 1, tagalog_name: 1, processing_fee: 1, processing_days: 1 } }
      );
      const history = await col(COLLECTIONS.statusHistory)
        .find({ request_id: requestItem._id })
        .sort({ _id: 1 })
        .toArray();
      const pickup = await col(COLLECTIONS.authorizedPickups).findOne({ request_id: requestItem._id });

      return res.json({
        request: {
          ...toApp(requestItem),
          document_name: document?.name,
          document_tagalog_name: document?.tagalog_name,
          processing_fee: document?.processing_fee,
          processing_days: document?.processing_days,
          history: toAppList(history),
          authorized_pickup: pickup
            ? { authorized_name: pickup.authorized_name, relationship: pickup.relationship, valid_id_type: pickup.valid_id_type }
            : null
        }
      });
    } catch (err: any) {
      return res.status(500).json({ error: 'Failed to look up tracking: ' + err.message });
    }
  });

  // --- SYSTEM & RESEARCH OVERVIEW (Agile Cycle 1 Deliverables) ---
  app.get('/api/system/overview', async (_req: Request, res: Response) => {
    try {
      const usersCount = await col(COLLECTIONS.users).countDocuments();
      const documentsCount = await col(COLLECTIONS.documents).countDocuments();
      const requirementsCount = await col(COLLECTIONS.requirements).countDocuments();
      const requestsCount = await col(COLLECTIONS.requests).countDocuments();
      const evaluationsCount = await col(COLLECTIONS.evaluations).countDocuments();

      return res.json({
        project: {
          title: 'Web-Based Document Request and Processing System for the Residents of Kaong',
          barangay: 'Barangay Kaong',
          municipality: 'Silang',
          province: 'Cavite',
          country: 'Philippines',
          methodology: 'Agile Software Development Life Cycle',
          theoretical_framework: 'Technology Acceptance Model (TAM - Davis, 1989)',
          current_cycle: 'Cycle 1 (Foundational Architecture, Authentication, Database & Requirements Catalog)',
          next_cycle: 'Cycle 2 (Online Request Submission, ID Verification & Requirements Upload)'
        },
        database: {
          engine: 'MongoDB (Document-oriented NoSQL Database)',
          storage_mode: 'MongoDB Server (WiredTiger storage engine)',
          tables: [
            'users',
            'documents',
            'requirements',
            'requests',
            'uploads',
            'status_history',
            'authorized_pickups',
            'sms_logs',
            'evaluations'
          ]
        },
        counts: {
          users: usersCount,
          documents: documentsCount,
          requirements: requirementsCount,
          requests: requestsCount,
          evaluations: evaluationsCount
        },
        office_hours: {
          schedule: 'Monday to Thursday: 8:00 AM - 5:00 PM | Friday: 8:00 AM - 12:00 PM (Half day) | Saturday - Sunday: Closed',
          fairness_policy: 'All requests processed on a strict First-Come, First-Served basis.'
        }
      });
    } catch (err: any) {
      return res.status(500).json({ error: 'Failed to load system stats: ' + err.message });
    }
  });

  // Vite Integration in Development
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // Production static serving
    app.use('/api', (_req: Request, res: Response) => {
      return res.status(404).json({ error: 'API endpoint not found.' });
    });
    app.use(express.static(path.resolve(__dirname, 'public')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'public', 'index.html'));
    });
  }

  return app;
}

const app = await createApp().catch(err => {
  console.error('[Barangay Kaong System] Failed to start server:', err);
  throw err;
});
export default app;

if (process.env.VERCEL !== '1') {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Barangay Kaong System] Server running on http://0.0.0.0:${PORT}`);
  });
}

process.on('SIGINT', async () => {
  await closeDb();
  process.exit(0);
});
