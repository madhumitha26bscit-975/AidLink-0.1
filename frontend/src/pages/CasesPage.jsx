import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Clock, FileSearch, Loader, MessageSquare, Plus, Search } from 'lucide-react';
import { apiRequest } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { StageTracker, StatusBadge, UrgencyBadge } from '../components/StatusBadge.jsx';
import RequestDetailDialog from '../components/RequestDetailDialog.jsx';

export default function CasesPage({ onNavigate, onOpenAuth, notify }) {
  const { user } = useAuth();
  const [cases, setCases] = useState([]);
  const [stageCounts, setStageCounts] = useState({ all: 0, pending: 0, in_progress: 0, completed: 0 });
  const [lawyers, setLawyers] = useState([]);
  const [stageFilter, setStageFilter] = useState('all'); // 'all' | 'pending' | 'in_progress' | 'completed'
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(false);

  // Anonymous reference lookup
  const [refCode, setRefCode] = useState('');
  const [lookupEmail, setLookupEmail] = useState('');
  const [lookupResult, setLookupResult] = useState(null);
  const [lookupError, setLookupError] = useState('');

  const loadCases = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const qs = stageFilter !== 'all' ? `?stage=${stageFilter}` : '';
      const data = await apiRequest(`/api/requests${qs}`);
      setCases(data.requests || []);
      if (data.stage_counts) setStageCounts(data.stage_counts);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [user, stageFilter, notify]);

  useEffect(() => {
    loadCases();
  }, [loadCases]);

  useEffect(() => {
    if (user?.role === 'admin') {
      apiRequest('/api/directory/lawyers')
        .then((d) => setLawyers(d.lawyers || []))
        .catch(() => {});
    }
  }, [user]);

  const handleLookup = async (e) => {
    e.preventDefault();
    setLookupError('');
    setLookupResult(null);
    try {
      const data = await apiRequest(
        `/api/requests/lookup?ref=${encodeURIComponent(refCode.trim())}&email=${encodeURIComponent(lookupEmail.trim())}`
      );
      setLookupResult(data.request);
    } catch (err) {
      setLookupError(err.message);
    }
  };

  return (
    <>
      <section className="page-hero">
        <div className="container" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16, alignItems: 'flex-end' }}>
          <div>
            <h1 className="page-hero__title">
              {user?.role === 'lawyer'
                ? 'Pro-Bono Case Queue'
                : user?.role === 'admin'
                  ? 'All Legal Aid Cases'
                  : 'Track My Assistance Requests'}
            </h1>
            <p className="page-hero__sub">
              {user
                ? 'Track every request clearly as Pending, In Progress, or Completed — click any row to view messages and evidence.'
                : 'Check whether your request is Pending, In Progress, or Completed using your reference code and email.'}
            </p>
          </div>
          <button type="button" className="btn btn-primary" onClick={() => onNavigate('request')}>
            <Plus size={16} aria-hidden="true" />
            New Aid Request
          </button>
        </div>
      </section>

      <section className="section">
        <div className="container" style={{ display: 'grid', gap: 24 }}>
          {!user ? (
            <div className="grid grid-2" style={{ alignItems: 'start' }}>
              <form className="card form-stack" onSubmit={handleLookup}>
                <h2 className="card__title" style={{ fontSize: '1.3rem', display: 'flex', gap: 8, alignItems: 'center' }}>
                  <FileSearch size={20} color="var(--primary)" aria-hidden="true" />
                  Track Status by Reference Code
                </h2>
                <p className="card__body">
                  Submitted a request without an account? Enter your tracking code and email to view its live progress.
                </p>
                {lookupError && <div className="alert alert-danger" role="alert">{lookupError}</div>}
                <div className="field">
                  <label htmlFor="lookup-ref">Reference code</label>
                  <input
                    id="lookup-ref"
                    required
                    placeholder="AID-2026-0001"
                    value={refCode}
                    onChange={(e) => setRefCode(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="lookup-email">Email used during intake</label>
                  <input
                    id="lookup-email"
                    type="email"
                    required
                    placeholder="ananya@aidlink.org"
                    value={lookupEmail}
                    onChange={(e) => setLookupEmail(e.target.value)}
                  />
                </div>
                <button type="submit" className="btn btn-primary">
                  <Search size={15} aria-hidden="true" />
                  Check Status
                </button>

                {lookupResult && (
                  <div className="triage-hit" style={{ marginTop: 8, gap: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                      <strong style={{ color: 'var(--blue-950)' }}>{lookupResult.ref_code}</strong>
                      <StatusBadge status={lookupResult.status} showDetail />
                    </div>
                    <StageTracker status={lookupResult.status} />
                    <div style={{ fontWeight: 600 }}>{lookupResult.title}</div>
                    <div className="meta-row">
                      <span>{lookupResult.category}</span>
                      <span>{lookupResult.city}, {lookupResult.state}</span>
                    </div>
                    {lookupResult.assigned_lawyer && (
                      <div style={{ fontSize: '0.85rem' }}>
                        <strong>Assigned Counsel:</strong> {lookupResult.assigned_lawyer.name} ({lookupResult.assigned_lawyer.city})
                      </div>
                    )}
                    {lookupResult.resolution_note && (
                      <div className="alert alert-success" style={{ fontSize: '0.84rem' }}>
                        {lookupResult.resolution_note}
                      </div>
                    )}
                  </div>
                )}
              </form>

              <div className="card" style={{ gap: 14 }}>
                <h2 className="card__title" style={{ fontSize: '1.3rem' }}>Sign In for Full Case Inbox</h2>
                <p className="card__body">
                  Signing in displays all your Pending, In Progress, and Completed requests together with two-way messages and evidence uploads.
                </p>
                <div>
                  <button type="button" className="btn btn-primary" onClick={() => onOpenAuth('login')}>
                    Sign In / Register
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* 3-Stage Interactive Filter Strip */}
              <div className="awareness-pillar-strip" style={{ marginTop: 0 }}>
                <button
                  type="button"
                  className={`pillar-btn${stageFilter === 'all' ? ' is-active' : ''}`}
                  onClick={() => setStageFilter('all')}
                >
                  <MessageSquare size={18} aria-hidden="true" />
                  <span>
                    <strong>All Requests</strong>
                    <small>{stageCounts.all} total</small>
                  </span>
                </button>
                <button
                  type="button"
                  className={`pillar-btn${stageFilter === 'pending' ? ' is-active' : ''}`}
                  onClick={() => setStageFilter('pending')}
                >
                  <Clock size={18} aria-hidden="true" />
                  <span>
                    <strong>Pending</strong>
                    <small>{stageCounts.pending} awaiting review</small>
                  </span>
                </button>
                <button
                  type="button"
                  className={`pillar-btn${stageFilter === 'in_progress' ? ' is-active' : ''}`}
                  onClick={() => setStageFilter('in_progress')}
                >
                  <Loader size={18} aria-hidden="true" />
                  <span>
                    <strong>In Progress</strong>
                    <small>{stageCounts.in_progress} active cases</small>
                  </span>
                </button>
                <button
                  type="button"
                  className={`pillar-btn${stageFilter === 'completed' ? ' is-active' : ''}`}
                  onClick={() => setStageFilter('completed')}
                >
                  <CheckCircle2 size={18} aria-hidden="true" />
                  <span>
                    <strong>Completed</strong>
                    <small>{stageCounts.completed} resolved / closed</small>
                  </span>
                </button>
              </div>

              {loading ? (
                <p className="field-hint">Loading cases...</p>
              ) : cases.length === 0 ? (
                <div className="empty-state">
                  <MessageSquare size={28} aria-hidden="true" />
                  <p>No {stageFilter === 'all' ? '' : stageFilter.replace('_', ' ')} requests found.</p>
                  {stageFilter !== 'all' ? (
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setStageFilter('all')}>
                      Show all requests
                    </button>
                  ) : (
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => onNavigate('request')}>
                      Submit a Legal Aid Request
                    </button>
                  )}
                </div>
              ) : (
                <div className="table-wrap">
                  <table>
                    <caption>Legal Assistance Requests</caption>
                    <thead>
                      <tr>
                        <th scope="col">Reference</th>
                        <th scope="col">Issue</th>
                        <th scope="col">Category</th>
                        <th scope="col">Priority</th>
                        <th scope="col">Status</th>
                        <th scope="col">Counsel</th>
                        <th scope="col">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {cases.map((c) => (
                        <tr key={c.id}>
                          <td style={{ whiteSpace: 'nowrap', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                            {c.ref_code}
                          </td>
                          <td>
                            <strong style={{ display: 'block', color: 'var(--blue-950)' }}>{c.title}</strong>
                            <span className="field-hint">{c.applicant_name} · {c.city}</span>
                          </td>
                          <td>{c.category}</td>
                          <td><UrgencyBadge urgency={c.urgency} /></td>
                          <td><StatusBadge status={c.status} showDetail /></td>
                          <td>{c.assigned_lawyer ? c.assigned_lawyer.name : <span className="field-hint">Unassigned</span>}</td>
                          <td>
                            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSelectedId(c.id)}>
                              Track &amp; Open
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      <RequestDetailDialog
        requestId={selectedId}
        lawyers={lawyers}
        onClose={() => setSelectedId(null)}
        onUpdated={loadCases}
        notify={notify}
      />
    </>
  );
}
