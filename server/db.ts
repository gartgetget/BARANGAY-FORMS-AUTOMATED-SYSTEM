import { MongoClient, Db, Collection, Document as MongoDocument, FindOneAndUpdateOptions } from 'mongodb';
import { MongoMemoryServer } from 'mongodb-memory-server';
import bcrypt from 'bcryptjs';

export const MONGODB_URI = process.env.MONGODB_URI || process.env.DATABASE_URI;
export const DB_NAME = process.env.MONGODB_DB_NAME || 'kaong_system';

export const COLLECTIONS = {
  users: 'users',
  documents: 'documents',
  requirements: 'requirements',
  requests: 'requests',
  uploads: 'uploads',
  statusHistory: 'status_history',
  authorizedPickups: 'authorized_pickups',
  smsLogs: 'sms_logs',
  evaluations: 'evaluations',
  counters: 'counters',
} as const;

export type AppDoc = MongoDocument & { _id: number };
let client: MongoClient | null = null;
let database: Db | null = null;
let connectionPromise: Promise<Db> | null = null;
let memoryServer: MongoMemoryServer | null = null;

async function tryMemoryFallback(): Promise<{ uri: string; dbName: string }> {
  if (memoryServer) {
    return { uri: memoryServer.getUri(), dbName: DB_NAME };
  }

  memoryServer = await MongoMemoryServer.create();
  return { uri: memoryServer.getUri(), dbName: DB_NAME };
}

async function connectMongoClient(uri: string, dbName: string): Promise<Db> {
  const connectingClient = new MongoClient(uri, {
    serverSelectionTimeoutMS: 8000,
  });
  client = connectingClient;

  try {
    await connectingClient.connect();
    const connectedDatabase = connectingClient.db(dbName);

    // Unique indexes mirroring former SQLite constraints
    const usersCollection = collOf(connectedDatabase, COLLECTIONS.users);
    try {
      await usersCollection.dropIndex('email_1');
    } catch {
      // No legacy email index to remove.
    }
    await usersCollection.createIndex({ username: 1 }, { unique: true, sparse: true });
    await usersCollection.createIndex({ email: 1 }, { sparse: true });
    await collOf(connectedDatabase, COLLECTIONS.requests).createIndex({ tracking_number: 1 }, { unique: true });
    await collOf(connectedDatabase, COLLECTIONS.requests).createIndex({ queue_number: 1 });
    await collOf(connectedDatabase, COLLECTIONS.documents).createIndex({ code: 1 }, { unique: true });
    await collOf(connectedDatabase, COLLECTIONS.evaluations).createIndex({ user_id: 1 }, { unique: true });
    await collOf(connectedDatabase, COLLECTIONS.smsLogs).createIndex({ request_id: 1, created_at: -1 });

    await seedIfEmpty(connectedDatabase);

    database = connectedDatabase;
    console.log(`[Barangay Kaong System] Connected to MongoDB: ${dbName}`);
    return connectedDatabase;
  } catch (err) {
    await connectingClient.close().catch(() => {});
    if (client === connectingClient) client = null;
    throw err;
  }
}

export async function connectDb(uri: string | undefined = MONGODB_URI, dbName: string = DB_NAME): Promise<Db> {
  if (database) return database;
  if (connectionPromise) return connectionPromise;

  const pendingConnection = (async () => {
    let resolvedUri = uri?.trim();
    let resolvedDbName = dbName || DB_NAME; const allowMemoryFallback = process.env.NODE_ENV !== 'production' && process.env.VERCEL !== '1';          

    try {
      if (!resolvedUri) {         if (!allowMemoryFallback) throw new Error('MONGODB_URI or DATABASE_URI must be configured.');
        const fallback = await tryMemoryFallback();
        resolvedUri = fallback.uri;
        resolvedDbName = fallback.dbName;
      }

      return await connectMongoClient(resolvedUri, resolvedDbName);
    } catch (err) {
      if (allowMemoryFallback && (!resolvedUri || (err instanceof Error && err.name === 'MongoServerError'))) {
        try {
          const fallback = await tryMemoryFallback();
          return await connectMongoClient(fallback.uri, fallback.dbName);
        } catch {
          throw new Error('MONGODB_URI must be configured or a local fallback MongoDB should be available.');
        }
      }

      throw err;
    }
  })();

  connectionPromise = pendingConnection;
  try {
    return await pendingConnection;
  } finally {
    if (connectionPromise === pendingConnection) connectionPromise = null;
  }
}

