import React, { useEffect, useState } from 'react';
import { Shield, UserPlus, CheckCircle2, History, Search } from 'lucide-react';
import { localCrm, CrmUser, CrmRole, AuditLogEntry, PermissionMatrix, can } from '../../services/localCrm';

const card: React.CSSProperties = { background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '12px', overflowX: 'auto' };
const th: React.CSSProperties = { padding: '11px 14px', background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', textAlign: 'left', color: '#475569', fontSize: '0.8rem', fontWeight: 700 };
const td: React.CSSProperties = { padding: '11px 14px', borderBottom: '1px solid #F1F5F9', fontSize: '0.84rem' };
const inp: React.CSSProperties = { padding: '8px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.84rem', width: '100%' };
const btnPrimary: React.CSSProperties = { padding: '8px 14px', borderRadius: '8px', border: 'none', background: '#0284C7', color: '#FFFFFF', fontWeight: 700, fontSize: '0.84rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' };

const ROLE_BADGE: Record<string, { bg: string; text: string }> = {
  admin: { bg: '#EEF2FF', text: '#3730A3' },
  manager: { bg: '#ECFDF5', text: '#047857' },
  agent: { bg: '#F1F5F9', text: '#334155' }
};

export const UsersRolesView: React.FC<{ currentUser: CrmUser }> = ({ currentUser }) => {
  const [tab, setTab] = useState<'users' | 'roles'>('users');
  const [users, setUsers] = useState<CrmUser[]>([]);
  const [roles, setRoles] = useState<CrmRole[]>([]);
  const [modules, setModules] = useState<Array<{ key: string; label: string }>>([]);
  const [actions, setActions] = useState<string[]>([]);
  const [selectedRole, setSelectedRole] = useState('agent');
  const [matrix, setMatrix] = useState<PermissionMatrix>({});
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'agent' });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const canCreate = can(currentUser, 'users', 'create');
  const canEdit = can(currentUser, 'users', 'edit');

  const load = async () => {
    try {
      const [uRes, rRes] = await Promise.all([localCrm.getAdminUsers(), localCrm.getRoles()]);
      setUsers(uRes.users);
      setRoles(rRes.roles);
      setModules(rRes.modules);
      setActions(rRes.actions);
      const activeRole = rRes.roles.find((r) => r.role_key === selectedRole) || rRes.roles[0];
      if (activeRole) setMatrix(activeRole.permissions);
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  useEffect(() => { load(); }, []);

  useEffect(() => {
    const r = roles.find((item) => item.role_key === selectedRole);
    if (r) setMatrix(r.permissions);
  }, [selectedRole, roles]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      await localCrm.createAdminUser(form);
      setForm({ name: '', email: '', password: '', role: 'agent' });
      setMsg('User created');
      await load();
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  const handleUpdateUser = async (id: number, patch: { role?: string; active?: boolean }) => {
    setErr('');
    try {
      await localCrm.updateAdminUser(id, patch);
      await load();
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  const togglePerm = (modKey: string, actKey: string) => {
    if (!canEdit || selectedRole === 'admin') return;
    setMatrix((prev) => ({
      ...prev,
      [modKey]: {
        ...(prev[modKey] || {}),
        [actKey]: !prev[modKey]?.[actKey]
      }
    }));
  };

  const saveMatrix = async () => {
    setErr('');
    setMsg('');
    try {
      await localCrm.updateRolePermissions(selectedRole, matrix);
      setMsg(`Saved permissions for '${selectedRole}'`);
      await load();
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
        <div>
          <h1 style={{ fontSize: '1.25rem', fontWeight: 800, margin: 0 }}>Users, Roles &amp; Permissions</h1>
          <div style={{ fontSize: '0.82rem', color: '#64748B' }}>Configure staff accounts and module/action-level access control</div>
        </div>
        <div style={{ display: 'flex', background: '#E2E8F0', padding: '3px', borderRadius: '8px' }}>
          <button type="button" onClick={() => setTab('users')} style={{ padding: '6px 12px', borderRadius: '6px', border: 'none', background: tab === 'users' ? '#FFFFFF' : 'transparent', fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer' }}>Staff Users</button>
          <button type="button" onClick={() => setTab('roles')} style={{ padding: '6px 12px', borderRadius: '6px', border: 'none', background: tab === 'roles' ? '#FFFFFF' : 'transparent', fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer' }}>Permission Matrix</button>
        </div>
      </div>

      {err && <div style={{ padding: '10px 14px', background: '#FEF2F2', border: '1px solid #FECACA', color: '#B91C1C', borderRadius: '8px', fontSize: '0.84rem' }}>{err}</div>}
      {msg && <div style={{ padding: '10px 14px', background: '#ECFDF5', border: '1px solid #A7F3D0', color: '#047857', borderRadius: '8px', fontSize: '0.84rem' }}>{msg}</div>}

      {tab === 'users' ? (
        <>
          {canCreate && (
            <form onSubmit={handleCreateUser} style={{ ...card, padding: '14px', display: 'grid', gridTemplateColumns: '1.3fr 1.5fr 1fr 1fr auto', gap: '10px', alignItems: 'center' }}>
              <input required placeholder="Full Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} style={inp} />
              <input required type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} style={inp} />
              <input required type="password" minLength={6} placeholder="Password (min 6)" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} style={inp} />
              <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} style={inp}>
                <option value="agent">Sales Agent</option>
                <option value="manager">Manager</option>
                <option value="admin">Administrator</option>
              </select>
              <button type="submit" style={btnPrimary}><UserPlus size={15} /> Add User</button>
            </form>
          )}
          <div style={card}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr><th style={th}>Name</th><th style={th}>Email</th><th style={th}>Role</th><th style={th}>Status</th><th style={th}>Created</th></tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const rb = ROLE_BADGE[u.role] || ROLE_BADGE.agent;
                  const isActive = u.active !== 0;
                  return (
                    <tr key={u.id}>
                      <td style={{ ...td, fontWeight: 700 }}>{u.name}</td>
                      <td style={{ ...td, color: '#64748B' }}>{u.email}</td>
                      <td style={td}>
                        {canEdit && u.id !== currentUser.id ? (
                          <select value={u.role} onChange={(e) => handleUpdateUser(u.id, { role: e.target.value })} style={{ padding: '4px 8px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '0.8rem', fontWeight: 700, background: rb.bg, color: rb.text }}>
                            <option value="admin">admin</option>
                            <option value="manager">manager</option>
                            <option value="agent">agent</option>
                          </select>
                        ) : (
                          <span style={{ padding: '3px 9px', borderRadius: '999px', background: rb.bg, color: rb.text, fontWeight: 700, fontSize: '0.76rem' }}>{u.role}</span>
                        )}
                      </td>
                      <td style={td}>
                        <button
                          type="button"
                          disabled={!canEdit || u.id === currentUser.id}
                          onClick={() => handleUpdateUser(u.id, { active: !isActive })}
                          style={{ padding: '4px 10px', borderRadius: '999px', border: 'none', cursor: canEdit && u.id !== currentUser.id ? 'pointer' : 'default', fontWeight: 700, fontSize: '0.75rem', background: isActive ? '#DCFCE7' : '#FEE2E2', color: isActive ? '#15803D' : '#B91C1C' }}
                        >
                          {isActive ? 'Active' : 'Disabled'}
                        </button>
                      </td>
                      <td style={{ ...td, color: '#64748B' }}>{(u.created_at || '').slice(0, 10)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <div style={{ ...card, padding: '16px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <Shield size={16} color="#0284C7" />
              <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>Role:</span>
              {roles.map((r) => (
                <button
                  key={r.role_key}
                  type="button"
                  onClick={() => setSelectedRole(r.role_key)}
                  style={{ padding: '6px 12px', borderRadius: '8px', border: '1px solid', borderColor: selectedRole === r.role_key ? '#0284C7' : '#CBD5E1', background: selectedRole === r.role_key ? '#EFF6FF' : '#FFFFFF', color: selectedRole === r.role_key ? '#0284C7' : '#475569', fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer' }}
                >
                  {r.role_name}
                </button>
              ))}
            </div>
            {canEdit && selectedRole !== 'admin' && (
              <button type="button" onClick={saveMatrix} style={btnPrimary}>
                <CheckCircle2 size={15} /> Save Permissions
              </button>
            )}
          </div>
          {selectedRole === 'admin' && (
            <div style={{ fontSize: '0.8rem', color: '#475569', background: '#F8FAFC', padding: '8px 12px', borderRadius: '8px' }}>
              Administrator always retains full access across all modules and actions.
            </div>
          )}
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th style={th}>Module</th>
                {actions.map((a) => (
                  <th key={a} style={{ ...th, textAlign: 'center', textTransform: 'capitalize' }}>{a.replace('_', ' ')}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {modules.map((m) => (
                <tr key={m.key}>
                  <td style={{ ...td, fontWeight: 700 }}>{m.label}</td>
                  {actions.map((a) => (
                    <td key={a} style={{ ...td, textAlign: 'center' }}>
                      <input
                        type="checkbox"
                        checked={Boolean(matrix[m.key]?.[a])}
                        disabled={!canEdit || selectedRole === 'admin'}
                        onChange={() => togglePerm(m.key, a)}
                        style={{ width: '16px', height: '16px', cursor: canEdit && selectedRole !== 'admin' ? 'pointer' : 'default' }}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export const AuditLogsView: React.FC = () => {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [moduleFilter, setModuleFilter] = useState('all');
  const [actionFilter, setActionFilter] = useState('all');
  const [q, setQ] = useState('');
  const [expanded, setExpanded] = useState<number | null>(null);

  const load = () => {
    localCrm
      .getAuditLogs({ module_key: moduleFilter, action: actionFilter, q })
      .then((r) => setLogs(r.logs))
      .catch(() => setLogs([]));
  };

  useEffect(() => { load(); }, [moduleFilter, actionFilter, q]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <History size={20} color="#0284C7" />
          <h1 style={{ fontSize: '1.25rem', fontWeight: 800, margin: 0 }}>Audit Logs</h1>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <div style={{ position: 'relative' }}>
            <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
            <input placeholder="Search actor or summary..." value={q} onChange={(e) => setQ(e.target.value)} style={{ ...inp, paddingLeft: '30px', width: '210px' }} />
          </div>
          <select value={moduleFilter} onChange={(e) => setModuleFilter(e.target.value)} style={{ ...inp, width: 'auto' }}>
            <option value="all">All Modules</option>
            <option value="queries">Queries</option>
            <option value="clients">Clients</option>
            <option value="users">Users &amp; Roles</option>
            <option value="payments">Payments</option>
            <option value="bookings">Bookings</option>
            <option value="itineraries">Itineraries</option>
            <option value="settings">Settings</option>
            <option value="auth">Auth</option>
          </select>
          <select value={actionFilter} onChange={(e) => setActionFilter(e.target.value)} style={{ ...inp, width: 'auto' }}>
            <option value="all">All Actions</option>
            <option value="create">Create</option>
            <option value="update">Update</option>
            <option value="assign">Assign</option>
            <option value="status_change">Stage Change</option>
            <option value="delete">Delete</option>
            <option value="permission_change">Permission Change</option>
            <option value="login">Login</option>
          </select>
        </div>
      </div>

      <div style={card}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr><th style={th}>Timestamp</th><th style={th}>Actor</th><th style={th}>Action</th><th style={th}>Module</th><th style={th}>Summary</th><th style={th}>Diff</th></tr>
          </thead>
          <tbody>
            {logs.map((l) => (
              <React.Fragment key={l.id}>
                <tr>
                  <td style={{ ...td, whiteSpace: 'nowrap', color: '#64748B', fontSize: '0.78rem' }}>{l.created_at.replace('T', ' ').slice(0, 19)}</td>
                  <td style={{ ...td, fontWeight: 700 }}>{l.actor_name} <span style={{ fontSize: '0.72rem', color: '#64748B', fontWeight: 500 }}>({l.actor_role})</span></td>
                  <td style={td}><span style={{ padding: '2px 8px', borderRadius: '999px', background: '#EFF6FF', color: '#1D4ED8', fontSize: '0.74rem', fontWeight: 700 }}>{l.action}</span></td>
                  <td style={{ ...td, textTransform: 'capitalize' }}>{l.module_key}{l.record_id ? ` #${l.record_id}` : ''}</td>
                  <td style={td}>{l.summary}</td>
                  <td style={td}>
                    {(l.before_json || l.after_json) ? (
                      <button type="button" onClick={() => setExpanded(expanded === l.id ? null : l.id)} style={{ padding: '3px 8px', borderRadius: '6px', border: '1px solid #CBD5E1', background: '#FFFFFF', fontSize: '0.74rem', cursor: 'pointer' }}>
                        {expanded === l.id ? 'Hide' : 'View'}
                      </button>
                    ) : '—'}
                  </td>
                </tr>
                {expanded === l.id && (
                  <tr>
                    <td colSpan={6} style={{ padding: '10px 14px', background: '#F8FAFC', fontSize: '0.76rem', fontFamily: 'monospace' }}>
                      {l.before_json && <div><strong>Before:</strong> {l.before_json}</div>}
                      {l.after_json && <div><strong>After:</strong> {l.after_json}</div>}
                    </td>
                  </tr>
                )}
              </React.Fragment>
            ))}
            {logs.length === 0 && <tr><td colSpan={6} style={{ padding: '24px', textAlign: 'center', color: '#94A3B8' }}>No audit entries found.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
};
