import { useCallback, useEffect, useState } from 'react';
import { Plus, Shield, Trash2 } from 'lucide-react';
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
  const [tab, setTab] = useState('overview');
  const [overview, setOverview] = useState(null);
  const [cases, setCases] = useState([]);
  const [guides, setGuides] = useState([]);
  const [selectedCaseId, setSelectedCaseId] = useState(null);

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

  const loadAll = useCallback(async () => {
    if (user?.role !== 'admin') return;
    try {
      const [ov, cs, gd] = await Promise.all([
        apiRequest('/api/admin/overview'),
        apiRequest('/api/requests'),
        apiRequest('/api/guides'),
      ]);
      setOverview(ov);
      setCases(cs.requests || []);
      setGuides(gd.guides || []);
    } catch (err) {
      notify(err.message, 'error');
    }
  }, [user, notify]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  if (user?.role !== 'admin') {
    return (
      <section className="section">
        <div className="container">
          <div className="alert alert-danger">
            <Shield size={18} aria-hidden="true" />
            Administrator access is required to view the coordinator console.
          </div>
        </div>
      </section>
    );
  }

  const handleCreateGuide = async (e) => {
    e.preventDefault();
    try {
      const splitLines = (s) =>
        s.split('\n').map((x) => x.trim()).filter(Boolean);
      await apiRequest('/api/admin/guides', {
        method: 'POST',
        body: JSON.stringify({
          title: newGuide.title,
          category: newGuide.category,
          summary: newGuide.summary,
          key_rights: splitLines(newGuide.key_rights),
          action_steps: splitLines(newGuide.action_steps),
          laws: splitLines(newGuide.laws),
          helplines: newGuide.helplines.split(',').map((s) => s.trim()).filter(Boolean),
          read_minutes: Number(newGuide.read_minutes) || 4,
        }),
      });
      notify('Published new rights guide to SQLite database.', 'success');
      setNewGuide({
        title: '',
        category: 'Consumer Rights',
        summary: '',
        key_rights: '',
        action_steps: '',
        laws: '',
        helplines: '15100',
        read_minutes: 4,
      });
      loadAll();
      onGuidesChanged?.();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleDeleteGuide = async (id, title) => {
    try {
      await apiRequest(`/api/admin/guides/${id}`, { method: 'DELETE' });
      notify(`Removed "${title}"`, 'success');
      loadAll();
      onGuidesChanged?.();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <span className="badge badge-brass" style={{ marginBottom: 8 }}>
            <Shield size={12} aria-hidden="true" /> Coordinator Console
          </span>
          <h1 className="page-hero__title">AidLink Admin Dashboard</h1>
          <p className="page-hero__sub">
            Live SQLite metrics, case assignment queue, and legal awareness content management.
          </p>
        </div>
      </section>

      <section className="section">
        <div className="container">
          {overview && (
            <div className="stats-strip" style={{ marginTop: 0, marginBottom: 24 }}>
              <div className="stat-card">
                <div className="stat-card__value">{overview.totals.open_requests}</div>
                <div className="stat-card__label">Open Cases</div>
              </div>
              <div className="stat-card">
                <div className="stat-card__value" style={{ color: 'var(--danger)' }}>{overview.totals.urgent_requests}</div>
                <div className="stat-card__label">Urgent Open</div>
              </div>
              <div className="stat-card">
                <div className="stat-card__value" style={{ color: 'var(--success)' }}>{overview.totals.resolved_requests}</div>
                <div className="stat-card__label">Resolved / Closed</div>
              </div>
              <div className="stat-card">
                <div className="stat-card__value">{overview.totals.guides}</div>
                <div className="stat-card__label">Rights Guides</div>
              </div>
              <div className="stat-card">
                <div className="stat-card__value">{overview.totals.users}</div>
                <div className="stat-card__label">Registered Users</div>
              </div>
              <div className="stat-card">
                <div className="stat-card__value">{overview.totals.eligibility_checks}</div>
                <div className="stat-card__label">Eligibility Checks</div>
              </div>
            </div>
          )}

          <div className="tabs" role="tablist" aria-label="Admin sections">
            {[
              { id: 'overview', label: 'Case Queue' },
              { id: 'guides', label: 'Manage Guides' },
              { id: 'users', label: 'Users & Counsel' },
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

          {tab === 'overview' && (
            <div className="table-wrap">
              <table>
                <caption>All Submitted Legal Aid Requests</caption>
                <thead>
                  <tr>
                    <th scope="col">Ref</th>
                    <th scope="col">Applicant &amp; Title</th>
                    <th scope="col">Category</th>
                    <th scope="col">Urgency</th>
                    <th scope="col">Status</th>
                    <th scope="col">Assigned Lawyer</th>
                    <th scope="col">Manage</th>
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
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => setSelectedCaseId(c.id)}>
                          Review / Assign
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'guides' && (
            <div className="grid grid-2" style={{ alignItems: 'start' }}>
              <form className="card form-stack" onSubmit={handleCreateGuide}>
                <h2 className="card__title serif" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <Plus size={18} aria-hidden="true" /> Publish New Rights Guide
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
                  <label htmlFor="ag-sum">Plain-language summary</label>
                  <textarea id="ag-sum" required minLength={15} rows={2} value={newGuide.summary} onChange={(e) => setNewGuide({ ...newGuide, summary: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor="ag-rights">Key rights (one per line)</label>
                  <textarea id="ag-rights" rows={3} value={newGuide.key_rights} onChange={(e) => setNewGuide({ ...newGuide, key_rights: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor="ag-steps">Action steps (one per line)</label>
                  <textarea id="ag-steps" rows={3} value={newGuide.action_steps} onChange={(e) => setNewGuide({ ...newGuide, action_steps: e.target.value })} />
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
                <h2 className="card__title serif">Published Guides ({guides.length})</h2>
                <div style={{ display: 'grid', gap: 8 }}>
                  {guides.map((g) => (
                    <div
                      key={g.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: 10,
                        alignItems: 'center',
                        padding: '10px 12px',
                        background: 'var(--surface-muted)',
                        borderRadius: 'var(--radius-xs)',
                        border: '1px solid var(--line)',
                      }}
                    >
                      <div>
                        <strong style={{ fontSize: '0.92rem', color: 'var(--navy)' }}>{g.title}</strong>
                        <div className="field-hint">{g.category} · {g.read_minutes} min</div>
                      </div>
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label={`Delete ${g.title}`}
                        onClick={() => handleDeleteGuide(g.id, g.title)}
                      >
                        <Trash2 size={15} color="var(--danger)" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'users' && overview && (
            <div className="table-wrap">
              <table>
                <caption>Registered Accounts</caption>
                <thead>
                  <tr>
                    <th scope="col">Name</th>
                    <th scope="col">Email</th>
                    <th scope="col">Role</th>
                    <th scope="col">Location</th>
                  </tr>
                </thead>
                <tbody>
                  {overview.users.map((u) => (
                    <tr key={u.id}>
                      <td><strong>{u.name}</strong></td>
                      <td>{u.email}</td>
                      <td><span className="badge badge-navy">{u.role}</span></td>
                      <td>{[u.city, u.state].filter(Boolean).join(', ') || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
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
