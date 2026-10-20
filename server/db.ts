import initSqlJs, { Database as SqlJsDatabase } from 'sql.js';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';

const DB_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DB_DIR, 'kaong_system.sqlite');

let dbInstance: SqlJsDatabase | null = null;

export async function getDb(): Promise<SqlJsDatabase> {
  if (dbInstance) return dbInstance;

  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }

  const SQL = await initSqlJs();

  if (fs.existsSync(DB_FILE)) {
    const fileBuffer = fs.readFileSync(DB_FILE);
    dbInstance = new SQL.Database(fileBuffer);
  } else {
    dbInstance = new SQL.Database();
  }

  initTables(dbInstance);
  await seedInitialData(dbInstance);
  saveDb();

  return dbInstance;
}

export function saveDb(): void {
  if (!dbInstance) return;
  const data = dbInstance.export();
  const buffer = Buffer.from(data);
  fs.writeFileSync(DB_FILE, buffer);
}

// Helper functions for SQL operations
export function queryAll<T = any>(sql: string, params: any[] = []): T[] {
  if (!dbInstance) throw new Error('Database not initialized');
  const stmt = dbInstance.prepare(sql);
  stmt.bind(params);
  const rows: T[] = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject() as unknown as T);
  }
  stmt.free();
  return rows;
}

export function queryOne<T = any>(sql: string, params: any[] = []): T | null {
  const rows = queryAll<T>(sql, params);
  return rows.length > 0 ? rows[0] : null;
}

export function execute(sql: string, params: any[] = []): { lastInsertRowId: number; changes: number } {
  if (!dbInstance) throw new Error('Database not initialized');
  dbInstance.run(sql, params);
  const res = dbInstance.exec('SELECT last_insert_rowid() as id, changes() as changes');
  const lastInsertRowId = (res[0]?.values[0]?.[0] as number) || 0;
  const changes = (res[0]?.values[0]?.[1] as number) || 0;
  saveDb();
  return { lastInsertRowId, changes };
}

function initTables(db: SqlJsDatabase) {
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'resident',
      contact_number TEXT NOT NULL,
      address_purok TEXT NOT NULL,
      birthdate TEXT,
      civil_status TEXT,
      is_verified INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      tagalog_name TEXT NOT NULL,
      description TEXT NOT NULL,
      processing_fee REAL NOT NULL DEFAULT 0.00,
      processing_days INTEGER NOT NULL DEFAULT 1,
      is_active INTEGER DEFAULT 1,
      icon_name TEXT DEFAULT 'FileText',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS requirements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      document_id INTEGER NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      tagalog_title TEXT NOT NULL,
      description TEXT,
      is_mandatory INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tracking_number TEXT UNIQUE NOT NULL,
      user_id INTEGER NOT NULL REFERENCES users(id),
      document_id INTEGER NOT NULL REFERENCES documents(id),
      purpose TEXT NOT NULL,
      specific_details TEXT,
      status TEXT NOT NULL DEFAULT 'Submitted',
      staff_remarks TEXT,
      queue_number INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS uploads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_id INTEGER NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
      requirement_id INTEGER REFERENCES requirements(id),
      file_name TEXT NOT NULL,
      file_url TEXT NOT NULL,
      file_type TEXT,
      file_size INTEGER,
      uploaded_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS status_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_id INTEGER NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
      changed_by_user_id INTEGER REFERENCES users(id),
      previous_status TEXT,
      new_status TEXT NOT NULL,
      remarks TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS authorized_pickups (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_id INTEGER NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
      authorized_name TEXT NOT NULL,
      relationship TEXT NOT NULL,
      valid_id_type TEXT NOT NULL,
      valid_id_number TEXT NOT NULL,
      contact_number TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS sms_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_id INTEGER REFERENCES requests(id),
      recipient_number TEXT NOT NULL,
      message TEXT NOT NULL,
      provider TEXT NOT NULL DEFAULT 'mock',
      status TEXT NOT NULL DEFAULT 'Sent',
      sent_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS evaluations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id),
      user_role TEXT NOT NULL,
      pu1 INTEGER NOT NULL,
      pu2 INTEGER NOT NULL,
      pu3 INTEGER NOT NULL,
      pu4 INTEGER NOT NULL,
      peou1 INTEGER NOT NULL,
      peou2 INTEGER NOT NULL,
      peou3 INTEGER NOT NULL,
      peou4 INTEGER NOT NULL,
      bi1 INTEGER NOT NULL,
      bi2 INTEGER NOT NULL,
      bi3 INTEGER NOT NULL,
      comments TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);
}