export function getDb(): Db {
  if (!database) {
    throw new Error('MongoDB not connected. Call connectDb() first.');
  }
  return database;
}

export async function closeDb(): Promise<void> {
  if (client) {
    await client.close();
    client = null;
  }

  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }

  database = null;
  connectionPromise = null;
}

/**
 * Sequential numeric ids per collection (replaces SQLite AUTOINCREMENT).
 * Stored in the `counters` collection with atomic $inc.
 */
export async function getNextId(db: Db, collectionName: string): Promise<number> {
  const counters = db.collection(COLLECTIONS.counters) as Collection<{ _id: string; seq: number }>;
  const options: FindOneAndUpdateOptions = { upsert: true, returnDocument: 'after' };
  const result = await counters.findOneAndUpdate(
    { _id: collectionName },
    { $inc: { seq: 1 } },
    options
  );
  return result ? Number((result as unknown as { seq: number }).seq) : 1;
}

/**
 * Convert a Mongo document to the API shape used by the frontend:
 * strips `_id` and exposes it as `id` (numeric, like the old SQLite rows).
 */
export function toApp<T extends Record<string, any>>(doc: T | null): (Omit<T, '_id'> & { id: number }) | null {
  if (!doc) return null;
  const { _id, ...rest } = doc;
  return { ...rest, id: _id } as Omit<T, '_id'> & { id: number };
}

export function toAppList<T extends Record<string, any>>(docs: T[]): Array<Omit<T, '_id'> & { id: number }> {
  return docs.map(d => toApp(d) as Omit<T, '_id'> & { id: number });
}

const COLLECTION_KEYS = Object.keys(COLLECTIONS) as Array<keyof typeof COLLECTIONS>;

/**
 * Initializes missing catalog data. Demo accounts are only created when seed
 * passwords are explicitly configured; existing records are left untouched.
 */
