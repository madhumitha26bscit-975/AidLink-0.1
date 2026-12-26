import { useCallback, useEffect, useState } from 'react';
import { FileSearch, MessageSquare, Plus, Search } from 'lucide-react';
import { apiRequest } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { StatusBadge, UrgencyBadge } from '../components/StatusBadge.jsx';
import RequestDetailDialog from '../components/RequestDetailDialog.jsx';

export default function CasesPage({ onNavigate, onOpenAuth, notify }) {
  const { user } = useAuth();
  const [cases, setCases] = useState([]);
  const [lawyers, setLawyers] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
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
      const qs = statusFilter !== 'all' ? `?status=${statusFilter}` : '';
      const data = await apiRequest(`/api/requests${qs}`);
      setCases(data.requests || []);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [user, statusFilter, notify]);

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
                  : 'My Legal Aid Cases'}
            </h1>
            <p className="page-hero__sub">
              {user
                ? user.role === 'lawyer'
                  ? 'Review your assigned matters and accept open pro-bono requests in need of counsel.'
                  : 'Track status updates, exchange messages with assigned counsel, and upload supporting files.'
                : 'Look up a submitted request by reference code or sign in to view your full case inbox.'}
            </p>
          </div>
          <button type="button" className="btn btn-accent" onClick={() => onNavigate('request')}>
            <Plus size={16} aria-hidden="true" />
            New Aid Request
          </button>
        </div>
      </section>

      <section className="section">
        <div className="container" style={{ display: 'grid', gap: 26 }}>
          {!user ? (
            <div className="grid grid-2" style={{ alignItems: 'start' }}>
              <form className="card form-stack" onSubmit={handleLookup}>
                <h2 className="card__title serif" style={{ fontSize: '1.3rem', display: 'flex', gap: 8, alignItems: 'center' }}>
                  <FileSearch size={20} color="var(--primary)" aria-hidden="true" />
                  Quick Status Lookup
                </h2>
                <p className="card__body">
                  Submitted a request without an account? Enter your tracking code and email.
                </p>
                {lookupError && <div className="alert alert-danger" role="alert">{lookupError}</div>}
                <div className="field">
                  <label htmlFor="lookup-ref">Reference code</label>
                  <input
                    id="lookup-ref"
                    required
                    placeholder="AID-2026-0004"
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
                    placeholder="priya.demo@example.org"
                    value={lookupEmail}
                    onChange={(e) => setLookupEmail(e.target.value)}
                  />
                </div>
                <button type="submit" className="btn btn-primary">
                  <Search size={15} aria-hidden="true" />
                  Check Status
                </button>

                {lookupResult && (
                  <div className="triage-hit" style={{ marginTop: 6 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                      <strong style={{ color: 'var(--navy)' }}>{lookupResult.ref_code}</strong>
                      <StatusBadge status={lookupResult.status} />
                    </div>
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
                <h2 className="card__title serif" style={{ fontSize: '1.3rem' }}>Sign In for Full Case Messaging</h2>
                <p className="card__body">
                  Signing in unlocks your full case history, two-way messages with legal aid coordinators and pro-bono advocates, secure document uploads, and saved rights guides.
                </p>
                <p className="field-hint">
                  Tip: Use the demo quick-fill buttons in the Sign In dialog to explore the Citizen, Lawyer, and Admin workspaces.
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
              <div className="filter-bar" style={{ marginBottom: 0 }}>
                <div className="filter-field" style={{ maxWidth: 260 }}>
                  <label htmlFor="cases-status" className="field-label">Filter by status</label>
                  <select id="cases-status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                    <option value="all">All statuses</option>
                    <option value="submitted">Submitted</option>
                    <option value="under_review">Under Review</option>
                    <option value="assigned">Assigned</option>
                    <option value="in_progress">In Progress</option>
                    <option value="resolved">Resolved</option>
                    <option value="closed">Closed</option>
                  </select>
                </div>
                <span className="field-hint" style={{ alignSelf: 'center' }}>
                  Showing <strong>{cases.length}</strong> record(s)
                </span>
              </div>

              {loading ? (
                <p className="field-hint">Loading cases...</p>
              ) : cases.length === 0 ? (
                <div className="empty-state">
                  <MessageSquare size={28} aria-hidden="true" />
                  <p>No cases found in this view yet.</p>
                  <button type="button" className="btn btn-accent btn-sm" onClick={() => onNavigate('request')}>
                    Submit a Legal Aid Request
                  </button>
                </div>
              ) : (
                <div className="table-wrap">
                  <table>
                    <caption>AidLink Case Records</caption>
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
                            <strong style={{ display: 'block', color: 'var(--navy)' }}>{c.title}</strong>
                            <span className="field-hint">{c.applicant_name} · {c.city}</span>
                          </td>
                          <td>{c.category}</td>
                          <td><UrgencyBadge urgency={c.urgency} /></td>
                          <td><StatusBadge status={c.status} /></td>
                          <td>{c.assigned_lawyer ? c.assigned_lawyer.name : <span className="field-hint">Unassigned</span>}</td>
                          <td>
                            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSelectedId(c.id)}>
                              Open Case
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