async function seedInitialData(db: SqlJsDatabase) {
  // Check if users already seeded
  const res = db.exec('SELECT COUNT(*) as cnt FROM users');
  const count = (res[0]?.values[0]?.[0] as number) || 0;
  if (count > 0) return;

  const residentHash = await bcrypt.hash('process.env.SEED_RESIDENT_PASSWORD!', 10);
  const staffHash = await bcrypt.hash('process.env.SEED_STAFF_PASSWORD!', 10);
  const adminHash = await bcrypt.hash('process.env.SEED_ADMIN_PASSWORD!', 10);

  // Seed Users
  db.run(`
    INSERT INTO users (email, password_hash, full_name, role, contact_number, address_purok, birthdate, civil_status, is_verified)
    VALUES 
      ('resident@example.invalid', ?, 'Demo Resident', 'resident', '0000000000', 'Purok 3, Barangay Kaong', '1995-06-12', 'Single', 1),
      ('staff@example.invalid', ?, 'Demo Staff', 'staff', '0000000000', 'Purok 1, Barangay Kaong', '1988-11-20', 'Married', 1),
      ('admin@example.invalid', ?, 'Demo Admin', 'admin', '0000000000', 'Purok 2, Barangay Kaong', '1975-03-15', 'Married', 1);
  `, [residentHash, staffHash, adminHash]);

  // Seed Documents
  db.run(`
    INSERT INTO documents (id, code, name, tagalog_name, description, processing_fee, processing_days, is_active, icon_name)
    VALUES
      (1, 'clearance', 'Barangay Clearance', 'Katibayan ng Barangay', 'Official document certifying good standing and moral integrity in the community. Commonly required for job applications, postal ID, business permits, and bank transactions.', 50.00, 1, 1, 'FileBadge'),
      (2, 'brgy_id', 'Barangay ID Card', 'Kard ng Pagkakakilanlan sa Barangay', 'Official laminated community photo identification card verifying permanent residency in Barangay Kaong, Silang, Cavite.', 80.00, 2, 1, 'CreditCard'),
      (3, 'indigency', 'Certificate of Indigency', 'Sertipiko ng Kawalan ng Sapat na Kita', 'Free certificate issued to low-income residents and families seeking financial, educational, medical, or legal assistance from DSWD, hospitals, or PAO.', 0.00, 1, 1, 'HeartHandshake'),
      (4, 'cedula', 'Cedula (Community Tax Certificate)', 'Sertipiko ng Buwis sa Pamayanan', 'Official tax certificate issued to individuals upon payment of community tax, essential for notarization, employment, and government filings.', 65.00, 1, 1, 'Receipt');
  `);

  // Seed Requirements for each document
  // 1. Barangay Clearance (document_id = 1)
  db.run(`
    INSERT INTO requirements (document_id, title, tagalog_title, description, is_mandatory)
    VALUES
      (1, 'Valid Government-issued Photo ID', 'Balidong ID mula sa Pamahalaan', 'UMID, PhilSys National ID, Driver License, Passport, Postal ID, or Student ID.', 1),
      (1, 'Proof of Residency / Utility Bill', 'Katibayan ng Paninirahan', 'Recent Meralco, water bill, or Purok Leader endorsement showing Kaong address.', 1),
      (1, 'Current Year Cedula (CTC)', 'Kasalukuyang Taon na Cedula', 'Official Community Tax Certificate for the current fiscal year (can also be requested here).', 1);
  `);

  // 2. Barangay ID (document_id = 2)
  db.run(`
    INSERT INTO requirements (document_id, title, tagalog_title, description, is_mandatory)
    VALUES
      (2, '2x2 Recent ID Photo (White Background)', '2x2 Litrato na may Puting Background', 'Formal photo taken within the last 6 months.', 1),
      (2, 'Proof of Kaong Residency (At least 6 months)', 'Katibayan ng Paninirahan nang hindi bababa sa 6 buwan', 'Purok certification, voter certificate, or electric/water bill.', 1),
      (2, 'PSA Birth Certificate or Any Primary ID', 'PSA Birth Certificate o Pangunahing Balidong ID', 'To verify full legal name, date of birth, and civil status.', 1);
  `);

  // 3. Certificate of Indigency (document_id = 3)
  db.run(`
    INSERT INTO requirements (document_id, title, tagalog_title, description, is_mandatory)
    VALUES
      (3, 'Valid Government or Student ID', 'Balidong ID o Student ID', 'Proof of identity of the applicant or household representative.', 1),
      (3, 'Purok Leader Endorsement / Verification', 'Pagpapatunay mula sa Purok Leader', 'Validation that the resident or family belongs to the low-income bracket in the purok.', 1),
      (3, 'Hospital Referral or Assessment Slip (Optional)', 'Medical Abstract / Hospital Bill / Referral Slip (Kung mayroon)', 'Supporting paperwork for hospital, DSWD, scholarship, or funeral aid.', 0);
  `);

  // 4. Cedula (document_id = 4)
  db.run(`
    INSERT INTO requirements (document_id, title, tagalog_title, description, is_mandatory)
    VALUES
      (4, 'Valid ID with Date of Birth', 'Balidong ID na may Petsa ng Kapanganakan', 'Used to confirm age, citizenship, and identity.', 1),
      (4, 'Proof of Income / ITR / Payslip (for employed)', 'Katibayan ng Kita o Payslip (kung nagtatrabaho)', 'Needed to compute the proportional community tax due for the year.', 0);
  `);
}
