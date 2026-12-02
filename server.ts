import express, { Request, Response, NextFunction } from 'express';
import { GoogleGenAI } from '@google/genai';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import net from 'net';
import path from 'path';
import { randomBytes } from 'crypto';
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
import { createSmsProvider } from './server/sms.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number.parseInt(process.env.PORT ?? '3000', 10);
let developmentJwtSecret: string | null = null;

async function findAvailablePort(startPort: number, maxAttempts = 20): Promise<number> {
  const firstPort = Number.isInteger(startPort) && startPort > 0 ? startPort : 3000;
  for (let port = firstPort; port < firstPort + maxAttempts; port += 1) {
    const isAvailable = await new Promise<boolean>((resolve) => {
      const tester = net.createServer();
      tester.once('error', (err: NodeJS.ErrnoException) => {
        if (err.code === 'EADDRINUSE') resolve(false);
        else resolve(false);
      });
      tester.once('listening', () => {
        tester.close(() => resolve(true));
      });
      tester.listen(port, '0.0.0.0');
    });

    if (isAvailable) return port;
  }

  throw new Error(`Unable to find an available port starting from ${firstPort}.`);
}

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET?.trim();
  if (secret) return secret;
  if (process.env.NODE_ENV !== 'production') {
    developmentJwtSecret ??= randomBytes(32).toString('hex');
    return developmentJwtSecret;
  }
  throw new Error('JWT_SECRET must be configured.');
}

interface AuthUser {
  id: number;
  username: string;
  email?: string;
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
const ALLOWED_TRANSITIONS: Record<string, string[]> = {
  Submitted: ['Under Review'],
  'Under Review': ['Needs Correction', 'Approved', 'Rejected'],
  'Needs Correction': ['Under Review'],
  Approved: ['Ready for Pickup'],
  'Ready for Pickup': ['Released'],
  Released: [],
  Rejected: [],
};
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const ALLOWED_UPLOAD_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);

function getLikertInterpretation(mean: number): string {
  if (mean >= 4.21) return 'Strongly Agree';
  if (mean >= 3.41) return 'Agree';
  if (mean >= 2.61) return 'Neutral';
  if (mean >= 1.81) return 'Disagree';
  return 'Strongly Disagree';
}

function isValidUpload(file: Record<string, unknown>): boolean {
  if (typeof file.file_name !== 'string' || !file.file_name.trim()) return false;
  if (typeof file.file_type !== 'string' || !ALLOWED_UPLOAD_TYPES.has(file.file_type)) return false;
  if (typeof file.file_url !== 'string' || !file.file_url.startsWith(`data:${file.file_type};base64,`)) return false;
  const contents = file.file_url.slice(`data:${file.file_type};base64,`.length);
  if (!contents || !/^[A-Za-z0-9+/]*={0,2}$/.test(contents)) return false;
  const actualSize = Buffer.from(contents, 'base64').byteLength;
  const declaredSize = Number(file.file_size);
  return actualSize > 0 && actualSize <= MAX_UPLOAD_BYTES &&
    Number.isFinite(declaredSize) && declaredSize === actualSize;
}

const toObjectIdValue = (value: string | number): number => {
  const n = typeof value === 'number' ? value : parseInt(String(value), 10);
  if (Number.isNaN(n)) {
    throw Object.assign(new Error('Invalid numeric id.'), { status: 400 });
  }
  return n;
};

