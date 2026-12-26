import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Award,
  Bell,
  Building2,
  CalendarDays,
  Database,
  Pencil,
  Plus,
  Shield,
  Trash2,
  X,
} from 'lucide-react';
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

const EMPTY_GUIDE = {
  title: '',
  category: 'Consumer Rights',
  summary: '',
  key_rights: '',
  action_steps: '',
  laws: '',
  helplines: '15100',
  read_minutes: 4,
};

const EMPTY_CLINIC = {
  name: '',
  org_category: 'legal_aid_center',
  type: 'Legal Aid Center',
  city: '',
  state: '',
  address: '',
  phone: '',
  email: '',
  website: '',
  hours: 'Mon–Fri, 10:00 AM – 5:00 PM',
  services: 'Free Legal Advice, Notice Drafting',
  languages: 'English, Hindi',
};

const EMPTY_ANN = {
  title: '',
  category: 'Legal Aid Update',
  priority: 'important',
  summary: '',
  action_label: 'Read More',
  action_target: 'rights',
};

const EMPTY_WORKSHOP = {
  title: '',
  category: 'Housing & Tenancy',
  mode: 'Online',
  venue: '',
  city: 'Online',
  event_date: '2027-02-20',
  event_time: '6:00 PM IST',
  host: '',
  capacity: 100,
  description: '',
};

const EMPTY_LAWYER = {
  name: '',
  bar_id: '',
  specialty: 'Housing & Tenancy',
  city: '',
  state: '',
  experience_years: 5,
  languages: 'English, Hindi',
  bio: '',
  pro_bono_available: true,
};