async function seedIfEmpty(db: Db): Promise<void> {
  const counters = db.collection(COLLECTIONS.counters) as Collection<{ _id: string; seq: number }>;
  // Initialize counters from existing data when re-seeding into a partially filled db
  for (const key of COLLECTION_KEYS) {
    const coll = collOf(db, COLLECTIONS[key]);
    const highest = (await coll.find({}, { projection: { _id: 1 } }).sort({ _id: -1 }).limit(1).toArray())[0];
    const startSeq = highest ? Number(highest._id) : 0;
    await counters.updateOne(
      { _id: key },
      { $max: { seq: startSeq } },
      { upsert: true }
    );
  }

  const usersColl = collOf(db, COLLECTIONS.users);
  const usersWithoutUsername = await usersColl.find({ username: { $exists: false } }).toArray();
  for (const legacyUser of usersWithoutUsername) {
    const base = String(legacyUser.email || `user${legacyUser._id}`)
      .split('@')[0]
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, '') || `user${legacyUser._id}`;
    let candidate = base;
    let suffix = 1;
    while (await usersColl.findOne({ username: candidate, _id: { $ne: legacyUser._id } })) {
      candidate = `${base}${suffix++}`;
    }
    await usersColl.updateOne({ _id: legacyUser._id }, { $set: { username: candidate } });
  }

  const seedPasswords = {
    resident: process.env.SEED_RESIDENT_PASSWORD,
    staff: process.env.SEED_STAFF_PASSWORD,
    admin: process.env.SEED_ADMIN_PASSWORD,
  };
  const now = new Date();

  const configuredSeedPasswords = Object.values(seedPasswords).filter(Boolean).length;
  if (configuredSeedPasswords > 0) {
    if (configuredSeedPasswords !== 3) {
      throw new Error('Set all SEED_*_PASSWORD values or leave all of them empty.');
    }

    const { resident, staff, admin } = seedPasswords;
    if (!resident || !staff || !admin) {
      throw new Error('Set all SEED_*_PASSWORD values or leave all of them empty.');
    }

    const demoAccounts = [
      { username: 'resident', role: 'resident', email: 'resident@kaong.gov.ph', password: resident, full_name: 'Demo Resident' },
      { username: 'staff', role: 'staff', email: 'staff@kaong.gov.ph', password: staff, full_name: 'Demo Staff' },
      { username: 'admin', role: 'admin', email: 'admin@kaong.gov.ph', password: admin, full_name: 'Demo Admin' },
    ] as const;

    for (const account of demoAccounts) {
      const existing = await usersColl.findOne({
        $or: [{ role: account.role }, { username: account.username }],
      });
      if (existing) continue;

      const newId = await getNextId(db, COLLECTIONS.users);
      const passwordHash = await bcrypt.hash(account.password, 10);
      await usersColl.insertOne({
        _id: newId,
        username: account.username,
        email: account.email,
        password_hash: passwordHash,
        full_name: account.full_name,
        role: account.role,
        contact_number: '',
        address_purok: 'Demo address',
        birthdate: '2000-01-01',
        civil_status: 'Not provided',
        is_verified: 1,
        created_at: now,
      });
    }
  }

  const documentsColl = collOf(db, COLLECTIONS.documents);
  const documentCount = await documentsColl.countDocuments();
  const seedDefaultCatalog = documentCount === 0;
  if (seedDefaultCatalog) {
    await counters.updateOne(
      { _id: COLLECTIONS.documents },
      { $max: { seq: 4 } },
      { upsert: true }
    );

    await documentsColl.insertMany([
      {
        _id: 1, code: 'clearance', name: 'Barangay Clearance', tagalog_name: 'Katibayan ng Barangay',
        description: 'Official document certifying good standing and moral integrity in the community. Commonly required for job applications, postal ID, business permits, and bank transactions.',
        processing_fee: 0.0, processing_days: 1, is_active: 1, icon_name: 'FileBadge', created_at: now, updated_at: now,
      },
      {
        _id: 2, code: 'brgy_id', name: 'Barangay ID Card', tagalog_name: 'Kard ng Pagkakakilanlan sa Barangay',
        description: 'Official laminated community photo identification card verifying permanent residency in Barangay Kaong, Silang, Cavite.',
        processing_fee: 80.0, processing_days: 2, is_active: 1, icon_name: 'CreditCard', created_at: now, updated_at: now,
      },
      {
        _id: 3, code: 'indigency', name: 'Certificate of Indigency', tagalog_name: 'Sertipiko ng Kawalan ng Sapat na Kita',
        description: 'Free certificate issued to low-income residents and families seeking financial, educational, medical, or legal assistance from DSWD, hospitals, or PAO.',
        processing_fee: 0.0, processing_days: 1, is_active: 1, icon_name: 'HeartHandshake', created_at: now, updated_at: now,
      },
      {
        _id: 4, code: 'cedula', name: 'Cedula (Community Tax Certificate)', tagalog_name: 'Sertipiko ng Buwis sa Pamayanan',
        description: 'Official tax certificate issued to individuals upon payment of community tax, essential for notarization, employment, and government filings.',
        processing_fee: 65.0, processing_days: 1, is_active: 1, icon_name: 'Receipt', created_at: now, updated_at: now,
      },
    ]);
  }

  // Barangay Clearance is issued free of charge.
  await documentsColl.updateOne(
    { code: 'clearance' },
    { $set: { processing_fee: 0, updated_at: now } }
  );

  const requirements: Array<{ document_id: number; title: string; tagalog_title: string; description: string; is_mandatory: number }> = [
    // 1. Barangay Clearance
    { document_id: 1, title: 'Valid Government-issued Photo ID', tagalog_title: 'Balidong ID mula sa Pamahalaan', description: 'UMID, PhilSys National ID, Driver License, Passport, Postal ID, or Student ID.', is_mandatory: 1 },
    { document_id: 1, title: 'Proof of Residency / Utility Bill', tagalog_title: 'Katibayan ng Paninirahan', description: 'Recent Meralco, water bill, or Purok Leader endorsement showing Kaong address.', is_mandatory: 1 },
    { document_id: 1, title: 'Current Year Cedula (CTC)', tagalog_title: 'Kasalukuyang Taon na Cedula', description: 'Official Community Tax Certificate for the current fiscal year (can also be requested here).', is_mandatory: 1 },
    // 2. Barangay ID
    { document_id: 2, title: '2x2 Recent ID Photo (White Background)', tagalog_title: '2x2 Litrato na may Puting Background', description: 'Formal photo taken within the last 6 months.', is_mandatory: 1 },
    { document_id: 2, title: 'Proof of Kaong Residency (At least 6 months)', tagalog_title: 'Katibayan ng Paninirahan nang hindi bababa sa 6 buwan', description: 'Purok certification, voter certificate, or electric/water bill.', is_mandatory: 1 },
    { document_id: 2, title: 'PSA Birth Certificate or Any Primary ID', tagalog_title: 'PSA Birth Certificate o Pangunahing Balidong ID', description: 'To verify full legal name, date of birth, and civil status.', is_mandatory: 1 },
    // 3. Certificate of Indigency
    { document_id: 3, title: 'Valid Government or Student ID', tagalog_title: 'Balidong ID o Student ID', description: 'Proof of identity of the applicant or household representative.', is_mandatory: 1 },
    { document_id: 3, title: 'Purok Leader Endorsement / Verification', tagalog_title: 'Pagpapatunay mula sa Purok Leader', description: 'Validation that the resident or family belongs to the low-income bracket in the purok.', is_mandatory: 1 },
    { document_id: 3, title: 'Hospital Referral or Assessment Slip (Optional)', tagalog_title: 'Medical Abstract / Hospital Bill / Referral Slip (Kung mayroon)', description: 'Supporting paperwork for hospital, DSWD, scholarship, or funeral aid.', is_mandatory: 0 },
    // 4. Cedula
    { document_id: 4, title: 'Valid ID with Date of Birth', tagalog_title: 'Balidong ID na may Petsa ng Kapanganakan', description: 'Used to confirm age, citizenship, and identity.', is_mandatory: 1 },
    { document_id: 4, title: 'Proof of Income / ITR / Payslip (for employed)', tagalog_title: 'Katibayan ng Kita o Payslip (kung nagtatrabaho)', description: 'Needed to compute the proportional community tax due for the year.', is_mandatory: 0 },
  ];

  const requirementsColl = collOf(db, COLLECTIONS.requirements);
  if (seedDefaultCatalog && (await requirementsColl.countDocuments()) === 0) {
    const seededRequirements = requirements.map((req, idx) => ({ _id: idx + 1, ...req, created_at: now }));
    await counters.updateOne(
      { _id: COLLECTIONS.requirements },
      { $max: { seq: seededRequirements.length } },
      { upsert: true }
    );
    await requirementsColl.insertMany(seededRequirements);
  }

  console.log('[Barangay Kaong System] MongoDB catalog initialization complete.');
}

/**
 * Typed collection accessors (documents keep numeric _id as before SQLite migration).
 */
export function col(name: string): Collection<AppDoc> {
  return getDb().collection(name) as Collection<AppDoc>;
}

/** Untyped-handle helper for seed/init code: enforces the numeric _id schema. */
function collOf(db: Db, name: string): Collection<AppDoc> {
  return db.collection(name) as Collection<AppDoc>;
}
