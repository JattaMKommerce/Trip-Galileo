import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import Database from 'better-sqlite3';
import { runMigrations } from './migrations.mjs';

const DATA_DIR = path.resolve(process.cwd(), 'server', 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });

const DB_PATH = process.env.CRM_DB_PATH || path.join(DATA_DIR, 'crm.sqlite');
export const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  const [salt, hash] = String(stored || '').split(':');
  if (!salt || !hash) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

db.exec(`
  CREATE TABLE IF NOT EXISTS crm_users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'agent',
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS crm_sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES crm_users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS clients (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    mobile TEXT NOT NULL,
    email TEXT DEFAULT '',
    city TEXT DEFAULT '',
    company_id INTEGER,
    notes TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_clients_mobile ON clients(mobile);

  CREATE TABLE IF NOT EXISTS companies (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    industry TEXT DEFAULT 'Corporate',
    gst_number TEXT DEFAULT '',
    contact_person TEXT DEFAULT '',
    phone TEXT DEFAULT '',
    email TEXT DEFAULT '',
    city TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'Active',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS queries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    query_code TEXT NOT NULL UNIQUE,
    client_id INTEGER,
    customer_name TEXT NOT NULL,
    mobile TEXT NOT NULL,
    email TEXT DEFAULT '',
    destination TEXT DEFAULT '',
    package_title TEXT DEFAULT '',
    package_slug TEXT DEFAULT '',
    service_type TEXT DEFAULT 'Holiday Package',
    travel_date TEXT DEFAULT '',
    nights INTEGER DEFAULT 0,
    adults INTEGER DEFAULT 2,
    children INTEGER DEFAULT 0,
    budget INTEGER DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'New',
    priority TEXT NOT NULL DEFAULT 'Warm',
    source TEXT NOT NULL DEFAULT 'website',
    page TEXT DEFAULT '',
    utm_json TEXT DEFAULT '',
    assigned_to INTEGER,
    follow_up_at TEXT DEFAULT '',
    notes_summary TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE SET NULL,
    FOREIGN KEY (assigned_to) REFERENCES crm_users(id) ON DELETE SET NULL
  );
  CREATE INDEX IF NOT EXISTS idx_queries_status ON queries(status);
  CREATE INDEX IF NOT EXISTS idx_queries_created ON queries(created_at);

  CREATE TABLE IF NOT EXISTS query_timeline (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    query_id INTEGER NOT NULL,
    action_type TEXT NOT NULL DEFAULT 'note',
    description TEXT NOT NULL,
    created_by TEXT NOT NULL DEFAULT 'System',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (query_id) REFERENCES queries(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_timeline_query ON query_timeline(query_id);

  CREATE TABLE IF NOT EXISTS itineraries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    destination TEXT NOT NULL,
    package_type TEXT NOT NULL DEFAULT 'FIT',
    nights INTEGER NOT NULL DEFAULT 4,
    days INTEGER NOT NULL DEFAULT 5,
    price INTEGER NOT NULL DEFAULT 0,
    currency TEXT NOT NULL DEFAULT 'INR',
    website_show INTEGER NOT NULL DEFAULT 1,
    overview TEXT DEFAULT '',
    days_json TEXT DEFAULT '[]',
    inclusions TEXT DEFAULT '',
    exclusions TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS bookings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    booking_code TEXT NOT NULL UNIQUE,
    query_id INTEGER,
    client_name TEXT NOT NULL,
    mobile TEXT NOT NULL,
    destination TEXT NOT NULL,
    package_title TEXT DEFAULT '',
    travel_start TEXT NOT NULL,
    travel_end TEXT DEFAULT '',
    pax_summary TEXT DEFAULT '2 Adults',
    total_amount INTEGER NOT NULL DEFAULT 0,
    paid_amount INTEGER NOT NULL DEFAULT 0,
    supplier_cost INTEGER NOT NULL DEFAULT 0,
    supplier_paid INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'Confirmed',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    invoice_no TEXT NOT NULL UNIQUE,
    booking_id INTEGER,
    party_type TEXT NOT NULL DEFAULT 'Client',
    party_name TEXT NOT NULL,
    amount INTEGER NOT NULL DEFAULT 0,
    payment_mode TEXT NOT NULL DEFAULT 'UPI',
    status TEXT NOT NULL DEFAULT 'Paid',
    due_date TEXT DEFAULT '',
    paid_at TEXT DEFAULT '',
    notes TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS activities (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    activity_type TEXT NOT NULL DEFAULT 'Call',
    query_id INTEGER,
    due_at TEXT NOT NULL,
    assigned_to INTEGER,
    status TEXT NOT NULL DEFAULT 'Pending',
    notes TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS travel_masters (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category TEXT NOT NULL DEFAULT 'Hotel',
    name TEXT NOT NULL,
    destination TEXT NOT NULL,
    supplier_name TEXT DEFAULT '',
    rate INTEGER NOT NULL DEFAULT 0,
    unit TEXT DEFAULT 'Per Night',
    status TEXT NOT NULL DEFAULT 'Active',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS comm_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    channel TEXT NOT NULL DEFAULT 'whatsapp',
    recipient TEXT NOT NULL,
    subject TEXT DEFAULT '',
    message TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Sent',
    sent_by TEXT DEFAULT 'System',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS attendance_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    work_date TEXT NOT NULL,
    check_in TEXT NOT NULL,
    check_out TEXT DEFAULT '',
    duration_minutes INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'Checked In',
    FOREIGN KEY (user_id) REFERENCES crm_users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS marketing_campaigns (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    channel TEXT NOT NULL DEFAULT 'Meta Ads',
    utm_campaign TEXT DEFAULT '',
    budget INTEGER NOT NULL DEFAULT 0,
    leads_count INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'Active',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS website_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL DEFAULT ''
  );
`);