const effectiveDocumentFee = (doc: any): number | undefined =>
  doc?.code === 'clearance' ? 0 : doc?.processing_fee;

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));
  app.use('/api', async (_req: Request, res: Response, next: NextFunction) => {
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

  const authenticateOptionalToken = (req: Request, res: Response, next: NextFunction) => {
    if (!req.headers.authorization) return next();
    return authenticateToken(req, res, next);
  };

  const guestAssistantRequests = new Map<string, { count: number; resetAt: number }>();
  const assistantSpeechRequests = new Map<string, { count: number; resetAt: number }>();
  const limitGuestAssistantRequests = (req: Request, res: Response, next: NextFunction) => {
    if (req.user) return next();

    const now = Date.now();
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const usage = guestAssistantRequests.get(clientIp);
    if (!usage || usage.resetAt <= now) {
      guestAssistantRequests.set(clientIp, { count: 1, resetAt: now + 60_000 });
    } else if (usage.count >= 8) {
      return res.status(429).json({ error: 'Please wait a minute before asking the guest assistant more questions.' });
    } else {
      usage.count += 1;
    }

    if (guestAssistantRequests.size > 1000) {
      for (const [ip, entry] of guestAssistantRequests) {
        if (entry.resetAt <= now) guestAssistantRequests.delete(ip);
      }
    }
    return next();
  };

  const limitAssistantSpeechRequests = (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const usage = assistantSpeechRequests.get(clientIp);
    if (!usage || usage.resetAt <= now) {
      assistantSpeechRequests.set(clientIp, { count: 1, resetAt: now + 60_000 });
    } else if (usage.count >= 12) {
      return res.status(429).json({ error: 'Please wait a minute before generating more assistant audio.' });
    } else {
      usage.count += 1;
    }

    if (assistantSpeechRequests.size > 1000) {
      for (const [ip, entry] of assistantSpeechRequests) {
        if (entry.resetAt <= now) assistantSpeechRequests.delete(ip);
      }
    }
    return next();
  };

  const requireStaffOrAdmin = (req: Request, res: Response, next: NextFunction) => {
    if (!req.user || (req.user.role !== 'staff' && req.user.role !== 'admin')) {
      return res.status(403).json({ error: 'Access denied. Barangay staff privileges required.' });
    }
    next();
  };

  app.post('/api/assistant', authenticateOptionalToken, limitGuestAssistantRequests, async (req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return res.status(503).json({
        error: 'AI assistant is not configured. Add GEMINI_API_KEY to the server environment.',
      });
    }

    const messages = req.body?.messages;
    if (
      !Array.isArray(messages) ||
      messages.length === 0 ||
      messages.length > 10 ||
      messages.some((message: unknown) =>
        !message ||
        typeof message !== 'object' ||
        !('role' in message) ||
        !('text' in message) ||
        !['user', 'assistant'].includes(String(message.role)) ||
        typeof message.text !== 'string' ||
        !message.text.trim() ||
        message.text.length > 2000
      ) ||
      messages[messages.length - 1].role !== 'user'
    ) {
      return res.status(400).json({ error: 'Send up to 10 valid chat messages, with your latest message last.' });
    }

    try {
      const ai = new GoogleGenAI({ apiKey });
      const model = process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';
      const fallbackModel = model === 'gemini-3.1-flash-lite'
        ? 'gemini-3.5-flash-lite'
        : 'gemini-3.1-flash-lite';
      const assistantInstructions = !req.user
        ? [
            'You are the public Barangay Kaong portal help assistant.',
            'Help visitors understand how to sign in, register as a resident, browse the public document catalog, and prepare for barangay services.',
            'Answer warmly, naturally, and concisely in the language used by the visitor, including Filipino when appropriate. Do not provide duplicate translations unless asked.',
            'You cannot look up accounts or request records, access private information, or perform actions in the system.',
            'Never ask for passwords, account identifiers, API keys, or sensitive personal information.',
            'For official policy or eligibility decisions not specified here, advise the visitor to contact the barangay office.',
          ].join(' ')
        : req.user.role === 'resident'
        ? [
            'You are the Barangay Kaong resident assistant.',
            'Help residents understand how to browse the document catalog, review requirements, submit requests, and track request statuses.',
            'Explain statuses in plain language: Submitted, Under Review, Needs Correction, Approved, Ready for Pickup, Released, and Rejected.',
            'Answer clearly and concisely. Reply in the language used by the user, including Filipino when appropriate.',
            'You cannot look up a resident’s account or request, access records, submit or change requests, or perform actions in the system.',
            'Do not ask users to share tracking numbers, passwords, API keys, or sensitive personal information.',
            'For official policy, eligibility, or legal decisions not specified here, advise the user to confirm with the barangay office.',
          ].join(' ')
        : [
            'You are the Barangay Kaong system assistant for authorized barangay staff and administrators.',
            'Help with the web system, document request processing, and the statuses: Submitted, Under Review, Needs Correction, Approved, Ready for Pickup, Released, and Rejected.',
            'Answer clearly and concisely. Reply in the language used by the user, including Filipino when appropriate.',
            'Do not claim to access the database, resident records, or perform actions in the system.',
            'Do not ask users to share passwords, API keys, or sensitive personal information.',
            'For legal, financial, or official policy decisions not specified here, advise the user to confirm with the barangay office.',
          ].join(' ');
      const contents = messages.map((message: { role: 'user' | 'assistant'; text: string }) => ({
          role: message.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: message.text }],
        }));
      const generateReply = (modelName: string) => ai.models.generateContent({
        model: modelName,
        contents,
        config: {
          systemInstruction: assistantInstructions,
          maxOutputTokens: 600,
          temperature: 0.4,
        },
      });
      let response: Awaited<ReturnType<typeof ai.models.generateContent>>;
      try {
        response = await generateReply(model);
      } catch (err) {
        const status = typeof err === 'object' && err !== null && 'status' in err
          ? Number(err.status)
          : undefined;
        if (status !== 503) throw err;
        console.warn(`[Barangay Kaong System] Gemini model ${model} is busy; retrying with ${fallbackModel}.`);
        response = await generateReply(fallbackModel);
      }

      const reply = response.text?.trim();
      if (!reply) {
        return res.status(502).json({ error: 'The AI assistant returned an empty response. Please try again.' });
      }

      return res.json({ reply });
    } catch (err) {
      const status = typeof err === 'object' && err !== null && 'status' in err
        ? Number(err.status)
        : undefined;
      console.error('[Barangay Kaong System] Gemini assistant request failed:', {
        status,
        errorName: err instanceof Error ? err.name : 'UnknownError',
      });
      if (status === 429) {
        return res.status(429).json({ error: 'The Gemini free-tier request limit was reached. Please try again later.' });
      }
      if (status === 503) {
        return res.status(503).json({ error: 'Gemini is busy right now. Please try again in a moment.' });
      }
      return res.status(502).json({ error: 'The AI assistant is temporarily unavailable. Please try again later.' });
    }
  });

  app.post('/api/assistant/speech', authenticateOptionalToken, limitAssistantSpeechRequests, async (req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return res.status(503).json({
        error: 'AI speech is not configured. Add GEMINI_API_KEY to the server environment.',
      });
    }

    const { text, language } = req.body ?? {};
    if (
      typeof text !== 'string' ||
      !text.trim() ||
      text.length > 4000 ||
      !['fil-PH', 'en-US'].includes(language)
    ) {
      return res.status(400).json({ error: 'Send assistant text up to 4,000 characters and a supported language.' });
    }

    const speechText = text
      .replace(/^\s*\**\s*\(?\s*(?:note|paalala)\s*:\s*/i, '')
      .replace(/\*+/g, '')
      .replace(/[()]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!speechText) {
      return res.status(400).json({ error: 'There is no readable assistant text to speak.' });
    }

    let responseStarted = false;
    let audioBytesSent = false;
    try {
      const ai = new GoogleGenAI({ apiKey, httpOptions: { apiVersion: 'v1beta' } });
      const style = language === 'fil-PH'
        ? 'Use a natural adult masculine voice. Speak in conversational Filipino (Tagalog) with clear Filipino pronunciation and a warm, friendly tone. Use natural Filipino-English code-switching for English names and terms. Read only the provided text; do not translate or add a heading.'
        : 'Use a natural adult masculine voice. Speak in conversational English with clear pronunciation and a warm, friendly tone. Read only the provided text; do not translate or add a heading.';
      const generateSpeech = (model: string) => ai.interactions.create({
        model,
        input: [{
          type: 'user_input',
          content: [{
            type: 'text',
            text: speechText,
            annotations: [{ type: 'speech_metadata', style }],
          }],
        }],
        response_format: { type: 'audio', mime_type: 'audio/l16', sample_rate: 24000 },
        generation_config: { speech_config: [{ voice: 'Charon' }] },
        store: false,
        stream: true,
      });
      const streamSpeech = async (model: string) => {
        const stream = await generateSpeech(model);
        for await (const event of stream) {
          if (event.event_type !== 'step.delta' || event.delta.type !== 'audio' || !event.delta.data) continue;

          if (!responseStarted) {
            responseStarted = true;
            res.status(200);
            res.set({
              'Content-Type': 'application/octet-stream',
              'Cache-Control': 'no-cache, no-transform',
              'X-Content-Type-Options': 'nosniff',
              'X-Audio-Sample-Rate': '24000',
              'X-Accel-Buffering': 'no',
            });
            res.flushHeaders();
          }

          const chunk = Buffer.from(event.delta.data, 'base64');
          audioBytesSent = true;
          if (!res.write(chunk)) {
            await new Promise<void>((resolve) => res.once('drain', resolve));
          }
        }
      };

      try {
        await streamSpeech('gemini-3.8-flash-lite-tts');
      } catch (err) {
        const status = typeof err === 'object' && err !== null && 'status' in err
          ? Number(err.status)
          : undefined;
        if (responseStarted || (status !== 429 && status !== 503)) throw err;
        console.warn('[Barangay Kaong System] Gemini Flash-Lite TTS is unavailable; retrying with Flash TTS.');
        await streamSpeech('gemini-3.8-flash-tts');
      }

      if (!audioBytesSent) {
        return res.status(502).json({ error: 'The speech service returned no audio. Please try again.' });
      }
      return res.end();
    } catch (err) {
      const status = typeof err === 'object' && err !== null && 'status' in err
        ? Number(err.status)
        : undefined;
      console.error('[Barangay Kaong System] Gemini speech generation failed:', {
        status,
        errorName: err instanceof Error ? err.name : 'UnknownError',
      });
      if (responseStarted) {
        return res.destroy(err instanceof Error ? err : undefined);
      }
      if (status === 429) {
        return res.status(429).json({ error: 'The Gemini audio generation limit was reached. Please try again later.' });
      }
      if (status === 503) {
        return res.status(503).json({ error: 'Gemini speech is busy right now. Please try again in a moment.' });
      }
      return res.status(502).json({ error: 'Could not generate fluent assistant audio. Please try again.' });
    }
  });

  // --- AUTH ROUTES ---

  // Register
  app.post('/api/auth/register', async (req: Request, res: Response) => {
    try {
      const { full_name, username, email, password, contact_number, address_purok, birthdate, civil_status } = req.body;

      if (!full_name || !username || !password || !contact_number || !address_purok) {
        return res.status(400).json({ error: 'Please provide full name, username, password, contact number, and Purok address.' });
      }

      if (password.length < 6) {
        return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
      }

      const normalizedFullName = String(full_name).trim();
      if (!normalizedFullName || /\d/.test(normalizedFullName)) {
        return res.status(400).json({ error: 'Legal name must not contain numbers.' });
      }

      const normalizedContact = String(contact_number).trim();
      if (!/^\d{1,11}$/.test(normalizedContact)) {
        return res.status(400).json({ error: 'Mobile number must contain digits only and be no longer than 11 digits.' });
      }

      const normalizedUsername = String(username).toLowerCase().trim();
      if (!/^[a-z0-9._-]{3,30}$/.test(normalizedUsername)) {
        return res.status(400).json({ error: 'Username must be 3-30 characters using letters, numbers, dots, underscores, or hyphens.' });
      }

      const normalizedEmail = typeof email === 'string' && email.trim()
        ? email.toLowerCase().trim()
        : undefined;
      if (normalizedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
        return res.status(400).json({ error: 'Please provide a valid email address.' });
      }

      const existingUser = await col(COLLECTIONS.users).findOne(
        normalizedEmail
          ? { $or: [{ username: normalizedUsername }, { email: normalizedEmail }] }
          : { username: normalizedUsername }
      );
      if (existingUser) {
        return res.status(409).json({ error: 'An account with this username or email already exists.' });
      }

      const passwordHash = await bcrypt.hash(password, 10);
      const now = new Date();
      const newId = await getNextId(getDb(), COLLECTIONS.users);

      await col(COLLECTIONS.users).insertOne({
        _id: newId,
        username: normalizedUsername,
        ...(normalizedEmail ? { email: normalizedEmail } : {}),
        password_hash: passwordHash,
        full_name: normalizedFullName,
        role: 'resident',
        contact_number: normalizedContact,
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
        { id: newId, username: safeUser!.username, email: safeUser!.email, role: safeUser!.role, full_name: safeUser!.full_name },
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
        return res.status(409).json({ error: 'An account with this username or email already exists.' });
      }
      return res.status(500).json({ error: 'Failed to complete registration: ' + err.message });
    }
  });

  // Login
  app.post('/api/auth/login', async (req: Request, res: Response) => {
    try {
      const { username, email, identifier, password, expected_role } = req.body;
      const rawIdentifier = String(identifier ?? username ?? email ?? '').toLowerCase().trim();

      if (!rawIdentifier || !password) {
        return res.status(400).json({ error: 'Username/email and password are required.' });
      }
      if (expected_role !== undefined && !['resident', 'staff-admin'].includes(expected_role)) {
        return res.status(400).json({ error: 'Choose a valid account type.' });
      }

      const isEmailLogin = rawIdentifier.includes('@');
      const lookupValue = isEmailLogin ? rawIdentifier : rawIdentifier;

      const user = await col(COLLECTIONS.users).findOne({
        $or: [{ username: lookupValue }, { email: lookupValue }]
      });
      if (!user) {
        return res.status(401).json({ error: 'Invalid username/email or password.' });
      }

      const passwordValid = await bcrypt.compare(password, user.password_hash);
      if (!passwordValid) {
        return res.status(401).json({ error: 'Invalid username/email or password.' });
      }
      if (
        (expected_role === 'resident' && user.role !== 'resident') ||
        (expected_role === 'staff-admin' && user.role !== 'staff' && user.role !== 'admin')
      ) {
        return res.status(403).json({
          error: expected_role === 'resident'
            ? 'This is not a resident account. Choose Staff / Admin sign in.'
            : 'This is not a staff or admin account. Choose Resident sign in.',
        });
      }

      // Backfill a username for legacy accounts that only stored an email.
      if (!user.username && user.email) {
        const derivedUsername = String(user.email).split('@')[0].toLowerCase().replace(/[^a-z0-9._-]/g, '');
        if (derivedUsername) {
          await col(COLLECTIONS.users).updateOne(
            { _id: user._id },
            { $set: { username: derivedUsername } }
          ).catch(() => undefined);
          user.username = derivedUsername;
        }
      }

      const token = jwt.sign(
        { id: user._id, username: user.username, email: user.email, role: user.role, full_name: user.full_name },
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
        processing_fee: effectiveDocumentFee(doc),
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
      return res.json({ document: { ...toApp(doc), processing_fee: effectiveDocumentFee(doc), requirements: toAppList(requirements) } });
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
        contact_number,
        requester,
        specific_details,
        authorized_pickup,
        uploads
      } = req.body;
      const notificationContact = typeof contact_number === 'string' ? contact_number.trim() : '';

      if (!document_id || !purpose || !/^[+0-9()\-\s]{7,20}$/.test(notificationContact)) {
        return res.status(400).json({ error: 'Document selection, purpose, and SMS contact number are required.' });
      }
      if (
        !requester ||
        typeof requester.full_name !== 'string' ||
        !requester.full_name.trim() ||
        typeof requester.address_purok !== 'string' ||
        !requester.address_purok.trim()
      ) {
        return res.status(400).json({ error: 'Requester full name and Purok address are required.' });
      }

      const document = await col(COLLECTIONS.documents).findOne({ _id: toObjectIdValue(document_id), is_active: 1 });
      if (!document) {
        return res.status(404).json({ error: 'Selected document does not exist or is inactive.' });
      }

      if (!Array.isArray(uploads) || !uploads.every(
        (file: unknown) => typeof file === 'object' && file !== null && isValidUpload(file as Record<string, unknown>)
      )) {
        return res.status(400).json({ error: 'Every upload must be a JPEG, PNG, WebP, or PDF file no larger than 5 MB.' });
      }
      const totalUploadBytes = uploads.reduce(
        (total: number, file: Record<string, unknown>) => total + Number(file.file_size),
        0
      );
      if (totalUploadBytes > 7 * 1024 * 1024) {
        return res.status(413).json({ error: 'The combined upload size must be no more than 7 MB per request.' });
      }

      const validIdUpload = uploads.find((file: Record<string, unknown>) => file.upload_type === 'valid_id');
      if (!validIdUpload) {
        return res.status(400).json({ error: 'A clear photo or scan of a valid ID is required.' });
      }

      const requirements = await col(COLLECTIONS.requirements)
        .find({ document_id: document._id })
        .toArray();
      const requirementsById = new Map(requirements.map((requirement) => [requirement._id, requirement]));
      const uploadedRequirementIds = new Set(
        uploads
          .filter((file: Record<string, unknown>) => file.upload_type === 'requirement' && file.requirement_id)
          .map((file: Record<string, unknown>) => toObjectIdValue(file.requirement_id as number))
      );
      const invalidRequirementUpload = uploads.some((file: Record<string, unknown>) => {
        if (file.upload_type !== 'requirement') return false;
        if (!file.requirement_id) return true;
        return !requirementsById.has(toObjectIdValue(file.requirement_id as number));
      });
      if (invalidRequirementUpload) {
        return res.status(400).json({ error: 'An uploaded requirement does not belong to the selected document.' });
      }
      const missingRequirement = requirements.find(
        (requirement) => requirement.is_mandatory === 1 && !uploadedRequirementIds.has(requirement._id)
      );
      if (missingRequirement) {
        return res.status(400).json({ error: `Upload the required document: ${missingRequirement.title}.` });
      }

      const requestId = await getNextId(getDb(), COLLECTIONS.requests);
      const queueNumber = requestId;
      const padNum = String(queueNumber).padStart(4, '0');
      const trackingNumber = `KNG-${new Date().getFullYear()}-${padNum}`;
      const now = new Date();

      // Insert Request
      await col(COLLECTIONS.requests).insertOne({
        _id: requestId,
        tracking_number: trackingNumber,
        user_id: userId,
        document_id: document._id,
        purpose: String(purpose).trim(),
        requester_name: requester.full_name.trim(),
        requester_address: requester.address_purok.trim(),
        requester_birthdate: typeof requester.birthdate === 'string' ? requester.birthdate : null,
        requester_civil_status: typeof requester.civil_status === 'string' ? requester.civil_status : null,
        notification_contact: notificationContact,
        specific_details: specific_details ? String(specific_details).trim() : null,
        status: 'Submitted',
        staff_remarks: null,
        payment_verified: false,
        id_verified: false,
        id_verification_remarks: null,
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
              upload_type: file.upload_type || 'other',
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
      const resident = await col(COLLECTIONS.users).findOne(
        { _id: userId },
        { projection: { full_name: 1, address_purok: 1, birthdate: 1, civil_status: 1 } }
      );

      const fullRequests = [];
      for (const r of userRequests) {
        const document = await col(COLLECTIONS.documents).findOne(
          { _id: r.document_id },
          { projection: { name: 1, tagalog_name: 1, code: 1, processing_fee: 1, processing_days: 1 } }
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
          requester_name: r.requester_name?.trim() || resident?.full_name,
          requester_address: r.requester_address?.trim() || resident?.address_purok,
          requester_birthdate: r.requester_birthdate || resident?.birthdate,
          requester_civil_status: r.requester_civil_status?.trim() || resident?.civil_status,
          document_name: document?.name,
          document_tagalog_name: document?.tagalog_name,
          processing_fee: effectiveDocumentFee(document),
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

      const requestIds = allRequests.map(r => r._id);
      const releasedHistory = requestIds.length
        ? await col(COLLECTIONS.statusHistory)
            .find({ request_id: { $in: requestIds }, new_status: 'Released' })
            .sort({ _id: 1 })
            .toArray()
        : [];
      const releasedAtMap = new Map<number, string>();
      for (const entry of releasedHistory) {
        if (!releasedAtMap.has(entry.request_id)) {
          releasedAtMap.set(entry.request_id, entry.created_at as string);
        }
      }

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
          processing_fee: effectiveDocumentFee(document),
          processing_days: document?.processing_days,
          resident_name: r.requester_name || resident?.full_name,
          resident_username: resident?.username,
          resident_email: resident?.email,
          resident_contact: r.notification_contact || resident?.contact_number,
          resident_purok: r.requester_address || resident?.address_purok,
          upload_count: uploadCount,
          has_pickup: hasPickup,
          released_at: r.released_at ?? releasedAtMap.get(r._id) ?? null,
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

      const releasedEntry = historyRaw.find(h => h.new_status === 'Released');

      return res.json({
        request: {
          ...toApp(record),
          released_at: record.released_at ?? releasedEntry?.created_at ?? null,
          document_name: document?.name,
          document_tagalog_name: document?.tagalog_name,
          processing_fee: effectiveDocumentFee(document),
          processing_days: document?.processing_days,
          resident_name: record.requester_name || resident?.full_name,
          resident_username: resident?.username,
          resident_email: resident?.email,
          resident_contact: record.notification_contact || resident?.contact_number,
          resident_purok: record.requester_address || resident?.address_purok,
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
    await col(COLLECTIONS.smsLogs).deleteMany({ request_id: requestId });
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
      const { status, remarks, payment_verified, id_verified, id_verification_remarks, released_at } = req.body;

      if (!status || !ALLOWED_STATUSES.includes(status)) {
        return res.status(400).json({ error: `Invalid status. Must be one of: ${ALLOWED_STATUSES.join(', ')}.` });
      }

      let normalizedReleaseDate: string | undefined;
      if (released_at !== undefined) {
        const parsedReleaseDate = typeof released_at === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(released_at)
          ? new Date(`${released_at}T00:00:00.000Z`)
          : null;
        if (
          status !== 'Released' ||
          !parsedReleaseDate ||
          Number.isNaN(parsedReleaseDate.getTime()) ||
          parsedReleaseDate.toISOString().slice(0, 10) !== released_at
        ) {
          return res.status(400).json({ error: 'Release date must be a valid calendar date and can only be set for Released requests.' });
        }
        normalizedReleaseDate = released_at;
      }

      if ((status === 'Needs Correction' || status === 'Rejected') && !String(remarks || '').trim()) {
        return res.status(400).json({ error: 'Staff remarks are required when marking a request as Needs Correction or Rejected.' });
      }
      if (id_verified !== undefined && typeof id_verified !== 'boolean') {
        return res.status(400).json({ error: 'ID verification must be true or false.' });
      }

      const existing = await col(COLLECTIONS.requests).findOne({ _id: toObjectIdValue(req.params.id) });
      if (!existing) {
        return res.status(404).json({ error: 'Document request not found.' });
      }

      const statusChanged = status !== existing.status;
      if (statusChanged && (existing.status === 'Released' || existing.status === 'Rejected')) {
        return res.status(409).json({ error: `This request is already finalized (${existing.status}) and can no longer be changed.` });
      }
      if (statusChanged && !ALLOWED_TRANSITIONS[existing.status]?.includes(status)) {
        return res.status(409).json({ error: `Request status cannot move from "${existing.status}" to "${status}".` });
      }

      const normalizedIdVerified = id_verified === undefined ? Boolean(existing.id_verified) : id_verified;
      const newlyVerified = id_verified === true && !existing.id_verified;
      if (id_verified === true && !existing.id_verified) {
        const uploadCount = await col(COLLECTIONS.uploads).countDocuments({ request_id: existing._id });
        if (uploadCount === 0) {
          return res.status(409).json({ error: 'A valid ID upload is required before staff can verify the resident.' });
        }
      }
      if (statusChanged && ['Approved', 'Ready for Pickup', 'Released'].includes(status) && !normalizedIdVerified) {
        return res.status(409).json({ error: 'Verify the resident valid ID before approving this request.' });
      }
      const normalizedPaymentVerified = payment_verified === undefined
        ? Boolean(existing.payment_verified)
        : Boolean(payment_verified);
      const document = await col(COLLECTIONS.documents).findOne({ _id: existing.document_id });
      if (status === 'Ready for Pickup' && Number(effectiveDocumentFee(document) || 0) > 0 && !normalizedPaymentVerified) {
        return res.status(409).json({ error: 'Verify the processing fee before marking a paid request ready for pickup.' });
      }

      const now = new Date();
      await col(COLLECTIONS.requests).updateOne(
        { _id: existing._id },
        {
          $set: {
            status,
            staff_remarks: remarks === undefined ? existing.staff_remarks : String(remarks).trim() || null,
            payment_verified: normalizedPaymentVerified,
            id_verified: normalizedIdVerified,
            id_verification_remarks: id_verification_remarks === undefined
              ? existing.id_verification_remarks || null
              : String(id_verification_remarks).trim() || null,
            id_verified_by_user_id: newlyVerified
              ? req.user!.id
              : id_verified === false ? null : existing.id_verified_by_user_id || null,
            id_verified_at: newlyVerified
              ? now
              : id_verified === false ? null : existing.id_verified_at || null,
            ...(normalizedReleaseDate ? { released_at: normalizedReleaseDate } : {}),
            updated_at: now,
          }
        }
      );

      if (statusChanged) {
        await col(COLLECTIONS.statusHistory).insertOne({
          _id: await getNextId(getDb(), COLLECTIONS.statusHistory),
          request_id: existing._id,
          changed_by_user_id: req.user!.id,
          previous_status: existing.status,
          new_status: status,
          remarks: remarks ? String(remarks).trim() : null,
          created_at: now,
        });
      }

      let smsNotification: { status: 'sent' | 'mocked' | 'failed' | 'skipped'; error?: string } | undefined;
      if (statusChanged && status === 'Ready for Pickup') {
        const resident = await col(COLLECTIONS.users).findOne({ _id: existing.user_id });
        const recipient = String(existing.notification_contact || resident?.contact_number || '').trim();
        const providerName = process.env.SMS_PROVIDER || 'mock';
        let smsStatus: 'sent' | 'mocked' | 'failed' | 'skipped' = 'skipped';
        let smsError: string | undefined;
        if (recipient) {
          try {
            const provider = createSmsProvider();
            const result = await provider.send({
              to: recipient,
              message: `Barangay Kaong: Your ${document?.name || 'document'} request (${existing.tracking_number}) is ready for pickup. Please bring your valid ID.`,
            });
            smsStatus = provider.name === 'mock' ? 'mocked' : 'sent';
            await col(COLLECTIONS.smsLogs).insertOne({
              _id: await getNextId(getDb(), COLLECTIONS.smsLogs),
              request_id: existing._id,
              provider: provider.name,
              recipient_last4: recipient.slice(-4),
              provider_message_id: result.providerMessageId || null,
              status: smsStatus,
              created_at: now,
            });
          } catch (error) {
            smsStatus = 'failed';
            smsError = error instanceof Error ? error.message : 'SMS delivery failed.';
            console.error('[Barangay Kaong System] Pickup SMS delivery failed:', smsError);
            await col(COLLECTIONS.smsLogs).insertOne({
              _id: await getNextId(getDb(), COLLECTIONS.smsLogs),
              request_id: existing._id,
              provider: providerName,
              recipient_last4: recipient.slice(-4),
              status: smsStatus,
              error: smsError,
              created_at: now,
            });
          }
        } else {
          smsError = 'Resident contact number is not available.';
          await col(COLLECTIONS.smsLogs).insertOne({
            _id: await getNextId(getDb(), COLLECTIONS.smsLogs),
            request_id: existing._id,
            provider: providerName,
            status: smsStatus,
            error: smsError,
            created_at: now,
          });
        }
        smsNotification = { status: smsStatus, ...(smsError ? { error: smsError } : {}) };
      }

      const updated = await col(COLLECTIONS.requests).findOne({ _id: existing._id });
      return res.json({
        message: `Request ${existing.tracking_number} marked as "${status}".`,
        request: toApp(updated),
        ...(smsNotification ? { sms_notification: smsNotification } : {}),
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
        { projection: { name: 1, tagalog_name: 1, code: 1, processing_fee: 1, processing_days: 1 } }
      );
      const history = await col(COLLECTIONS.statusHistory)
        .find({ request_id: requestItem._id })
        .sort({ _id: 1 })
        .toArray();
      const pickup = await col(COLLECTIONS.authorizedPickups).findOne({ request_id: requestItem._id });

      return res.json({
        request: {
          ...toApp({
            _id: requestItem._id,
            tracking_number: requestItem.tracking_number,
            status: requestItem.status,
            queue_number: requestItem.queue_number,
            purpose: requestItem.purpose,
            specific_details: requestItem.specific_details,
            staff_remarks: requestItem.staff_remarks,
            payment_verified: requestItem.payment_verified,
            id_verified: requestItem.id_verified,
            created_at: requestItem.created_at,
            updated_at: requestItem.updated_at,
          }),
          document_name: document?.name,
          document_tagalog_name: document?.tagalog_name,
          processing_fee: effectiveDocumentFee(document),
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

  app.get('/api/evaluations/mine', authenticateToken, async (req: Request, res: Response) => {
    if (req.user!.role !== 'resident') {
      return res.status(403).json({ error: 'The TAM survey is available to resident accounts only.' });
    }

    try {
      const evaluation = await col(COLLECTIONS.evaluations).findOne(
        { user_id: req.user!.id },
        { projection: { submitted_at: 1 } }
      );
      return res.json({
        submitted: Boolean(evaluation),
        submitted_at: evaluation?.submitted_at || null,
      });
    } catch (err) {
      console.error('[Barangay Kaong System] Failed to load resident evaluation:', err);
      return res.status(500).json({ error: 'Failed to load your TAM survey status.' });
    }
  });

  app.post('/api/evaluations', authenticateToken, async (req: Request, res: Response) => {
    if (req.user!.role !== 'resident') {
      return res.status(403).json({ error: 'The TAM survey is available to resident accounts only.' });
    }

    try {
      if (!req.body || typeof req.body !== 'object') {
        return res.status(400).json({ error: 'Answer each of the six TAM questions with a rating from 1 to 5.' });
      }
      const answers = req.body as Record<string, unknown>;
      const constructs = ['perceived_usefulness', 'perceived_ease_of_use', 'behavioral_intention'];
      const valid = constructs.every((construct) => {
        const values = answers[construct];
        return Array.isArray(values) && values.length === 2 &&
          values.every((value) => Number.isInteger(value) && value >= 1 && value <= 5);
      });
      if (!valid) {
        return res.status(400).json({ error: 'Answer each of the six TAM questions with a rating from 1 to 5.' });
      }

      const existing = await col(COLLECTIONS.evaluations).findOne({ user_id: req.user!.id });
      if (existing) {
        return res.status(409).json({ error: 'You have already submitted the TAM survey.' });
      }

      await col(COLLECTIONS.evaluations).insertOne({
        _id: await getNextId(getDb(), COLLECTIONS.evaluations),
        user_id: req.user!.id,
        answers,
        submitted_at: new Date(),
      });
      return res.status(201).json({ message: 'Thank you for completing the TAM survey.' });
    } catch (err: any) {
      if (err.code === 11000) {
        return res.status(409).json({ error: 'You have already submitted the TAM survey.' });
      }
      console.error('[Barangay Kaong System] Failed to save TAM evaluation:', err);
      return res.status(500).json({ error: 'Failed to save your TAM survey.' });
    }
  });

  app.get('/api/evaluations/summary', authenticateToken, requireStaffOrAdmin, async (_req: Request, res: Response) => {
    try {
      const evaluations = await col(COLLECTIONS.evaluations).find({}).toArray();
      const constructSummary = (name: string) => {
        const ratings = evaluations.flatMap((evaluation) => {
          const values = evaluation.answers?.[name];
          return Array.isArray(values) ? values.filter(
            (value: unknown) => Number.isInteger(value) && Number(value) >= 1 && Number(value) <= 5
          ) as number[] : [];
        });
        if (ratings.length === 0) return { mean: null, interpretation: null };
        const mean = ratings.reduce((sum, value) => sum + value, 0) / ratings.length;
        return {
          mean: Number(mean.toFixed(2)),
          interpretation: getLikertInterpretation(mean),
        };
      };
      const constructs = {
        perceived_usefulness: constructSummary('perceived_usefulness'),
        perceived_ease_of_use: constructSummary('perceived_ease_of_use'),
        behavioral_intention: constructSummary('behavioral_intention'),
      };
      const means = Object.values(constructs)
        .map((item) => item.mean)
        .filter((mean): mean is number => mean !== null);
      const overallMean = means.length > 0
        ? Number((means.reduce((sum, mean) => sum + mean, 0) / means.length).toFixed(2))
        : null;

      return res.json({
        total_responses: evaluations.length,
        overall_mean: overallMean,
        overall_interpretation: overallMean === null ? null : getLikertInterpretation(overallMean),
        constructs,
      });
    } catch (err) {
      console.error('[Barangay Kaong System] Failed to calculate TAM evaluation summary:', err);
      return res.status(500).json({ error: 'Failed to calculate the TAM survey results.' });
    }
  });

  // --- SYSTEM & RESEARCH OVERVIEW (Agile Cycle 1 Deliverables) ---
  app.get('/api/system/overview', async (_req: Request, res: Response) => {
    try {
      const usersCount = await col(COLLECTIONS.users).countDocuments();
      const documentsCount = await col(COLLECTIONS.documents).countDocuments();
      const requirementsCount = await col(COLLECTIONS.requirements).countDocuments();
      const requestsCount = await col(COLLECTIONS.requests).countDocuments();
      const uploadsCount = await col(COLLECTIONS.uploads).countDocuments();
      const statusHistoryCount = await col(COLLECTIONS.statusHistory).countDocuments();
      const authorizedPickupsCount = await col(COLLECTIONS.authorizedPickups).countDocuments();
      const smsLogsCount = await col(COLLECTIONS.smsLogs).countDocuments();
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
          current_cycle: 'Cycles 1–4 (Complete)',
          next_cycle: 'System Evaluation and Maintenance'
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
          uploads: uploadsCount,
          status_history: statusHistoryCount,
          authorized_pickups: authorizedPickupsCount,
          sms_logs: smsLogsCount,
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
  const activePort = await findAvailablePort(PORT);
  process.env.PORT = String(activePort);
  app.listen(activePort, '0.0.0.0', () => {
    console.log(`[Barangay Kaong System] Server running on http://0.0.0.0:${activePort}`);
  });
}

process.on('SIGINT', async () => {
  await closeDb();
  process.exit(0);
});
