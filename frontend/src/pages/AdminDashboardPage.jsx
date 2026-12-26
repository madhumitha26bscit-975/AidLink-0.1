import { useCallback, useEffect, useState } from 'react';
import { Bell, Building2, Database, Plus, Shield, Trash2 } from 'lucide-react';
import { apiRequest } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { StatusBadge, UrgencyBadge } from '../components/StatusBadge.jsx';
import RequestDetailDialog from '../components/RequestDetailDialog.jsx';

const CATEGORIES = [
  'Housing & Tenancy',
  'Workplace & Wages',
  'Family & Domestic Safety',
  'Consumer Rights',
  'Cyber & Online Fraud',
  'Arrest, Police & Bail',
  'RTI & Civic Governance',
  'Senior Citizens & Disability',
];

export default function AdminDashboardPage({ notify, onGuidesChanged }) {
  const { user } = useAuth();
  const [tab, setTab] = useState('requests');
  const [overview, setOverview] = useState(null);
  const [cases, setCases] = useState([]);
  const [guides, setGuides] = useState([]);
  const [clinics, setClinics] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [users, setUsers] = useState([]);
  const [fbStatus, setFbStatus] = useState(null);
  const [fbSyncing, setFbSyncing] = useState(false);
  const [selectedCaseId, setSelectedCaseId] = useState(null);

  const [caseStatus, setCaseStatus] = useState('all');
  const [caseQuery, setCaseQuery] = useState('');
  const [userQuery, setUserQuery] = useState('');

  const [newGuide, setNewGuide] = useState({
    title: '',
    category: 'Consumer Rights',
    summary: '',
    key_rights: '',
    action_steps: '',
    laws: '',
    helplines: '15100',
    read_minutes: 4,
  });

  const [newClinic, setNewClinic] = useState({
    name: '',
    org_category: 'legal_aid_center',
    type: 'Legal Aid Center',
    city: '',
    state: '',
    address: '',
    phone: '',
    email: '',
    services: 'Free Legal Advice, Notice Drafting',
    languages: 'English, Hindi',
  });

  const [newAnn, setNewAnn] = useState({
    title: '',
    category: 'Legal Aid Update',
    priority: 'important',
    summary: '',
    action_label: 'Read More',
    action_target: 'rights',
  });

  const loadAll = useCallback(async () => {
    if (user?.role !== 'admin') return;
    try {
      const reqParams = new URLSearchParams();
      if (caseStatus !== 'all') reqParams.set('status', caseStatus);
      if (caseQuery.trim()) reqParams.set('q', caseQuery.trim());

      const userParams = new URLSearchParams();
      if (userQuery.trim()) userParams.set('q', userQuery.trim());

      const [ov, cs, gd, cl, an, us, fb] = await Promise.all([
        apiRequest('/api/admin/overview'),
        apiRequest(`/api/requests?${reqParams.toString()}`),
        apiRequest('/api/guides'),
        apiRequest('/api/directory/clinics'),
        apiRequest('/api/admin/announcements'),
        apiRequest(`/api/admin/users?${userParams.toString()}`),
        apiRequest('/api/firebase/status').catch(() => null),
      ]);
      setOverview(ov);
      setCases(cs.requests || []);
      setGuides(gd.guides || []);
      setClinics(cl.clinics || []);
      setAnnouncements(an.announcements || []);
      setUsers(us.users || []);
      if (fb) setFbStatus(fb);
    } catch (err) {
      notify(err.message, 'error');
    }
  }, [user, caseStatus, caseQuery, userQuery, notify]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  if (user?.role !== 'admin') {
    return (
      <section className="section">
        <div className="container">
          <div className="alert alert-danger">
            <Shield size={18} aria-hidden="true" />
            Administrator access is required to manage users, legal resources, and assistance requests.
          </div>
        </div>
      </section>
    );
  }

  const splitLines = (s) => s.split('\n').map((x) => x.trim()).filter(Boolean);
  const splitComma = (s) => s.split(',').map((x) => x.trim()).filter(Boolean);

  const handleCreateGuide = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/api/admin/guides', {
        method: 'POST',
        body: JSON.stringify({
          title: newGuide.title,
          category: newGuide.category,
          summary: newGuide.summary,
          key_rights: splitLines(newGuide.key_rights),
          action_steps: splitLines(newGuide.action_steps),
          laws: splitLines(newGuide.laws),
          helplines: splitComma(newGuide.helplines),
          read_minutes: Number(newGuide.read_minutes) || 4,
        }),
      });
      notify('Published new rights guide.', 'success');
      setNewGuide({ title: '', category: 'Consumer Rights', summary: '', key_rights: '', action_steps: '', laws: '', helplines: '15100', read_minutes: 4 });
      loadAll();
      onGuidesChanged?.();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleDeleteGuide = async (id, title) => {
    try {
      await apiRequest(`/api/admin/guides/${id}`, { method: 'DELETE' });
      notify(`Deleted guide "${title}"`, 'success');
      loadAll();
      onGuidesChanged?.();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleCreateClinic = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/api/admin/clinics', {
        method: 'POST',
        body: JSON.stringify({
          ...newClinic,
          services: splitComma(newClinic.services),
          languages: splitComma(newClinic.languages),
        }),
      });
      notify('Added organisation to Legal Aid Directory.', 'success');
      setNewClinic({ name: '', org_category: 'legal_aid_center', type: 'Legal Aid Center', city: '', state: '', address: '', phone: '', email: '', services: 'Free Legal Advice, Notice Drafting', languages: 'English, Hindi' });
      loadAll();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleDeleteClinic = async (id, name) => {
    try {
      await apiRequest(`/api/admin/clinics/${id}`, { method: 'DELETE' });
      notify(`Removed "${name}"`, 'success');
      loadAll();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleCreateAnn = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/api/admin/announcements', {
        method: 'POST',
        body: JSON.stringify(newAnn),
      });
      notify('Published announcement to user dashboards.', 'success');
      setNewAnn({ title: '', category: 'Legal Aid Update', priority: 'important', summary: '', action_label: 'Read More', action_target: 'rights' });
      loadAll();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleDeleteAnn = async (id) => {
    try {
      await apiRequest(`/api/admin/announcements/${id}`, { method: 'DELETE' });
      notify('Deleted announcement.', 'success');
      loadAll();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleRoleChange = async (userId, nextRole) => {
    try {
      await apiRequest(`/api/admin/users/${userId}`, {
        method: 'PATCH',
        body: JSON.stringify({ role: nextRole }),
      });
      notify(`Updated user role to ${nextRole}.`, 'success');
      loadAll();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleDeleteUser = async (userId, email) => {
    try {
      await apiRequest(`/api/admin/users/${userId}`, { method: 'DELETE' });
      notify(`Deleted account ${email}`, 'success');
      loadAll();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleDeleteRequest = async (id, ref) => {
    try {
      await apiRequest(`/api/requests/${id}`, { method: 'DELETE' });
      notify(`Deleted request ${ref}`, 'success');
      loadAll();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleFirebaseSync = async () => {
    setFbSyncing(true);
    try {
      const res = await apiRequest('/api/firebase/sync', { method: 'POST' });
      notify(res.message || 'Synced to Cloud Firestore.', 'success');
      loadAll();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setFbSyncing(false);
    }
  };

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <span className="badge badge-brass" style={{ marginBottom: 8 }}>
            <Shield size={12} aria-hidden="true" /> Backend Management Console
          </span>
          <h1 className="page-hero__title">Admin Management Dashboard</h1>
          <p className="page-hero__sub">
            Manage registered users, legal resources (guides, organisations, updates), and assistance requests directly in SQLite.
          </p>
        </div>
      </section>

      <section className="section">
        <div className="container">
          {overview && (
            <div className="stats-strip" style={{ marginTop: 0, marginBottom: 24 }}>
              <div className="stat-card">
                <div className="stat-card__value">{overview.totals.open_requests}</div>
                <div className="stat-card__label">Open Requests</div>
              </div>
              <div className="stat-card">
                <div className="stat-card__value" style={{ color: 'var(--danger)' }}>{overview.totals.urgent_requests}</div>
                <div className="stat-card__label">Urgent Open</div>
              </div>
              <div className="stat-card">
                <div className="stat-card__value">{overview.totals.users}</div>
                <div className="stat-card__label">Users</div>
              </div>
              <div className="stat-card">
                <div className="stat-card__value">{overview.totals.guides}</div>
                <div className="stat-card__label">Rights Guides</div>
              </div>
              <div className="stat-card">
                <div className="stat-card__value">{overview.totals.clinics}</div>
                <div className="stat-card__label">Organisations</div>
              </div>
              <div className="stat-card">
                <div className="stat-card__value">{overview.totals.announcements}</div>
                <div className="stat-card__label">Announcements</div>
              </div>
            </div>
          )}

          {fbStatus && (
            <div className={`alert ${fbStatus.configured ? 'alert-success' : 'alert-info'}`} style={{ marginBottom: 20, justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                <Database size={18} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
                <div>
                  <strong style={{ display: 'block' }}>
                    Firebase Cloud Firestore: {fbStatus.configured ? `Connected (${fbStatus.project_id} · ${fbStatus.mode})` : 'Credentials Needed'}
                  </strong>
                  <span style={{ fontSize: '0.84rem' }}>{fbStatus.message}</span>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={!fbStatus.configured || fbSyncing}
                onClick={handleFirebaseSync}
              >
                {fbSyncing ? 'Syncing...' : 'Sync to Firestore'}
              </button>
            </div>
          )}

          <div className="tabs" role="tablist" aria-label="Admin management sections">
            {[
              { id: 'requests', label: `Assistance Requests (${cases.length})` },
              { id: 'users', label: `Users (${users.length})` },
              { id: 'guides', label: `Rights Guides (${guides.length})` },
              { id: 'clinics', label: `Organisations (${clinics.length})` },
              { id: 'announcements', label: `Updates (${announcements.length})` },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                className={`tab-btn${tab === t.id ? ' is-active' : ''}`}
                onClick={() => setTab(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* 1. ASSISTANCE REQUESTS */}
          {tab === 'requests' && (
            <>
              <div className="filter-bar">
                <div className="filter-field" style={{ flex: '2 1 240px' }}>
                  <label htmlFor="adm-req-q" className="field-label">Search requests</label>
                  <input id="adm-req-q" type="search" placeholder="Ref code, name, title, city..." value={caseQuery} onChange={(e) => setCaseQuery(e.target.value)} />
                </div>
                <div className="filter-field" style={{ maxWidth: 220 }}>
                  <label htmlFor="adm-req-st" className="field-label">Status</label>
                  <select id="adm-req-st" value={caseStatus} onChange={(e) => setCaseStatus(e.target.value)}>
                    <option value="all">All statuses</option>
                    <option value="submitted">Submitted</option>
                    <option value="under_review">Under Review</option>
                    <option value="assigned">Assigned</option>
                    <option value="in_progress">In Progress</option>
                    <option value="resolved">Resolved</option>
                    <option value="closed">Closed</option>
                  </select>
                </div>
              </div>

              <div className="table-wrap">
                <table>
                  <caption>All Legal Aid Requests</caption>
                  <thead>
                    <tr>
                      <th scope="col">Ref</th>
                      <th scope="col">Applicant &amp; Issue</th>
                      <th scope="col">Category</th>
                      <th scope="col">Urgency</th>
                      <th scope="col">Status</th>
                      <th scope="col">Counsel</th>
                      <th scope="col">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cases.map((c) => (
                      <tr key={c.id}>
                        <td style={{ whiteSpace: 'nowrap', fontWeight: 700 }}>{c.ref_code}</td>
                        <td>
                          <strong>{c.title}</strong>
                          <div className="field-hint">{c.applicant_name} ({c.applicant_email}) · {c.city}</div>
                        </td>
                        <td>{c.category}</td>
                        <td><UrgencyBadge urgency={c.urgency} /></td>
                        <td><StatusBadge status={c.status} /></td>
                        <td>{c.assigned_lawyer ? c.assigned_lawyer.name : <span className="field-hint">Unassigned</span>}</td>
                        <td>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button type="button" className="btn btn-primary btn-sm" onClick={() => setSelectedCaseId(c.id)}>
                              Manage
                            </button>
                            <button type="button" className="icon-btn" aria-label={`Delete ${c.ref_code}`} onClick={() => handleDeleteRequest(c.id, c.ref_code)}>
                              <Trash2 size={14} color="var(--danger)" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {/* 2. USERS MANAGEMENT */}
          {tab === 'users' && (
            <>
              <div className="filter-bar">
                <div className="filter-field" style={{ maxWidth: 340 }}>
                  <label htmlFor="adm-usr-q" className="field-label">Search users</label>
                  <input id="adm-usr-q" type="search" placeholder="Name, email, phone, or city..." value={userQuery} onChange={(e) => setUserQuery(e.target.value)} />
                </div>
              </div>
              <div className="table-wrap">
                <table>
                  <caption>Registered Accounts</caption>
                  <thead>
                    <tr>
                      <th scope="col">Name &amp; Email</th>
                      <th scope="col">Phone</th>
                      <th scope="col">Location</th>
                      <th scope="col">Role</th>
                      <th scope="col">Delete</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td>
                          <strong>{u.name}</strong>
                          <div className="field-hint">{u.email}</div>
                        </td>
                        <td>{u.phone || '—'}</td>
                        <td>{[u.city, u.state].filter(Boolean).join(', ') || '—'}</td>
                        <td>
                          <label htmlFor={`role-${u.id}`} className="visually-hidden">Role for {u.name}</label>
                          <select
                            id={`role-${u.id}`}
                            value={u.role}
                            disabled={u.id === user.id}
                            onChange={(e) => handleRoleChange(u.id, e.target.value)}
                            style={{ padding: '5px 8px', borderRadius: 6, border: '1px solid var(--line-strong)', background: '#fff' }}
                          >
                            <option value="citizen">citizen</option>
                            <option value="lawyer">lawyer</option>
                            <option value="admin">admin</option>
                          </select>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="icon-btn"
                            disabled={u.id === user.id}
                            aria-label={`Delete ${u.email}`}
                            onClick={() => handleDeleteUser(u.id, u.email)}
                          >
                            <Trash2 size={14} color={u.id === user.id ? 'var(--ink-muted)' : 'var(--danger)'} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {/* 3. RIGHTS GUIDES */}
          {tab === 'guides' && (
            <div className="grid grid-2" style={{ alignItems: 'start' }}>
              <form className="card form-stack" onSubmit={handleCreateGuide}>
                <h2 className="card__title" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <Plus size={18} aria-hidden="true" /> Publish Rights Guide
                </h2>
                <div className="field">
                  <label htmlFor="ag-title">Title</label>
                  <input id="ag-title" required minLength={5} value={newGuide.title} onChange={(e) => setNewGuide({ ...newGuide, title: e.target.value })} />
                </div>
                <div className="form-grid-2">
                  <div className="field">
                    <label htmlFor="ag-cat">Category</label>
                    <select id="ag-cat" value={newGuide.category} onChange={(e) => setNewGuide({ ...newGuide, category: e.target.value })}>
                      {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor="ag-min">Read time (min)</label>
                    <input id="ag-min" type="number" min="1" max="30" value={newGuide.read_minutes} onChange={(e) => setNewGuide({ ...newGuide, read_minutes: e.target.value })} />
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="ag-sum">Summary</label>
                  <textarea id="ag-sum" required minLength={15} rows={2} value={newGuide.summary} onChange={(e) => setNewGuide({ ...newGuide, summary: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor="ag-rights">Key rights (one per line)</label>
                  <textarea id="ag-rights" rows={2} value={newGuide.key_rights} onChange={(e) => setNewGuide({ ...newGuide, key_rights: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor="ag-steps">Action steps (one per line)</label>
                  <textarea id="ag-steps" rows={2} value={newGuide.action_steps} onChange={(e) => setNewGuide({ ...newGuide, action_steps: e.target.value })} />
                </div>
                <div className="form-grid-2">
                  <div className="field">
                    <label htmlFor="ag-laws">Laws cited (one per line)</label>
                    <textarea id="ag-laws" rows={2} value={newGuide.laws} onChange={(e) => setNewGuide({ ...newGuide, laws: e.target.value })} />
                  </div>
                  <div className="field">
                    <label htmlFor="ag-hl">Helplines (comma-separated)</label>
                    <input id="ag-hl" value={newGuide.helplines} onChange={(e) => setNewGuide({ ...newGuide, helplines: e.target.value })} />
                  </div>
                </div>
                <button type="submit" className="btn btn-primary">Publish Guide</button>
              </form>

              <div className="card">
                <h2 className="card__title">Published Guides ({guides.length})</h2>
                <div style={{ display: 'grid', gap: 8 }}>
                  {guides.map((g) => (
                    <div key={g.id} className="dash-case-row" style={{ padding: '10px 12px' }}>
                      <div>
                        <strong style={{ fontSize: '0.92rem', color: 'var(--blue-950)' }}>{g.title}</strong>
                        <div className="field-hint">{g.category} · {g.read_minutes} min</div>
                      </div>
                      <button type="button" className="icon-btn" aria-label={`Delete ${g.title}`} onClick={() => handleDeleteGuide(g.id, g.title)}>
                        <Trash2 size={14} color="var(--danger)" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 4. ORGANISATIONS / CLINICS */}
          {tab === 'clinics' && (
            <div className="grid grid-2" style={{ alignItems: 'start' }}>
              <form className="card form-stack" onSubmit={handleCreateClinic}>
                <h2 className="card__title" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <Building2 size={18} aria-hidden="true" /> Add Organisation
                </h2>
                <div className="field">
                  <label htmlFor="oc-name">Organisation name</label>
                  <input id="oc-name" required value={newClinic.name} onChange={(e) => setNewClinic({ ...newClinic, name: e.target.value })} />
                </div>
                <div className="form-grid-2">
                  <div className="field">
                    <label htmlFor="oc-cat">Directory group</label>
                    <select id="oc-cat" value={newClinic.org_category} onChange={(e) => setNewClinic({ ...newClinic, org_category: e.target.value })}>
                      <option value="legal_aid_center">Legal Aid Center</option>
                      <option value="ngo">NGO &amp; Trust</option>
                      <option value="legal_service_org">Legal Service Org</option>
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor="oc-type">Type label</label>
                    <input id="oc-type" value={newClinic.type} onChange={(e) => setNewClinic({ ...newClinic, type: e.target.value })} />
                  </div>
                </div>
                <div className="form-grid-2">
                  <div className="field">
                    <label htmlFor="oc-city">City</label>
                    <input id="oc-city" required value={newClinic.city} onChange={(e) => setNewClinic({ ...newClinic, city: e.target.value })} />
                  </div>
                  <div className="field">
                    <label htmlFor="oc-state">State</label>
                    <input id="oc-state" required value={newClinic.state} onChange={(e) => setNewClinic({ ...newClinic, state: e.target.value })} />
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="oc-addr">Full address</label>
                  <input id="oc-addr" required value={newClinic.address} onChange={(e) => setNewClinic({ ...newClinic, address: e.target.value })} />
                </div>
                <div className="form-grid-2">
                  <div className="field">
                    <label htmlFor="oc-phone">Contact number</label>
                    <input id="oc-phone" required value={newClinic.phone} onChange={(e) => setNewClinic({ ...newClinic, phone: e.target.value })} />
                  </div>
                  <div className="field">
                    <label htmlFor="oc-email">Email</label>
                    <input id="oc-email" type="email" value={newClinic.email} onChange={(e) => setNewClinic({ ...newClinic, email: e.target.value })} />
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="oc-svc">Services (comma-separated)</label>
                  <input id="oc-svc" value={newClinic.services} onChange={(e) => setNewClinic({ ...newClinic, services: e.target.value })} />
                </div>
                <button type="submit" className="btn btn-primary">Add Organisation</button>
              </form>

              <div className="card">
                <h2 className="card__title">Directory Listings ({clinics.length})</h2>
                <div style={{ display: 'grid', gap: 8 }}>
                  {clinics.map((c) => (
                    <div key={c.id} className="dash-case-row" style={{ padding: '10px 12px' }}>
                      <div>
                        <strong style={{ fontSize: '0.9rem', color: 'var(--blue-950)' }}>{c.name}</strong>
                        <div className="field-hint">{c.city}, {c.state} · {c.phone}</div>
                      </div>
                      <button type="button" className="icon-btn" aria-label={`Delete ${c.name}`} onClick={() => handleDeleteClinic(c.id, c.name)}>
                        <Trash2 size={14} color="var(--danger)" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 5. ANNOUNCEMENTS / IMPORTANT UPDATES */}
          {tab === 'announcements' && (
            <div className="grid grid-2" style={{ alignItems: 'start' }}>
              <form className="card form-stack" onSubmit={handleCreateAnn}>
                <h2 className="card__title" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <Bell size={18} aria-hidden="true" /> Publish Important Update
                </h2>
                <div className="field">
                  <label htmlFor="an-title">Headline</label>
                  <input id="an-title" required minLength={4} value={newAnn.title} onChange={(e) => setNewAnn({ ...newAnn, title: e.target.value })} />
                </div>
                <div className="form-grid-2">
                  <div className="field">
                    <label htmlFor="an-cat">Category</label>
                    <input id="an-cat" value={newAnn.category} onChange={(e) => setNewAnn({ ...newAnn, category: e.target.value })} />
                  </div>
                  <div className="field">
                    <label htmlFor="an-prio">Priority</label>
                    <select id="an-prio" value={newAnn.priority} onChange={(e) => setNewAnn({ ...newAnn, priority: e.target.value })}>
                      <option value="info">Info</option>
                      <option value="important">Important</option>
                      <option value="urgent">Urgent</option>
                    </select>
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="an-sum">Details</label>
                  <textarea id="an-sum" required minLength={10} rows={3} value={newAnn.summary} onChange={(e) => setNewAnn({ ...newAnn, summary: e.target.value })} />
                </div>
                <button type="submit" className="btn btn-primary">Publish Update</button>
              </form>

              <div className="card">
                <h2 className="card__title">Active Updates ({announcements.length})</h2>
                <div style={{ display: 'grid', gap: 8 }}>
                  {announcements.map((a) => (
                    <div key={a.id} className="dash-case-row" style={{ padding: '10px 12px' }}>
                      <div>
                        <span className={`badge ${a.priority === 'urgent' ? 'badge-danger' : a.priority === 'important' ? 'badge-warning' : 'badge-info'}`} style={{ marginBottom: 4 }}>
                          {a.priority}
                        </span>
                        <strong style={{ display: 'block', fontSize: '0.9rem', color: 'var(--blue-950)' }}>{a.title}</strong>
                      </div>
                      <button type="button" className="icon-btn" aria-label={`Delete ${a.title}`} onClick={() => handleDeleteAnn(a.id)}>
                        <Trash2 size={14} color="var(--danger)" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      <RequestDetailDialog
        requestId={selectedCaseId}
        lawyers={overview?.lawyers || []}
        onClose={() => setSelectedCaseId(null)}
        onUpdated={loadAll}
        notify={notify}
      />
    </>
  );
}
