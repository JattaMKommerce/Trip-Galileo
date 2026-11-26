export const RBAC_MODULES = [
  { key: 'dashboard', label: 'Dashboard' },
  { key: 'queries', label: 'Queries & Leads' },
  { key: 'clients', label: 'Clients' },
  { key: 'companies', label: 'Companies' },
  { key: 'itineraries', label: 'Itineraries' },
  { key: 'bookings', label: 'Bookings' },
  { key: 'payments', label: 'Payments' },
  { key: 'activities', label: 'Activities' },
  { key: 'whatsapp', label: 'WhatsApp' },
  { key: 'mail', label: 'Mail' },
  { key: 'masters', label: 'Travel Masters' },
  { key: 'reports', label: 'Reports' },
  { key: 'attendance', label: 'Attendance' },
  { key: 'marketing', label: 'Marketing' },
  { key: 'settings', label: 'Website Settings' },
  { key: 'users', label: 'Users & Roles' },
  { key: 'audit', label: 'Audit Logs' }
];

export const RBAC_ACTIONS = ['view', 'create', 'edit', 'delete', 'assign', 'view_all'];

function hasColumn(db, table, column) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all();
  return cols.some((c) => c.name === column);
}

function addColumnIfMissing(db, table, column, definition) {
  if (!hasColumn(db, table, column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

const DEFAULT_ROLE_PERMS = {
  admin: () => true,
  manager: (mod, act) => {
    if (mod === 'users' || mod === 'audit' || mod === 'settings') return act === 'view';
    if (act === 'delete') return ['queries', 'activities', 'itineraries'].includes(mod);
    return true;
  },
  agent: (mod, act) => {
    if (['dashboard', 'queries', 'clients', 'activities'].includes(mod)) {
      return ['view', 'create', 'edit'].includes(act);
    }
    if (['whatsapp', 'mail', 'attendance'].includes(mod)) {
      return ['view', 'create'].includes(act);
    }
    if (['itineraries', 'bookings', 'masters'].includes(mod)) {
      return act === 'view';
    }
    return false;
  }
};

export const migrations = [
  {
    id: '001_phase_a_rbac_and_audit',
    name: 'Add roles, role_permissions, audit_logs, and soft-delete / ownership columns',
    up(db) {
      db.exec(`
        CREATE TABLE IF NOT EXISTS roles (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          role_key TEXT NOT NULL UNIQUE,
          role_name TEXT NOT NULL,
          description TEXT DEFAULT '',
          is_system INTEGER NOT NULL DEFAULT 0,
          status INTEGER NOT NULL DEFAULT 1,
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS role_permissions (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          role_key TEXT NOT NULL,
          module_key TEXT NOT NULL,
          action_key TEXT NOT NULL,
          allowed INTEGER NOT NULL DEFAULT 0,
          UNIQUE(role_key, module_key, action_key)
        );
        CREATE INDEX IF NOT EXISTS idx_role_perms_role ON role_permissions(role_key);

        CREATE TABLE IF NOT EXISTS audit_logs (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          actor_id INTEGER,
          actor_name TEXT NOT NULL,
          actor_role TEXT NOT NULL DEFAULT '',
          action TEXT NOT NULL,
          module_key TEXT NOT NULL,
          record_id INTEGER,
          summary TEXT NOT NULL,
          before_json TEXT DEFAULT '',
          after_json TEXT DEFAULT '',
          ip_address TEXT DEFAULT '',
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );
        CREATE INDEX IF NOT EXISTS idx_audit_module_record ON audit_logs(module_key, record_id);
        CREATE INDEX IF NOT EXISTS idx_audit_actor ON audit_logs(actor_id);
        CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at);
      `);

      addColumnIfMissing(db, 'crm_users', 'updated_at', "TEXT DEFAULT ''");
      addColumnIfMissing(db, 'queries', 'created_by', 'INTEGER DEFAULT NULL');
      addColumnIfMissing(db, 'queries', 'deleted_at', 'TEXT DEFAULT NULL');
      addColumnIfMissing(db, 'clients', 'created_by', 'INTEGER DEFAULT NULL');
      addColumnIfMissing(db, 'clients', 'deleted_at', 'TEXT DEFAULT NULL');
      addColumnIfMissing(db, 'activities', 'created_by', 'INTEGER DEFAULT NULL');
      addColumnIfMissing(db, 'activities', 'deleted_at', 'TEXT DEFAULT NULL');

      const insRole = db.prepare(
        'INSERT OR IGNORE INTO roles (role_key, role_name, description, is_system) VALUES (?, ?, ?, 1)'
      );
      insRole.run('admin', 'Administrator', 'Full access to all modules, user management, and audit logs');
      insRole.run('manager', 'Manager', 'Team oversight across queries, bookings, payments, and reports');
      insRole.run('agent', 'Sales Agent', 'Restricted to assigned queries, follow-ups, and linked clients');

      const insPerm = db.prepare(
        'INSERT OR IGNORE INTO role_permissions (role_key, module_key, action_key, allowed) VALUES (?, ?, ?, ?)'
      );
      for (const roleKey of Object.keys(DEFAULT_ROLE_PERMS)) {
        const rule = DEFAULT_ROLE_PERMS[roleKey];
        for (const mod of RBAC_MODULES) {
          for (const act of RBAC_ACTIONS) {
            insPerm.run(roleKey, mod.key, act, rule(mod.key, act) ? 1 : 0);
          }
        }
      }
    },
    down(db) {
      db.exec(`
        DROP TABLE IF EXISTS audit_logs;
        DROP TABLE IF EXISTS role_permissions;
        DROP TABLE IF EXISTS roles;
      `);
    }
  }
];

export function runMigrations(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const applied = new Set(
    db.prepare('SELECT id FROM schema_migrations').all().map((r) => r.id)
  );

  for (const m of migrations) {
    if (applied.has(m.id)) continue;
    db.transaction(() => {
      m.up(db);
      db.prepare('INSERT INTO schema_migrations (id, name) VALUES (?, ?)').run(m.id, m.name);
    })();
  }
}

export function rollbackLastMigration(db) {
  const last = db.prepare('SELECT id FROM schema_migrations ORDER BY applied_at DESC, rowid DESC LIMIT 1').get();
  if (!last) return null;
  const m = migrations.find((item) => item.id === last.id);
  if (!m) throw new Error(`Migration ${last.id} not found`);
  db.transaction(() => {
    m.down(db);
    db.prepare('DELETE FROM schema_migrations WHERE id = ?').run(m.id);
  })();
  return m.id;
}