export default function AdminDashboardPage({ notify, onGuidesChanged }) {
  const { user } = useAuth();
  const [tab, setTab] = useState('overview');
  const [overview, setOverview] = useState(null);
  const [activities, setActivities] = useState([]);
  const [activityType, setActivityType] = useState('all');
  const [cases, setCases] = useState([]);
  const [guides, setGuides] = useState([]);
  const [clinics, setClinics] = useState([]);
  const [lawyers, setLawyers] = useState([]);
  const [workshops, setWorkshops] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [users, setUsers] = useState([]);
  const [fbStatus, setFbStatus] = useState(null);
  const [fbSyncing, setFbSyncing] = useState(false);
  const [selectedCaseId, setSelectedCaseId] = useState(null);

  const [caseStatus, setCaseStatus] = useState('all');
  const [caseQuery, setCaseQuery] = useState('');
  const [userQuery, setUserQuery] = useState('');

  // Resource forms + active editing IDs
  const [guideForm, setGuideForm] = useState(EMPTY_GUIDE);
  const [editingGuideId, setEditingGuideId] = useState(null);

  const [clinicForm, setClinicForm] = useState(EMPTY_CLINIC);
  const [editingClinicId, setEditingClinicId] = useState(null);

  const [annForm, setAnnForm] = useState(EMPTY_ANN);
  const [editingAnnId, setEditingAnnId] = useState(null);

  const [workshopForm, setWorkshopForm] = useState(EMPTY_WORKSHOP);
  const [editingWorkshopId, setEditingWorkshopId] = useState(null);

  const [lawyerForm, setLawyerForm] = useState(EMPTY_LAWYER);
  const [editingLawyerId, setEditingLawyerId] = useState(null);

  const loadAll = useCallback(async () => {
    if (user?.role !== 'admin') return;
    try {
      const reqParams = new URLSearchParams();
      if (caseStatus !== 'all') reqParams.set('status', caseStatus);
      if (caseQuery.trim()) reqParams.set('q', caseQuery.trim());

      const userParams = new URLSearchParams();
      if (userQuery.trim()) userParams.set('q', userQuery.trim());

      const [ov, act, cs, gd, cl, lw, ws, an, us, fb] = await Promise.all([
        apiRequest('/api/admin/overview'),
        apiRequest(`/api/admin/activities?type=${encodeURIComponent(activityType)}`),
        apiRequest(`/api/requests?${reqParams.toString()}`),
        apiRequest('/api/guides'),
        apiRequest('/api/directory/clinics'),
        apiRequest('/api/directory/lawyers'),
        apiRequest('/api/workshops'),
        apiRequest('/api/admin/announcements'),
        apiRequest(`/api/admin/users?${userParams.toString()}`),
        apiRequest('/api/firebase/status').catch(() => null),
      ]);
      setOverview(ov);
      setActivities(act.activities || []);
      setCases(cs.requests || []);
      setGuides(gd.guides || []);
      setClinics(cl.clinics || []);
      setLawyers(lw.lawyers || []);
      setWorkshops(ws.workshops || []);
      setAnnouncements(an.announcements || []);
      setUsers(us.users || []);
      if (fb) setFbStatus(fb);
    } catch (err) {
      notify(err.message, 'error');
    }
  }, [user, caseStatus, caseQuery, userQuery, activityType, notify]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  if (user?.role !== 'admin') {
    return (
      <section className="section">
        <div className="container">
          <div className="alert alert-danger">
            <Shield size={18} aria-hidden="true" />
            Administrator access is required to manage users, legal resources, and application activities.
          </div>
        </div>
      </section>
    );
  }

  const splitLines = (s) => String(s || '').split('\n').map((x) => x.trim()).filter(Boolean);
  const splitComma = (s) => String(s || '').split(',').map((x) => x.trim()).filter(Boolean);

  // ==================== GUIDES ====================
  const startEditGuide = (g) => {
    setEditingGuideId(g.id);
    setGuideForm({
      title: g.title || '',
      category: g.category || 'Consumer Rights',
      summary: g.summary || '',
      key_rights: (g.key_rights || []).join('\n'),
      action_steps: (g.action_steps || []).join('\n'),
      laws: (g.laws || []).join('\n'),
      helplines: (g.helplines || []).join(', '),
      read_minutes: g.read_minutes || 4,
    });
  };

  const handleSaveGuide = async (e) => {
    e.preventDefault();
    const payload = {
      title: guideForm.title,
      category: guideForm.category,
      summary: guideForm.summary,
      key_rights: splitLines(guideForm.key_rights),
      action_steps: splitLines(guideForm.action_steps),
      laws: splitLines(guideForm.laws),
      helplines: splitComma(guideForm.helplines),
      read_minutes: Number(guideForm.read_minutes) || 4,
    };
    try {
      if (editingGuideId) {
        await apiRequest(`/api/admin/guides/${editingGuideId}`, { method: 'PATCH', body: JSON.stringify(payload) });
        notify('Updated rights guide.', 'success');
      } else {
        await apiRequest('/api/admin/guides', { method: 'POST', body: JSON.stringify(payload) });
        notify('Published new rights guide.', 'success');
      }
      setEditingGuideId(null);
      setGuideForm(EMPTY_GUIDE);
      loadAll();
      onGuidesChanged?.();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleDeleteGuide = async (id, title) => {
    try {
      await apiRequest(`/api/admin/guides/${id}`, { method: 'DELETE' });
      if (editingGuideId === id) {
        setEditingGuideId(null);
        setGuideForm(EMPTY_GUIDE);
      }
      notify(`Deleted guide "${title}"`, 'success');
      loadAll();
      onGuidesChanged?.();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  // ==================== ORGANISATIONS / CLINICS ====================
  const startEditClinic = (c) => {
    setEditingClinicId(c.id);
    setClinicForm({
      name: c.name || '',
      org_category: c.org_category || 'legal_aid_center',
      type: c.type || 'Legal Aid Center',
      city: c.city || '',
      state: c.state || '',
      address: c.address || '',
      phone: c.phone || '',
      email: c.email || '',
      website: c.website || '',
      hours: c.hours || '',
      services: (c.services || []).join(', '),
      languages: (c.languages || []).join(', '),
    });
  };

  const handleSaveClinic = async (e) => {
    e.preventDefault();
    const payload = {
      ...clinicForm,
      services: splitComma(clinicForm.services),
      languages: splitComma(clinicForm.languages),
    };
    try {
      if (editingClinicId) {
        await apiRequest(`/api/admin/clinics/${editingClinicId}`, { method: 'PATCH', body: JSON.stringify(payload) });
        notify('Updated organisation details.', 'success');
      } else {
        await apiRequest('/api/admin/clinics', { method: 'POST', body: JSON.stringify(payload) });
        notify('Added organisation to Legal Aid Directory.', 'success');
      }
      setEditingClinicId(null);
      setClinicForm(EMPTY_CLINIC);
      loadAll();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleDeleteClinic = async (id, name) => {
    try {
      await apiRequest(`/api/admin/clinics/${id}`, { method: 'DELETE' });
      if (editingClinicId === id) {
        setEditingClinicId(null);
        setClinicForm(EMPTY_CLINIC);
      }
      notify(`Removed "${name}"`, 'success');
      loadAll();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  // ==================== ANNOUNCEMENTS ====================
  const startEditAnn = (a) => {
    setEditingAnnId(a.id);
    setAnnForm({
      title: a.title || '',
      category: a.category || 'Legal Aid Update',
      priority: a.priority || 'important',
      summary: a.summary || '',
      action_label: a.action_label || 'Read More',
      action_target: a.action_target || 'rights',
    });
  };

  const handleSaveAnn = async (e) => {
    e.preventDefault();
    try {
      if (editingAnnId) {
        await apiRequest(`/api/admin/announcements/${editingAnnId}`, { method: 'PATCH', body: JSON.stringify(annForm) });
        notify('Updated announcement.', 'success');
      } else {
        await apiRequest('/api/admin/announcements', { method: 'POST', body: JSON.stringify(annForm) });
        notify('Published announcement to user dashboards.', 'success');
      }
      setEditingAnnId(null);
      setAnnForm(EMPTY_ANN);
      loadAll();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleDeleteAnn = async (id) => {
    try {
      await apiRequest(`/api/admin/announcements/${id}`, { method: 'DELETE' });
      if (editingAnnId === id) {
        setEditingAnnId(null);
        setAnnForm(EMPTY_ANN);
      }
      notify('Deleted announcement.', 'success');
      loadAll();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  // ==================== WORKSHOPS ====================
  const startEditWorkshop = (w) => {
    setEditingWorkshopId(w.id);
    setWorkshopForm({
      title: w.title || '',
      category: w.category || 'Housing & Tenancy',
      mode: w.mode || 'Online',
      venue: w.venue || '',
      city: w.city || 'Online',
      event_date: w.event_date || '2027-02-20',
      event_time: w.event_time || '6:00 PM IST',
      host: w.host || '',
      capacity: w.capacity || 80,
      description: w.description || '',
    });
  };

  const handleSaveWorkshop = async (e) => {
    e.preventDefault();
    const payload = { ...workshopForm, capacity: Number(workshopForm.capacity) || 80 };
    try {
      if (editingWorkshopId) {
        await apiRequest(`/api/admin/workshops/${editingWorkshopId}`, { method: 'PATCH', body: JSON.stringify(payload) });
        notify('Updated workshop.', 'success');
      } else {
        await apiRequest('/api/admin/workshops', { method: 'POST', body: JSON.stringify(payload) });
        notify('Created new workshop / camp.', 'success');
      }
      setEditingWorkshopId(null);
      setWorkshopForm(EMPTY_WORKSHOP);
      loadAll();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleDeleteWorkshop = async (id, title) => {
    try {
      await apiRequest(`/api/admin/workshops/${id}`, { method: 'DELETE' });
      if (editingWorkshopId === id) {
        setEditingWorkshopId(null);
        setWorkshopForm(EMPTY_WORKSHOP);
      }
      notify(`Deleted workshop "${title}"`, 'success');
      loadAll();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  // ==================== LAWYERS ====================
  const startEditLawyer = (l) => {
    setEditingLawyerId(l.id);
    setLawyerForm({
      name: l.name || '',
      bar_id: l.bar_id || '',
      specialty: l.specialty || 'Housing & Tenancy',
      city: l.city || '',
      state: l.state || '',
      experience_years: l.experience_years || 5,
      languages: (l.languages || []).join(', '),
      bio: l.bio || '',
      pro_bono_available: Boolean(l.pro_bono_available),
    });
  };

  const handleSaveLawyer = async (e) => {
    e.preventDefault();
    const payload = {
      ...lawyerForm,
      experience_years: Number(lawyerForm.experience_years) || 1,
      languages: splitComma(lawyerForm.languages),
    };
    try {
      if (editingLawyerId) {
        await apiRequest(`/api/admin/lawyers/${editingLawyerId}`, { method: 'PATCH', body: JSON.stringify(payload) });
        notify('Updated pro-bono advocate profile.', 'success');
      } else {
        await apiRequest('/api/admin/lawyers', { method: 'POST', body: JSON.stringify(payload) });
        notify('Added pro-bono advocate to directory.', 'success');
      }
      setEditingLawyerId(null);
      setLawyerForm(EMPTY_LAWYER);
      loadAll();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleDeleteLawyer = async (id, name) => {
    try {
      await apiRequest(`/api/admin/lawyers/${id}`, { method: 'DELETE' });
      if (editingLawyerId === id) {
        setEditingLawyerId(null);
        setLawyerForm(EMPTY_LAWYER);
      }
      notify(`Removed advocate "${name}"`, 'success');
      loadAll();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  // ==================== USERS & REQUESTS ====================
  const handleRoleChange = async (userId, nextRole) => {
    try {
      await apiRequest(`/api/admin/users/${userId}`, { method: 'PATCH', body: JSON.stringify({ role: nextRole }) });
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
            Add, edit, update, and delete legal aid resources (guides, organisations, advocates, workshops, updates), manage users, and audit platform activities.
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
                <div className="stat-card__value">{overview.totals.workshops}</div>
                <div className="stat-card__label">Workshops</div>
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
              <button type="button" className="btn btn-primary btn-sm" disabled={!fbStatus.configured || fbSyncing} onClick={handleFirebaseSync}>
                {fbSyncing ? 'Syncing...' : 'Sync to Firestore'}
              </button>
            </div>
          )}

          <div className="tabs" role="tablist" aria-label="Admin management sections">
            {[
              { id: 'overview', label: 'Overview' },
              { id: 'activities', label: `Activities (${activities.length})` },
              { id: 'requests', label: `Requests (${cases.length})` },
              { id: 'users', label: `Users (${users.length})` },
              { id: 'guides', label: `Guides (${guides.length})` },
              { id: 'clinics', label: `Organisations (${clinics.length})` },
              { id: 'lawyers', label: `Advocates (${lawyers.length})` },
              { id: 'workshops', label: `Workshops (${workshops.length})` },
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

          {/* 0. OVERVIEW */}
          {tab === 'overview' && overview && (
            <div className="grid grid-2" style={{ alignItems: 'start' }}>
              <div className="card">
                <h2 className="card__title">Requests by Status</h2>
                <div className="metric-bars">
                  {overview.byStatus.map((row) => {
                    const max = Math.max(1, ...overview.byStatus.map((r) => r.count));
                    const pct = Math.round((row.count / max) * 100);
                    return (
                      <div key={row.status} className="metric-bar-row">
                        <div className="metric-bar-row__meta">
                          <span style={{ textTransform: 'capitalize', fontWeight: 600 }}>{row.status.replace('_', ' ')}</span>
                          <strong>{row.count}</strong>
                        </div>
                        <div className="metric-bar-track">
                          <div className="metric-bar-fill" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="card">
                <h2 className="card__title">Requests by Legal Category</h2>
                <div className="metric-bars">
                  {overview.byCategory.map((row) => {
                    const max = Math.max(1, ...overview.byCategory.map((r) => r.count));
                    const pct = Math.round((row.count / max) * 100);
                    return (
                      <div key={row.category} className="metric-bar-row">
                        <div className="metric-bar-row__meta">
                          <span style={{ fontWeight: 600 }}>{row.category}</span>
                          <strong>{row.count}</strong>
                        </div>
                        <div className="metric-bar-track">
                          <div className="metric-bar-fill metric-bar-fill--sky" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="card" style={{ gridColumn: '1 / -1' }}>
                <div className="dash-panel-head">
                  <h2 className="card__title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Activity size={18} color="var(--blue-600)" aria-hidden="true" />
                    Latest Application Activities
                  </h2>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setTab('activities')}>
                    View Full Activity Log
                  </button>
                </div>
                <div className="dash-feed">
                  {activities.slice(0, 6).map((a) => (
                    <div key={a.id} className="dash-update-item">
                      <div className="dash-update-item__top">
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <span className="badge badge-info">{a.type}</span>
                          <span className="badge badge-navy">{a.badge}</span>
                        </div>
                        <span className="field-hint">{a.actor} · {a.timestamp}</span>
                      </div>
                      <strong className="dash-update-item__title">{a.title}</strong>
                      <span className="field-hint">{a.meta}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 0B. ACTIVITIES */}
          {tab === 'activities' && (
            <>
              <div className="filter-bar">
                <div className="filter-field" style={{ maxWidth: 280 }}>
                  <label htmlFor="adm-act-type" className="field-label">Activity type</label>
                  <select id="adm-act-type" value={activityType} onChange={(e) => setActivityType(e.target.value)}>
                    <option value="all">All platform activities</option>
                    <option value="admin">Admin audit actions</option>
                    <option value="request">Legal aid requests</option>
                    <option value="user">User registrations</option>
                    <option value="message">Case messages</option>
                    <option value="eligibility">Eligibility checks</option>
                    <option value="workshop">Workshop RSVPs</option>
                  </select>
                </div>
                <span className="field-hint" style={{ alignSelf: 'center' }}>
                  Showing <strong>{activities.length}</strong> recent event(s)
                </span>
              </div>
              <div className="table-wrap">
                <table>
                  <caption>Application Activity &amp; Audit Timeline</caption>
                  <thead>
                    <tr>
                      <th scope="col">Type</th>
                      <th scope="col">Action / Status</th>
                      <th scope="col">Actor</th>
                      <th scope="col">Summary</th>
                      <th scope="col">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activities.map((a) => (
                      <tr key={a.id}>
                        <td><span className="badge badge-info">{a.type}</span></td>
                        <td><span className="badge badge-navy">{a.badge}</span></td>
                        <td><strong>{a.actor}</strong></td>
                        <td>
                          <strong style={{ display: 'block', color: 'var(--blue-950)' }}>{a.title}</strong>
                          <span className="field-hint">{a.meta}</span>
                        </td>
                        <td style={{ whiteSpace: 'nowrap', fontSize: '0.82rem', color: 'var(--ink-muted)' }}>{a.timestamp}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {/* 1. REQUESTS */}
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
                            <button type="button" className="btn btn-primary btn-sm" onClick={() => setSelectedCaseId(c.id)}>Manage</button>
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

          {/* 2. USERS */}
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
                          <button type="button" className="icon-btn" disabled={u.id === user.id} aria-label={`Delete ${u.email}`} onClick={() => handleDeleteUser(u.id, u.email)}>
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

          {/* 3. RIGHTS GUIDES (ADD / EDIT / DELETE) */}
          {tab === 'guides' && (
            <div className="grid grid-2" style={{ alignItems: 'start' }}>
              <form className="card form-stack" onSubmit={handleSaveGuide}>
                <div className="dash-panel-head" style={{ marginBottom: 0 }}>
                  <h2 className="card__title" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    {editingGuideId ? <Pencil size={17} aria-hidden="true" /> : <Plus size={18} aria-hidden="true" />}
                    {editingGuideId ? `Edit Guide #${editingGuideId}` : 'Add Rights Guide'}
                  </h2>
                  {editingGuideId && (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setEditingGuideId(null); setGuideForm(EMPTY_GUIDE); }}>
                      <X size={14} aria-hidden="true" /> Cancel
                    </button>
                  )}
                </div>
                <div className="field">
                  <label htmlFor="ag-title">Title</label>
                  <input id="ag-title" required minLength={5} value={guideForm.title} onChange={(e) => setGuideForm({ ...guideForm, title: e.target.value })} />
                </div>
                <div className="form-grid-2">
                  <div className="field">
                    <label htmlFor="ag-cat">Category</label>
                    <select id="ag-cat" value={guideForm.category} onChange={(e) => setGuideForm({ ...guideForm, category: e.target.value })}>
                      {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor="ag-min">Read time (min)</label>
                    <input id="ag-min" type="number" min="1" max="30" value={guideForm.read_minutes} onChange={(e) => setGuideForm({ ...guideForm, read_minutes: e.target.value })} />
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="ag-sum">Summary</label>
                  <textarea id="ag-sum" required minLength={15} rows={2} value={guideForm.summary} onChange={(e) => setGuideForm({ ...guideForm, summary: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor="ag-rights">Key rights (one per line)</label>
                  <textarea id="ag-rights" rows={2} value={guideForm.key_rights} onChange={(e) => setGuideForm({ ...guideForm, key_rights: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor="ag-steps">Action steps (one per line)</label>
                  <textarea id="ag-steps" rows={2} value={guideForm.action_steps} onChange={(e) => setGuideForm({ ...guideForm, action_steps: e.target.value })} />
                </div>
                <div className="form-grid-2">
                  <div className="field">
                    <label htmlFor="ag-laws">Laws cited (one per line)</label>
                    <textarea id="ag-laws" rows={2} value={guideForm.laws} onChange={(e) => setGuideForm({ ...guideForm, laws: e.target.value })} />
                  </div>
                  <div className="field">
                    <label htmlFor="ag-hl">Helplines (comma-separated)</label>
                    <input id="ag-hl" value={guideForm.helplines} onChange={(e) => setGuideForm({ ...guideForm, helplines: e.target.value })} />
                  </div>
                </div>
                <button type="submit" className="btn btn-primary">
                  {editingGuideId ? 'Update Rights Guide' : 'Publish Rights Guide'}
                </button>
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
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button type="button" className="icon-btn" aria-label={`Edit ${g.title}`} onClick={() => startEditGuide(g)}>
                          <Pencil size={14} color="var(--blue-700)" />
                        </button>
                        <button type="button" className="icon-btn" aria-label={`Delete ${g.title}`} onClick={() => handleDeleteGuide(g.id, g.title)}>
                          <Trash2 size={14} color="var(--danger)" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 4. ORGANISATIONS / CLINICS (ADD / EDIT / DELETE) */}
          {tab === 'clinics' && (
            <div className="grid grid-2" style={{ alignItems: 'start' }}>
              <form className="card form-stack" onSubmit={handleSaveClinic}>
                <div className="dash-panel-head" style={{ marginBottom: 0 }}>
                  <h2 className="card__title" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <Building2 size={18} aria-hidden="true" />
                    {editingClinicId ? `Edit Organisation #${editingClinicId}` : 'Add Organisation'}
                  </h2>
                  {editingClinicId && (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setEditingClinicId(null); setClinicForm(EMPTY_CLINIC); }}>
                      <X size={14} aria-hidden="true" /> Cancel
                    </button>
                  )}
                </div>
                <div className="field">
                  <label htmlFor="oc-name">Organisation name</label>
                  <input id="oc-name" required value={clinicForm.name} onChange={(e) => setClinicForm({ ...clinicForm, name: e.target.value })} />
                </div>
                <div className="form-grid-2">
                  <div className="field">
                    <label htmlFor="oc-cat">Directory group</label>
                    <select id="oc-cat" value={clinicForm.org_category} onChange={(e) => setClinicForm({ ...clinicForm, org_category: e.target.value })}>
                      <option value="legal_aid_center">Legal Aid Center</option>
                      <option value="ngo">NGO &amp; Trust</option>
                      <option value="legal_service_org">Legal Service Org</option>
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor="oc-type">Type label</label>
                    <input id="oc-type" value={clinicForm.type} onChange={(e) => setClinicForm({ ...clinicForm, type: e.target.value })} />
                  </div>
                </div>
                <div className="form-grid-2">
                  <div className="field">
                    <label htmlFor="oc-city">City</label>
                    <input id="oc-city" required value={clinicForm.city} onChange={(e) => setClinicForm({ ...clinicForm, city: e.target.value })} />
                  </div>
                  <div className="field">
                    <label htmlFor="oc-state">State</label>
                    <input id="oc-state" required value={clinicForm.state} onChange={(e) => setClinicForm({ ...clinicForm, state: e.target.value })} />
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="oc-addr">Full address</label>
                  <input id="oc-addr" required value={clinicForm.address} onChange={(e) => setClinicForm({ ...clinicForm, address: e.target.value })} />
                </div>
                <div className="form-grid-2">
                  <div className="field">
                    <label htmlFor="oc-phone">Contact number</label>
                    <input id="oc-phone" required value={clinicForm.phone} onChange={(e) => setClinicForm({ ...clinicForm, phone: e.target.value })} />
                  </div>
                  <div className="field">
                    <label htmlFor="oc-email">Email</label>
                    <input id="oc-email" type="email" value={clinicForm.email} onChange={(e) => setClinicForm({ ...clinicForm, email: e.target.value })} />
                  </div>
                </div>
                <div className="form-grid-2">
                  <div className="field">
                    <label htmlFor="oc-hours">Hours</label>
                    <input id="oc-hours" value={clinicForm.hours} onChange={(e) => setClinicForm({ ...clinicForm, hours: e.target.value })} />
                  </div>
                  <div className="field">
                    <label htmlFor="oc-web">Website (optional)</label>
                    <input id="oc-web" value={clinicForm.website} onChange={(e) => setClinicForm({ ...clinicForm, website: e.target.value })} />
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="oc-svc">Services (comma-separated)</label>
                  <input id="oc-svc" value={clinicForm.services} onChange={(e) => setClinicForm({ ...clinicForm, services: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor="oc-lang">Languages (comma-separated)</label>
                  <input id="oc-lang" value={clinicForm.languages} onChange={(e) => setClinicForm({ ...clinicForm, languages: e.target.value })} />
                </div>
                <button type="submit" className="btn btn-primary">
                  {editingClinicId ? 'Update Organisation' : 'Add Organisation'}
                </button>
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
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button type="button" className="icon-btn" aria-label={`Edit ${c.name}`} onClick={() => startEditClinic(c)}>
                          <Pencil size={14} color="var(--blue-700)" />
                        </button>
                        <button type="button" className="icon-btn" aria-label={`Delete ${c.name}`} onClick={() => handleDeleteClinic(c.id, c.name)}>
                          <Trash2 size={14} color="var(--danger)" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 5. PRO-BONO ADVOCATES (ADD / EDIT / DELETE) */}
          {tab === 'lawyers' && (
            <div className="grid grid-2" style={{ alignItems: 'start' }}>
              <form className="card form-stack" onSubmit={handleSaveLawyer}>
                <div className="dash-panel-head" style={{ marginBottom: 0 }}>
                  <h2 className="card__title" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <Award size={18} aria-hidden="true" />
                    {editingLawyerId ? `Edit Advocate #${editingLawyerId}` : 'Add Pro-Bono Advocate'}
                  </h2>
                  {editingLawyerId && (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setEditingLawyerId(null); setLawyerForm(EMPTY_LAWYER); }}>
                      <X size={14} aria-hidden="true" /> Cancel
                    </button>
                  )}
                </div>
                <div className="form-grid-2">
                  <div className="field">
                    <label htmlFor="lw-name">Advocate name</label>
                    <input id="lw-name" required value={lawyerForm.name} onChange={(e) => setLawyerForm({ ...lawyerForm, name: e.target.value })} />
                  </div>
                  <div className="field">
                    <label htmlFor="lw-bar">Bar Council ID</label>
                    <input id="lw-bar" required value={lawyerForm.bar_id} onChange={(e) => setLawyerForm({ ...lawyerForm, bar_id: e.target.value })} />
                  </div>
                </div>
                <div className="form-grid-2">
                  <div className="field">
                    <label htmlFor="lw-spec">Specialty</label>
                    <select id="lw-spec" value={lawyerForm.specialty} onChange={(e) => setLawyerForm({ ...lawyerForm, specialty: e.target.value })}>
                      {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor="lw-exp">Experience (years)</label>
                    <input id="lw-exp" type="number" min="0" max="70" value={lawyerForm.experience_years} onChange={(e) => setLawyerForm({ ...lawyerForm, experience_years: e.target.value })} />
                  </div>
                </div>
                <div className="form-grid-2">
                  <div className="field">
                    <label htmlFor="lw-city">City</label>
                    <input id="lw-city" required value={lawyerForm.city} onChange={(e) => setLawyerForm({ ...lawyerForm, city: e.target.value })} />
                  </div>
                  <div className="field">
                    <label htmlFor="lw-state">State</label>
                    <input id="lw-state" required value={lawyerForm.state} onChange={(e) => setLawyerForm({ ...lawyerForm, state: e.target.value })} />
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="lw-lang">Languages (comma-separated)</label>
                  <input id="lw-lang" value={lawyerForm.languages} onChange={(e) => setLawyerForm({ ...lawyerForm, languages: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor="lw-bio">Short bio</label>
                  <textarea id="lw-bio" required rows={2} value={lawyerForm.bio} onChange={(e) => setLawyerForm({ ...lawyerForm, bio: e.target.value })} />
                </div>
                <label className="check-tile" style={{ padding: '8px 12px' }}>
                  <input type="checkbox" checked={lawyerForm.pro_bono_available} onChange={(e) => setLawyerForm({ ...lawyerForm, pro_bono_available: e.target.checked })} />
                  <span style={{ fontSize: '0.86rem' }}>Currently accepting pro-bono cases</span>
                </label>
                <button type="submit" className="btn btn-primary">
                  {editingLawyerId ? 'Update Advocate' : 'Add Advocate'}
                </button>
              </form>

              <div className="card">
                <h2 className="card__title">Advocates ({lawyers.length})</h2>
                <div style={{ display: 'grid', gap: 8 }}>
                  {lawyers.map((l) => (
                    <div key={l.id} className="dash-case-row" style={{ padding: '10px 12px' }}>
                      <div>
                        <strong style={{ fontSize: '0.9rem', color: 'var(--blue-950)' }}>{l.name}</strong>
                        <div className="field-hint">{l.specialty} · {l.city} · {l.pro_bono_available ? 'Available' : 'Waitlist'}</div>
                      </div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button type="button" className="icon-btn" aria-label={`Edit ${l.name}`} onClick={() => startEditLawyer(l)}>
                          <Pencil size={14} color="var(--blue-700)" />
                        </button>
                        <button type="button" className="icon-btn" aria-label={`Delete ${l.name}`} onClick={() => handleDeleteLawyer(l.id, l.name)}>
                          <Trash2 size={14} color="var(--danger)" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 6. WORKSHOPS & CAMPS (ADD / EDIT / DELETE) */}
          {tab === 'workshops' && (
            <div className="grid grid-2" style={{ alignItems: 'start' }}>
              <form className="card form-stack" onSubmit={handleSaveWorkshop}>
                <div className="dash-panel-head" style={{ marginBottom: 0 }}>
                  <h2 className="card__title" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <CalendarDays size={18} aria-hidden="true" />
                    {editingWorkshopId ? `Edit Workshop #${editingWorkshopId}` : 'Add Workshop / Camp'}
                  </h2>
                  {editingWorkshopId && (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setEditingWorkshopId(null); setWorkshopForm(EMPTY_WORKSHOP); }}>
                      <X size={14} aria-hidden="true" /> Cancel
                    </button>
                  )}
                </div>
                <div className="field">
                  <label htmlFor="ws-title">Title</label>
                  <input id="ws-title" required value={workshopForm.title} onChange={(e) => setWorkshopForm({ ...workshopForm, title: e.target.value })} />
                </div>
                <div className="form-grid-2">
                  <div className="field">
                    <label htmlFor="ws-mode">Mode</label>
                    <select id="ws-mode" value={workshopForm.mode} onChange={(e) => setWorkshopForm({ ...workshopForm, mode: e.target.value })}>
                      <option value="Online">Online</option>
                      <option value="In-Person">In-Person</option>
                      <option value="Hybrid">Hybrid</option>
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor="ws-cap">Capacity</label>
                    <input id="ws-cap" type="number" min="5" max="2000" value={workshopForm.capacity} onChange={(e) => setWorkshopForm({ ...workshopForm, capacity: e.target.value })} />
                  </div>
                </div>
                <div className="form-grid-2">
                  <div className="field">
                    <label htmlFor="ws-date">Event date</label>
                    <input id="ws-date" required type="date" value={workshopForm.event_date} onChange={(e) => setWorkshopForm({ ...workshopForm, event_date: e.target.value })} />
                  </div>
                  <div className="field">
                    <label htmlFor="ws-time">Time</label>
                    <input id="ws-time" value={workshopForm.event_time} onChange={(e) => setWorkshopForm({ ...workshopForm, event_time: e.target.value })} />
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="ws-venue">Venue / Link description</label>
                  <input id="ws-venue" required value={workshopForm.venue} onChange={(e) => setWorkshopForm({ ...workshopForm, venue: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor="ws-host">Host / Speaker</label>
                  <input id="ws-host" required value={workshopForm.host} onChange={(e) => setWorkshopForm({ ...workshopForm, host: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor="ws-desc">Description</label>
                  <textarea id="ws-desc" required rows={2} value={workshopForm.description} onChange={(e) => setWorkshopForm({ ...workshopForm, description: e.target.value })} />
                </div>
                <button type="submit" className="btn btn-primary">
                  {editingWorkshopId ? 'Update Workshop' : 'Publish Workshop'}
                </button>
              </form>

              <div className="card">
                <h2 className="card__title">Scheduled Workshops ({workshops.length})</h2>
                <div style={{ display: 'grid', gap: 8 }}>
                  {workshops.map((w) => (
                    <div key={w.id} className="dash-case-row" style={{ padding: '10px 12px' }}>
                      <div>
                        <strong style={{ fontSize: '0.9rem', color: 'var(--blue-950)' }}>{w.title}</strong>
                        <div className="field-hint">{w.event_date} · {w.mode} · {w.registered_count}/{w.capacity} RSVPs</div>
                      </div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button type="button" className="icon-btn" aria-label={`Edit ${w.title}`} onClick={() => startEditWorkshop(w)}>
                          <Pencil size={14} color="var(--blue-700)" />
                        </button>
                        <button type="button" className="icon-btn" aria-label={`Delete ${w.title}`} onClick={() => handleDeleteWorkshop(w.id, w.title)}>
                          <Trash2 size={14} color="var(--danger)" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 7. ANNOUNCEMENTS / UPDATES (ADD / EDIT / DELETE) */}
          {tab === 'announcements' && (
            <div className="grid grid-2" style={{ alignItems: 'start' }}>
              <form className="card form-stack" onSubmit={handleSaveAnn}>
                <div className="dash-panel-head" style={{ marginBottom: 0 }}>
                  <h2 className="card__title" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <Bell size={18} aria-hidden="true" />
                    {editingAnnId ? `Edit Update #${editingAnnId}` : 'Publish Important Update'}
                  </h2>
                  {editingAnnId && (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setEditingAnnId(null); setAnnForm(EMPTY_ANN); }}>
                      <X size={14} aria-hidden="true" /> Cancel
                    </button>
                  )}
                </div>
                <div className="field">
                  <label htmlFor="an-title">Headline</label>
                  <input id="an-title" required minLength={4} value={annForm.title} onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })} />
                </div>
                <div className="form-grid-2">
                  <div className="field">
                    <label htmlFor="an-cat">Category</label>
                    <input id="an-cat" value={annForm.category} onChange={(e) => setAnnForm({ ...annForm, category: e.target.value })} />
                  </div>
                  <div className="field">
                    <label htmlFor="an-prio">Priority</label>
                    <select id="an-prio" value={annForm.priority} onChange={(e) => setAnnForm({ ...annForm, priority: e.target.value })}>
                      <option value="info">Info</option>
                      <option value="important">Important</option>
                      <option value="urgent">Urgent</option>
                    </select>
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="an-sum">Details</label>
                  <textarea id="an-sum" required minLength={10} rows={3} value={annForm.summary} onChange={(e) => setAnnForm({ ...annForm, summary: e.target.value })} />
                </div>
                <div className="form-grid-2">
                  <div className="field">
                    <label htmlFor="an-lbl">Button label</label>
                    <input id="an-lbl" value={annForm.action_label} onChange={(e) => setAnnForm({ ...annForm, action_label: e.target.value })} />
                  </div>
                  <div className="field">
                    <label htmlFor="an-tgt">Link target</label>
                    <select id="an-tgt" value={annForm.action_target} onChange={(e) => setAnnForm({ ...annForm, action_target: e.target.value })}>
                      <option value="rights">Rights</option>
                      <option value="directory">Directory</option>
                      <option value="eligibility">Eligibility</option>
                      <option value="templates">Templates</option>
                      <option value="workshops">Workshops</option>
                    </select>
                  </div>
                </div>
                <button type="submit" className="btn btn-primary">
                  {editingAnnId ? 'Update Announcement' : 'Publish Update'}
                </button>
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
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button type="button" className="icon-btn" aria-label={`Edit ${a.title}`} onClick={() => startEditAnn(a)}>
                          <Pencil size={14} color="var(--blue-700)" />
                        </button>
                        <button type="button" className="icon-btn" aria-label={`Delete ${a.title}`} onClick={() => handleDeleteAnn(a.id)}>
                          <Trash2 size={14} color="var(--danger)" />
                        </button>
                      </div>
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
