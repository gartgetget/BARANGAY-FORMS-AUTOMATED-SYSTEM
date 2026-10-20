import express, { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getDb, queryAll, queryOne, execute } from './server/db.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const JWT_SECRET = process.env.JWT_SECRET!;
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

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

async function startServer() {
  // Ensure DB is initialized
  await getDb();

  const app = express();
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // Auth Middleware
  const authenticateToken = (req: Request, res: Response, next: NextFunction) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
      return res.status(401).json({ error: 'Authentication required. Please sign in.' });
    }

    try {
      const decoded = jwt.verify(token, JWT_SECRET) as AuthUser;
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

      const existingUser = queryOne('SELECT id FROM users WHERE email = ?', [email.toLowerCase().trim()]);
      if (existingUser) {
        return res.status(409).json({ error: 'An account with this email address already exists.' });
      }

      const passwordHash = await bcrypt.hash(password, 10);
      const result = execute(`
        INSERT INTO users (email, password_hash, full_name, role, contact_number, address_purok, birthdate, civil_status, is_verified)
        VALUES (?, ?, ?, 'resident', ?, ?, ?, ?, 1)
      `, [
        email.toLowerCase().trim(),
        passwordHash,
        full_name.trim(),
        contact_number.trim(),
        address_purok.trim(),
        birthdate || null,
        civil_status || 'Single'
      ]);

      const newUser = queryOne<any>(`
        SELECT id, email, full_name, role, contact_number, address_purok, birthdate, civil_status, is_verified, created_at
        FROM users WHERE id = ?
      `, [result.lastInsertRowId]);

      const token = jwt.sign(
        { id: newUser.id, email: newUser.email, role: newUser.role, full_name: newUser.full_name },
        JWT_SECRET,
        { expiresIn: '7d' }
      );

      return res.status(201).json({
        message: 'Registration successful! Welcome to Barangay Kaong Services.',
        user: newUser,
        token
      });
    } catch (err: any) {
      console.error('Registration error:', err);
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

      const user = queryOne<any>(`
        SELECT id, email, password_hash, full_name, role, contact_number, address_purok, birthdate, civil_status, is_verified, created_at
        FROM users WHERE email = ?
      `, [email.toLowerCase().trim()]);

      if (!user) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      const passwordValid = await bcrypt.compare(password, user.password_hash);
      if (!passwordValid) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      const token = jwt.sign(
        { id: user.id, email: user.email, role: user.role, full_name: user.full_name },
        JWT_SECRET,
        { expiresIn: '7d' }
      );

      const { password_hash: _, ...safeUser } = user;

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
  app.get('/api/auth/me', authenticateToken, (req: Request, res: Response) => {
    const user = queryOne<any>(`
      SELECT id, email, full_name, role, contact_number, address_purok, birthdate, civil_status, is_verified, created_at
      FROM users WHERE id = ?
    `, [req.user!.id]);

    if (!user) {
      return res.status(404).json({ error: 'User account not found.' });
    }

    return res.json({ user });
  });

  // --- DOCUMENT CATALOG & REQUIREMENTS ---

  // List all documents with their requirements
  app.get('/api/documents', (_req: Request, res: Response) => {
    try {
      const docs = queryAll<any>('SELECT * FROM documents WHERE is_active = 1 ORDER BY id ASC');
      const reqs = queryAll<any>('SELECT * FROM requirements ORDER BY id ASC');

      const documentsWithRequirements = docs.map(doc => ({
        ...doc,
        requirements: reqs.filter(r => r.document_id === doc.id)
      }));

      return res.json({ documents: documentsWithRequirements });
    } catch (err: any) {
      return res.status(500).json({ error: 'Failed to retrieve documents: ' + err.message });
    }
  });

  // Get single document with requirements
  app.get('/api/documents/:id', (req: Request, res: Response) => {
    try {
      const doc = queryOne<any>('SELECT * FROM documents WHERE id = ?', [req.params.id]);
      if (!doc) {
        return res.status(404).json({ error: 'Document not found.' });
      }
      const requirements = queryAll<any>('SELECT * FROM requirements WHERE document_id = ? ORDER BY id ASC', [req.params.id]);
      return res.json({ document: { ...doc, requirements } });
    } catch (err: any) {
      return res.status(500).json({ error: 'Failed to retrieve document: ' + err.message });
    }
  });

  // Staff/Admin: Add requirement to a document
  app.post('/api/documents/:id/requirements', authenticateToken, requireStaffOrAdmin, (req: Request, res: Response) => {
    try {
      const { title, tagalog_title, description, is_mandatory } = req.body;
      if (!title) {
        return res.status(400).json({ error: 'Requirement title is required.' });
      }

      const doc = queryOne('SELECT id FROM documents WHERE id = ?', [req.params.id]);
      if (!doc) {
        return res.status(404).json({ error: 'Document not found.' });
      }

      const result = execute(`
        INSERT INTO requirements (document_id, title, tagalog_title, description, is_mandatory)
        VALUES (?, ?, ?, ?, ?)
      `, [
        req.params.id,
        title.trim(),
        tagalog_title ? tagalog_title.trim() : title.trim(),
        description || '',
        is_mandatory === false ? 0 : 1
      ]);

      const newRequirement = queryOne('SELECT * FROM requirements WHERE id = ?', [result.lastInsertRowId]);
      return res.status(201).json({ requirement: newRequirement, message: 'Requirement added successfully.' });
    } catch (err: any) {
      return res.status(500).json({ error: 'Failed to add requirement: ' + err.message });
    }
  });

  // Staff/Admin: Update requirement
  app.put('/api/requirements/:id', authenticateToken, requireStaffOrAdmin, (req: Request, res: Response) => {
    try {
      const { title, tagalog_title, description, is_mandatory } = req.body;
      const existing = queryOne('SELECT id FROM requirements WHERE id = ?', [req.params.id]);
      if (!existing) {
        return res.status(404).json({ error: 'Requirement not found.' });
      }

      execute(`
        UPDATE requirements 
        SET title = COALESCE(?, title),
            tagalog_title = COALESCE(?, tagalog_title),
            description = COALESCE(?, description),
            is_mandatory = COALESCE(?, is_mandatory)
        WHERE id = ?
      `, [
        title?.trim() ?? null,
        tagalog_title?.trim() ?? null,
        description ?? null,
        is_mandatory !== undefined ? (is_mandatory ? 1 : 0) : null,
        req.params.id
      ]);

      const updated = queryOne('SELECT * FROM requirements WHERE id = ?', [req.params.id]);
      return res.json({ requirement: updated, message: 'Requirement updated successfully.' });
    } catch (err: any) {
      return res.status(500).json({ error: 'Failed to update requirement: ' + err.message });
    }
  });

  // Staff/Admin: Delete requirement
  app.delete('/api/requirements/:id', authenticateToken, requireStaffOrAdmin, (req: Request, res: Response) => {
    try {
      const existing = queryOne('SELECT id FROM requirements WHERE id = ?', [req.params.id]);
      if (!existing) {
        return res.status(404).json({ error: 'Requirement not found.' });
      }

      execute('DELETE FROM requirements WHERE id = ?', [req.params.id]);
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

      const document = queryOne<any>('SELECT * FROM documents WHERE id = ? AND is_active = 1', [document_id]);
      if (!document) {
        return res.status(404).json({ error: 'Selected document does not exist or is inactive.' });
      }

      // Generate sequential Queue Number and Tracking Number
      const countRes = queryOne<any>('SELECT COUNT(*) as total FROM requests');
      const queueNumber = (countRes?.total || 0) + 1;
      const padNum = String(queueNumber).padStart(4, '0');
      const trackingNumber = `KNG-${new Date().getFullYear()}-${padNum}`;

      // Insert Request
      const insertReq = execute(`
        INSERT INTO requests (tracking_number, user_id, document_id, purpose, specific_details, status, queue_number)
        VALUES (?, ?, ?, ?, ?, 'Submitted', ?)
      `, [
        trackingNumber,
        userId,
        document_id,
        purpose.trim(),
        specific_details ? specific_details.trim() : null,
        queueNumber
      ]);

      const requestId = insertReq.lastInsertRowId;

      // Insert Initial Status History
      execute(`
        INSERT INTO status_history (request_id, changed_by_user_id, previous_status, new_status, remarks)
        VALUES (?, ?, NULL, 'Submitted', 'Request submitted online by resident. Waiting for staff review in first-come first-served queue.')
      `, [requestId, userId]);

      // Insert Authorized Pickup if specified
      if (authorized_pickup && authorized_pickup.authorized_name) {
        execute(`
          INSERT INTO authorized_pickups (request_id, authorized_name, relationship, valid_id_type, valid_id_number, contact_number)
          VALUES (?, ?, ?, ?, ?, ?)
        `, [
          requestId,
          authorized_pickup.authorized_name.trim(),
          authorized_pickup.relationship.trim(),
          authorized_pickup.valid_id_type.trim(),
          authorized_pickup.valid_id_number ? authorized_pickup.valid_id_number.trim() : 'Presented at Pickup',
          authorized_pickup.contact_number ? authorized_pickup.contact_number.trim() : ''
        ]);
      }

      // Insert Uploaded Requirements / ID Files
      if (Array.isArray(uploads) && uploads.length > 0) {
        for (const file of uploads) {
          if (file.file_name && file.file_url) {
            execute(`
              INSERT INTO uploads (request_id, requirement_id, file_name, file_url, file_type, file_size)
              VALUES (?, ?, ?, ?, ?, ?)
            `, [
              requestId,
              file.requirement_id || null,
              file.file_name,
              file.file_url,
              file.file_type || 'image/jpeg',
              file.file_size || 0
            ]);
          }
        }
      }

      const created = queryOne<any>(`
        SELECT r.*, d.name as document_name, d.tagalog_name as document_tagalog_name, d.processing_fee, d.processing_days
        FROM requests r
        JOIN documents d ON r.document_id = d.id
        WHERE r.id = ?
      `, [requestId]);

      const savedUploads = queryAll('SELECT * FROM uploads WHERE request_id = ?', [requestId]);
      const savedPickup = queryOne('SELECT * FROM authorized_pickups WHERE request_id = ?', [requestId]);

      return res.status(201).json({
        message: 'Your document request has been successfully submitted and queued!',
        request: {
          ...created,
          uploads: savedUploads,
          authorized_pickup: savedPickup
        }
      });
    } catch (err: any) {
      console.error('Request submission error:', err);
      return res.status(500).json({ error: 'Failed to submit document request: ' + err.message });
    }
  });

  // Get current resident's requests
  app.get('/api/requests/my', authenticateToken, (req: Request, res: Response) => {
    try {
      const userId = req.user!.id;
      const userRequests = queryAll<any>(`
        SELECT r.*, d.name as document_name, d.tagalog_name as document_tagalog_name, d.processing_fee, d.processing_days
        FROM requests r
        JOIN documents d ON r.document_id = d.id
        WHERE r.user_id = ?
        ORDER BY r.id DESC
      `, [userId]);

      const fullRequests = userRequests.map(r => {
        const reqUploads = queryAll('SELECT id, requirement_id, file_name, file_type, file_size, uploaded_at FROM uploads WHERE request_id = ?', [r.id]);
        const pickup = queryOne('SELECT * FROM authorized_pickups WHERE request_id = ?', [r.id]);
        const history = queryAll('SELECT * FROM status_history WHERE request_id = ? ORDER BY id ASC', [r.id]);
        return {
          ...r,
          uploads: reqUploads,
          authorized_pickup: pickup,
          history
        };
      });

      return res.json({ requests: fullRequests });
    } catch (err: any) {
      return res.status(500).json({ error: 'Failed to retrieve your requests: ' + err.message });
    }
  });

  // Track request by tracking number
  app.get('/api/requests/track/:trackingNumber', (req: Request, res: Response) => {
    try {
      const trackingNumber = req.params.trackingNumber.trim().toUpperCase();
      const requestItem = queryOne<any>(`
        SELECT r.id, r.tracking_number, r.purpose, r.status, r.staff_remarks, r.queue_number, r.created_at, r.updated_at,
               d.name as document_name, d.tagalog_name as document_tagalog_name, d.processing_fee, d.processing_days
        FROM requests r
        JOIN documents d ON r.document_id = d.id
        WHERE UPPER(r.tracking_number) = ?
      `, [trackingNumber]);

      if (!requestItem) {
        return res.status(404).json({ error: 'No document request found with this tracking code.' });
      }

      const history = queryAll('SELECT id, previous_status, new_status, remarks, created_at FROM status_history WHERE request_id = ? ORDER BY id ASC', [requestItem.id]);
      const pickup = queryOne('SELECT authorized_name, relationship, valid_id_type FROM authorized_pickups WHERE request_id = ?', [requestItem.id]);

      return res.json({
        request: {
          ...requestItem,
          history,
          authorized_pickup: pickup
        }
      });
    } catch (err: any) {
      return res.status(500).json({ error: 'Failed to look up tracking: ' + err.message });
    }
  });

  // --- SYSTEM & RESEARCH OVERVIEW (Agile Cycle 1 Deliverables) ---
  app.get('/api/system/overview', (_req: Request, res: Response) => {
    try {
      const usersCount = (queryOne<any>('SELECT COUNT(*) as cnt FROM users')?.cnt) || 0;
      const documentsCount = (queryOne<any>('SELECT COUNT(*) as cnt FROM documents')?.cnt) || 0;
      const requirementsCount = (queryOne<any>('SELECT COUNT(*) as cnt FROM requirements')?.cnt) || 0;
      const requestsCount = (queryOne<any>('SELECT COUNT(*) as cnt FROM requests')?.cnt) || 0;
      const evaluationsCount = (queryOne<any>('SELECT COUNT(*) as cnt FROM evaluations')?.cnt) || 0;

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
          engine: 'SQLite (WebAssembly / sql.js Relational Engine)',
          storage_mode: 'Persistent Disk File (/data/kaong_system.sqlite)',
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
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Barangay Kaong System] Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch(err => {
  console.error('[Barangay Kaong System] Failed to start server:', err);
  process.exit(1);
});