// Safe migration for existing DBs missing service_type on queries
try {
  db.exec("ALTER TABLE queries ADD COLUMN service_type TEXT DEFAULT 'Holiday Package'");
} catch {
  /* column already exists */
}

runMigrations(db);

export function generateQueryCode(id) {
  const yr = new Date().getFullYear().toString().slice(-2);
  return `TG-${yr}${String(1000 + id)}`;
}

function seedIfEmpty() {
  const userCount = db.prepare('SELECT COUNT(*) AS c FROM crm_users').get().c;
  if (userCount === 0) {
    const insertUser = db.prepare(
      'INSERT INTO crm_users (name, email, password_hash, role) VALUES (?, ?, ?, ?)'
    );
    insertUser.run('Admin (TripGalileo)', 'admin@tripgalileo.com', hashPassword('Admin@123'), 'admin');
    insertUser.run('Team Manager', 'manager@tripgalileo.com', hashPassword('Manager@123'), 'manager');
    insertUser.run('Aishwarya S.', 'sales@tripgalileo.com', hashPassword('Sales@123'), 'agent');
  }

  const admin = db.prepare("SELECT id, name FROM crm_users WHERE role = 'admin' LIMIT 1").get();
  const agent = db.prepare("SELECT id, name FROM crm_users WHERE role = 'agent' LIMIT 1").get() || admin;

  if (db.prepare('SELECT COUNT(*) AS c FROM queries').get().c === 0) {
    const samples = [
      {
        name: 'Dr. Sameer Kapoor',
        mobile: '+919820112233',
        email: 'sameer.kapoor@example.com',
        destination: 'Dubai, Abu Dhabi',
        package_title: 'Amazing Dubai',
        service_type: 'Holiday Package',
        travel_date: '2026-12-18',
        nights: 6,
        adults: 2,
        children: 1,
        budget: 145000,
        status: 'New',
        priority: 'Hot',
        source: 'package',
        assigned_to: agent.id,
        follow_up_at: new Date().toISOString().slice(0, 10) + 'T15:00',
        notes_summary: 'Interested in Burj Khalifa + Desert Safari with 4-star Downtown hotel.'
      },
      {
        name: 'Pooja Hegde',
        mobile: '+919811445566',
        email: 'pooja.h@example.com',
        destination: 'Kashmir',
        package_title: 'Kashmir Luxury Houseboat & Gulmarg',
        service_type: 'Holiday Package',
        travel_date: '2026-12-24',
        nights: 5,
        adults: 4,
        children: 0,
        budget: 110000,
        status: 'Contacted',
        priority: 'Hot',
        source: 'destination',
        assigned_to: agent.id,
        follow_up_at: new Date().toISOString().slice(0, 10) + 'T16:30',
        notes_summary: 'Spoke on call; wants Dal Lake houseboat for 1 night + Pahalgam.'
      },
      {
        name: 'Vikramaditya Rao',
        mobile: '+919900778899',
        email: 'vikram.rao@example.com',
        destination: 'Vietnam',
        package_title: 'Vietnam & Halong Cruise',
        service_type: 'Flight + Hotel',
        travel_date: '2027-01-10',
        nights: 7,
        adults: 2,
        children: 0,
        budget: 128000,
        status: 'Quote Sent',
        priority: 'Warm',
        source: 'trip-planner',
        assigned_to: admin.id,
        follow_up_at: new Date(Date.now() + 86400 * 1000).toISOString().slice(0, 10) + 'T11:30',
        notes_summary: 'Sent 4-star Hanoi + Halong Bay + Da Nang itinerary PDF on WhatsApp.'
      },
      {
        name: 'Meenakshi Sundaram',
        mobile: '+919740112200',
        email: 'meenakshi@example.com',
        destination: 'Thailand',
        package_title: 'Bangkok & Phuket Island Escape',
        service_type: 'Group Tour',
        travel_date: '2026-12-08',
        nights: 5,
        adults: 3,
        children: 0,
        budget: 96000,
        status: 'Confirmed',
        priority: 'Hot',
        source: 'group-departure',
        assigned_to: agent.id,
        follow_up_at: '',
        notes_summary: 'Advance booking amount received. Passport copies collected.'
      }
    ];

    const insClient = db.prepare('INSERT INTO clients (name, mobile, email) VALUES (?, ?, ?)');
    const insQuery = db.prepare(`
      INSERT INTO queries (
        query_code, client_id, customer_name, mobile, email, destination, package_title, service_type,
        travel_date, nights, adults, children, budget, status, priority, source,
        assigned_to, follow_up_at, notes_summary
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insTimeline = db.prepare(
      'INSERT INTO query_timeline (query_id, action_type, description, created_by) VALUES (?, ?, ?, ?)'
    );

    db.transaction(() => {
      samples.forEach((s, idx) => {
        const c = insClient.run(s.name, s.mobile, s.email);
        const tempCode = `TG-TMP-${Date.now()}-${idx}`;
        const q = insQuery.run(
          tempCode, c.lastInsertRowid, s.name, s.mobile, s.email, s.destination, s.package_title, s.service_type,
          s.travel_date, s.nights, s.adults, s.children, s.budget, s.status, s.priority, s.source,
          s.assigned_to, s.follow_up_at, s.notes_summary
        );
        const code = generateQueryCode(Number(q.lastInsertRowid));
        db.prepare('UPDATE queries SET query_code = ? WHERE id = ?').run(code, q.lastInsertRowid);
        insTimeline.run(q.lastInsertRowid, 'created', `Query ${code} created from ${s.source}`, 'System');
        if (s.notes_summary) insTimeline.run(q.lastInsertRowid, 'note', s.notes_summary, agent.name);
      });
    })();
  }

  if (db.prepare('SELECT COUNT(*) AS c FROM companies').get().c === 0) {
    const insCo = db.prepare('INSERT INTO companies (name, industry, gst_number, contact_person, phone, email, city) VALUES (?, ?, ?, ?, ?, ?, ?)');
    insCo.run('Apex FinTech Pvt Ltd', 'Corporate MICE', '27AABCA1234F1Z5', 'Rohan Mehta', '+919820001122', 'travel@apexfintech.in', 'Mumbai');
    insCo.run('Luxe Voyages B2B', 'Travel Partner', '07AABCL5678K1Z2', 'Neha Kapoor', '+919811223344', 'desk@luxevoyages.in', 'New Delhi');
  }

  if (db.prepare('SELECT COUNT(*) AS c FROM itineraries').get().c === 0) {
    const insIt = db.prepare('INSERT INTO itineraries (title, destination, package_type, nights, days, price, website_show, overview) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
    insIt.run('Amazing Dubai 6N/7D', 'Dubai, Abu Dhabi', 'GIT', 6, 7, 54999, 1, 'Burj Khalifa, Desert Safari, Marina Cruise & Abu Dhabi City Tour.');
    insIt.run('Kashmir Paradise 5N/6D', 'Srinagar, Gulmarg, Pahalgam', 'FIT', 5, 6, 28500, 1, 'Dal Lake Shikara ride, Gondola Phase 1 & Betaab Valley.');
    insIt.run('Vietnam Highlights 7N/8D', 'Hanoi, Halong Bay, Da Nang', 'FIT', 7, 8, 62000, 1, 'Overnight Halong cruise, Ba Na Hills Golden Bridge & Hoi An.');
  }

  if (db.prepare('SELECT COUNT(*) AS c FROM bookings').get().c === 0) {
    const b = db.prepare('INSERT INTO bookings (booking_code, client_name, mobile, destination, package_title, travel_start, travel_end, pax_summary, total_amount, paid_amount, supplier_cost, supplier_paid, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
    b.run('BK-26101', 'Meenakshi Sundaram', '+919740112200', 'Thailand', 'Bangkok & Phuket Island Escape', '2026-12-08', '2026-12-13', '3 Adults', 96000, 45000, 74000, 30000, 'Confirmed');
  }

  if (db.prepare('SELECT COUNT(*) AS c FROM payments').get().c === 0) {
    const p = db.prepare('INSERT INTO payments (invoice_no, booking_id, party_type, party_name, amount, payment_mode, status, due_date, paid_at, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
    p.run('INV-2601', 1, 'Client', 'Meenakshi Sundaram', 45000, 'UPI', 'Paid', '2026-11-25', '2026-11-25', 'Booking advance received');
    p.run('INV-2602', 1, 'Client', 'Meenakshi Sundaram', 51000, 'Bank Transfer', 'Unpaid', '2026-12-01', '', 'Balance before departure');
    p.run('SUP-2601', 1, 'Supplier', 'Siam DMC Thailand', 44000, 'Bank Transfer', 'Pending', '2026-12-02', '', 'Remaining land package payable');
  }

  if (db.prepare('SELECT COUNT(*) AS c FROM activities').get().c === 0) {
    const a = db.prepare('INSERT INTO activities (title, activity_type, due_at, assigned_to, status, notes) VALUES (?, ?, ?, ?, ?, ?)');
    a.run('Send revised Dubai hotel options to Dr. Sameer', 'Call', new Date().toISOString().slice(0, 10) + 'T15:00', agent.id, 'Pending', 'Compare 4-star Downtown vs Marina');
    a.run('Confirm Dal Lake Houseboat availability', 'Task', new Date().toISOString().slice(0, 10) + 'T17:00', agent.id, 'Pending', 'Check for 24 Dec check-in');
  }

  if (db.prepare('SELECT COUNT(*) AS c FROM travel_masters').get().c === 0) {
    const m = db.prepare('INSERT INTO travel_masters (category, name, destination, supplier_name, rate, unit) VALUES (?, ?, ?, ?, ?, ?)');
    m.run('Hotel', 'Ibis Styles Dubai Jumeira', 'Dubai', 'Arabian Nights DMC', 6800, 'Per Night');
    m.run('Transport', 'Private Innova Crysta', 'Kashmir', 'Chinar Travels', 3500, 'Per Day');
    m.run('Sightseeing', 'Burj Khalifa 124th Floor Non-Prime', 'Dubai', 'Arabian Nights DMC', 3900, 'Per Adult');
    m.run('Visa', 'Dubai 30-Day Tourist eVisa', 'Dubai', 'VFS / Direct', 6500, 'Per Pax');
  }

  if (db.prepare('SELECT COUNT(*) AS c FROM comm_logs').get().c === 0) {
    const c = db.prepare('INSERT INTO comm_logs (channel, recipient, subject, message, sent_by) VALUES (?, ?, ?, ?, ?)');
    c.run('whatsapp', '+919900778899', '', 'Hi Vikramaditya, sharing your 7N Vietnam itinerary & Halong Cruise quote!', agent.name);
    c.run('email', 'meenakshi@example.com', 'Booking Confirmation BK-26101', 'Thank you for booking Thailand with TripGalileo. Advance receipt attached.', admin.name);
  }

  if (db.prepare('SELECT COUNT(*) AS c FROM marketing_campaigns').get().c === 0) {
    const mc = db.prepare('INSERT INTO marketing_campaigns (name, channel, utm_campaign, budget, leads_count, status) VALUES (?, ?, ?, ?, ?, ?)');
    mc.run('Winter Dubai & Desert Safari', 'Meta Ads', 'winter_dubai_26', 25000, 18, 'Active');
    mc.run('Kashmir Snow Season', 'Google Search', 'kashmir_snow_26', 18000, 12, 'Active');
  }

  if (db.prepare('SELECT COUNT(*) AS c FROM website_settings').get().c === 0) {
    const ws = db.prepare('INSERT INTO website_settings (key, value) VALUES (?, ?)');
    ws.run('site_name', 'TripGalileo');
    ws.run('support_phone', '+91 98200 00000');
    ws.run('support_email', 'hello@tripgalileo.com');
    ws.run('whatsapp_number', '919820000000');
    ws.run('client_portal_enabled', '1');
    ws.run('auto_lead_whatsapp', '1');
  }
}

seedIfEmpty();
