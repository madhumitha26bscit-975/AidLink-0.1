import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Bookmark,
  BookOpen,
  Briefcase,
  Building2,
  CalendarDays,
  CheckCircle2,
  CheckSquare,
  FileText,
  Info,
  MapPin,
  MessageSquare,
  PhoneCall,
  PlusCircle,
  Scale,
  Shield,
  Sparkles,
} from 'lucide-react';
import { apiRequest } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { StatusBadge, UrgencyBadge } from '../components/StatusBadge.jsx';
import OrganizationDetailDialog from '../components/OrganizationDetailDialog.jsx';
import RequestDetailDialog from '../components/RequestDetailDialog.jsx';

function formatRelative(ts) {
  if (!ts) return '';
  const date = new Date(ts + (ts.includes('T') || ts.endsWith('Z') ? '' : 'Z'));
  if (Number.isNaN(date.getTime())) return ts;
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function DashboardPage({
  onNavigate,
  onOpenAuth,
  onOpenGuide,
  onToggleBookmark,
  onRequestAid,
  notify,
  refreshKey,
}) {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [updateTab, setUpdateTab] = useState('all');
  const [selectedCaseId, setSelectedCaseId] = useState(null);
  const [selectedOrgId, setSelectedOrgId] = useState(null);

  const loadDashboard = useCallback(async () => {
    if (!user) {
      setData(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await apiRequest('/api/dashboard');
      setData(res);
    } catch (err) {
      notify(err.message || 'Could not load your dashboard.', 'error');
    } finally {
      setLoading(false);
    }
  }, [user, notify]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard, refreshKey]);

  if (!user) {
    return (
      <section className="section">
        <div className="container" style={{ maxWidth: 640 }}>
          <div className="card" style={{ padding: 32, textAlign: 'center', alignItems: 'center', gap: 14 }}>
            <span className="dash-icon-circle" aria-hidden="true">
              <Scale size={26} />
            </span>
            <h1 className="serif" style={{ fontSize: '1.75rem' }}>Your Personal Legal Aid Dashboard</h1>
            <p className="card__body" style={{ maxWidth: '46ch' }}>
              Sign in to view saved legal awareness guides, matched local clinics, active case updates, and important public advisories.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}>
              <button type="button" className="btn btn-primary btn-lg" onClick={() => onOpenAuth('login')}>
                Sign In to Dashboard
              </button>
              <button type="button" className="btn btn-secondary btn-lg" onClick={() => onOpenAuth('register')}>
                Create Free Account
              </button>
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (loading && !data) {
    return (
      <section className="section">
        <div className="container">
          <div className="card" style={{ padding: 32, textAlign: 'center' }}>
            <p className="field-hint">Loading your personalized AidLink dashboard...</p>
          </div>
        </div>
      </section>
    );
  }

  if (!data) return null;

  const locationLabel = [data.user.city, data.user.state].filter(Boolean).join(', ') || 'Location not set';
  const allUpdates = [
    ...(data.important_updates.case_updates || []),
    ...(data.important_updates.announcements || []),
  ];
  const visibleUpdates =
    updateTab === 'cases'
      ? data.important_updates.case_updates || []
      : updateTab === 'advisories'
        ? data.important_updates.announcements || []
        : allUpdates;

  const serviceCards = [
    {
      title: 'Request Free Legal Aid',
      desc: 'Submit a confidential intake to connect with clinics & pro-bono counsel.',
      icon: PlusCircle,
      action: () => onNavigate('request'),
      cta: 'Start Intake',
    },
    {
      title: 'Eligibility Checker',
      desc: data.last_eligibility
        ? `Last check: ${data.last_eligibility.is_eligible ? 'Likely eligible' : 'Verify with DLSA'}`
        : 'Check free aid rights under Section 12 in 60 seconds.',
      icon: CheckSquare,
      action: () => onNavigate('eligibility'),
      cta: 'Check Now',
    },
    {
      title: 'Document Notice Builder',
      desc: `${data.stats.templates_count} ready templates for RTI, rent deposit, wages & consumer notices.`,
      icon: FileText,
      action: () => onNavigate('templates'),
      cta: 'Build Draft',
    },
    {
      title: 'Legal Aid Directory',
      desc: 'Search verified DLSA centres, NGO helpdesks & pro-bono advocates.',
      icon: Building2,
      action: () => onNavigate('directory'),
      cta: 'Browse Directory',
    },
    {
      title: 'Workshops & Camps',
      desc: `${data.stats.upcoming_workshops} upcoming free sessions (${data.stats.registered_workshops} reserved by you).`,
      icon: CalendarDays,
      action: () => onNavigate('workshops'),
      cta: 'View Schedule',
    },
    {
      title: 'Full Case Inbox',
      desc: 'Track timelines, exchange messages, and attach supporting evidence.',
      icon: Briefcase,
      action: () => onNavigate('cases'),
      cta: 'Open Cases',
    },
  ];

  return (
    <>
      {/* Personalized Royal Blue Welcome Header */}
      <section className="dash-hero">
        <div className="container">
          <div className="dash-hero__inner">
            <div>
              <div className="dash-hero__badges">
                <span className="dash-role-pill">
                  <Shield size={12} aria-hidden="true" />
                  {data.user.role.charAt(0).toUpperCase() + data.user.role.slice(1)} Dashboard
                </span>
                <span className="dash-loc-pill">
                  <MapPin size={12} aria-hidden="true" />
                  {locationLabel}
                </span>
              </div>
              <h1 className="dash-hero__title">
                Welcome back, {data.user.name.split(' ')[0]}
              </h1>
              <p className="dash-hero__sub">
                Your central hub for legal awareness guides, free legal services, case progress, and important public updates.
              </p>
            </div>
            <div className="dash-hero__actions">
              <button type="button" className="btn btn-white" onClick={() => onNavigate('request')}>
                <PlusCircle size={16} aria-hidden="true" />
                Request Legal Aid
              </button>
              <button type="button" className="btn btn-outline-white" onClick={() => onNavigate('profile')}>
                Profile Settings
              </button>
              {data.user.role === 'admin' ? (
                <button type="button" className="btn btn-outline-white" onClick={() => onNavigate('admin')}>
                  <Shield size={16} aria-hidden="true" />
                  Admin Console
                </button>
              ) : (
                <button type="button" className="btn btn-outline-white" onClick={() => onNavigate('templates')}>
                  <FileText size={16} aria-hidden="true" />
                  Draft a Notice
                </button>
              )}
            </div>
          </div>

          <div className="stats-strip dash-stats">
            <div className="stat-card">
              <div className="stat-card__value">{data.stats.active_cases}</div>
              <div className="stat-card__label">Active Cases</div>
            </div>
            <div className="stat-card">
              <div className="stat-card__value" style={{ color: 'var(--success)' }}>{data.stats.resolved_cases}</div>
              <div className="stat-card__label">Resolved / Closed</div>
            </div>
            <div className="stat-card">
              <div className="stat-card__value">{data.stats.saved_guides}</div>
              <div className="stat-card__label">Saved Rights Guides</div>
            </div>
            <div className="stat-card">
              <div className="stat-card__value">{data.stats.upcoming_workshops}</div>
              <div className="stat-card__label">Upcoming Camps</div>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container dash-layout">
          {/* Primary Column: Important Updates + Legal Services + Active Cases */}
          <div className="dash-col">
            {/* 1. IMPORTANT UPDATES */}
            <section className="card" aria-labelledby="dash-updates-title">
              <div className="dash-panel-head">
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span className="topic-tile__icon" aria-hidden="true" style={{ width: 38, height: 38 }}>
                    <Bell size={18} />
                  </span>
                  <div>
                    <h2 id="dash-updates-title" className="card__title" style={{ fontSize: '1.2rem' }}>
                      Important Updates
                    </h2>
                    <p className="field-hint">Case notifications &amp; official legal advisories</p>
                  </div>
                </div>
                <div className="auth-mode-tabs" role="tablist" aria-label="Filter updates">
                  {[
                    { id: 'all', label: 'All' },
                    { id: 'cases', label: 'My Cases' },
                    { id: 'advisories', label: 'Advisories' },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      role="tab"
                      aria-selected={updateTab === t.id}
                      className={`auth-mode-tab${updateTab === t.id ? ' is-active' : ''}`}
                      style={{ padding: '5px 11px', fontSize: '0.79rem' }}
                      onClick={() => setUpdateTab(t.id)}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              {visibleUpdates.length === 0 ? (
                <p className="field-hint">No updates in this category right now.</p>
              ) : (
                <div className="dash-feed">
                  {visibleUpdates.map((item) => {
                    const prioCls =
                      item.priority === 'urgent'
                        ? 'badge-danger'
                        : item.priority === 'important'
                          ? 'badge-warning'
                          : 'badge-info';
                    const Icon =
                      item.priority === 'urgent'
                        ? AlertTriangle
                        : item.kind === 'case_update'
                          ? MessageSquare
                          : Info;
                    return (
                      <article
                        key={item.id}
                        className={`dash-update-item${item.priority === 'urgent' ? ' is-urgent' : ''}`}
                      >
                        <div className="dash-update-item__top">
                          <span className={`badge ${prioCls}`}>
                            <Icon size={11} aria-hidden="true" />
                            {item.category}
                          </span>
                          <span className="field-hint">{formatRelative(item.timestamp)}</span>
                        </div>
                        <h3 className="dash-update-item__title">{item.title}</h3>
                        <p className="dash-update-item__body">{item.summary}</p>
                        {item.action_label && (
                          <div>
                            <button
                              type="button"
                              className="auth-inline-link"
                              onClick={() => {
                                if (item.kind === 'case_update' && item.request_id) {
                                  setSelectedCaseId(item.request_id);
                                } else {
                                  onNavigate(item.action_target || 'rights');
                                }
                              }}
                            >
                              {item.action_label} →
                            </button>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* 2. LEGAL SERVICES */}
            <section className="card" aria-labelledby="dash-services-title">
              <div className="dash-panel-head">
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span className="topic-tile__icon" aria-hidden="true" style={{ width: 38, height: 38 }}>
                    <Scale size={18} />
                  </span>
                  <div>
                    <h2 id="dash-services-title" className="card__title" style={{ fontSize: '1.2rem' }}>
                      Legal Services
                    </h2>
                    <p className="field-hint">Quick tools, free aid intake &amp; matched local clinics</p>
                  </div>
                </div>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => onNavigate('directory')}>
                  All Services
                </button>
              </div>

              <div className="grid grid-3" style={{ gap: 12 }}>
                {serviceCards.map(({ title, desc, icon: Icon, action, cta }) => (
                  <button key={title} type="button" className="dash-service-card" onClick={action}>
                    <span className="dash-service-card__icon" aria-hidden="true">
                      <Icon size={18} />
                    </span>
                    <strong className="dash-service-card__title">{title}</strong>
                    <span className="dash-service-card__desc">{desc}</span>
                    <span className="dash-service-card__cta">
                      {cta} <ArrowRight size={13} aria-hidden="true" />
                    </span>
                  </button>
                ))}
              </div>
            </section>

            {/* 3. ACTIVE CASES SNAPSHOT */}
            <section className="card" aria-labelledby="dash-cases-title">
              <div className="dash-panel-head">
                <div>
                  <h2 id="dash-cases-title" className="card__title" style={{ fontSize: '1.2rem' }}>
                    {data.user.role === 'lawyer' ? 'Your Case Queue' : 'Recent Legal Aid Requests'}
                  </h2>
                  <p className="field-hint">Click any case to view its timeline, messages &amp; evidence</p>
                </div>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => onNavigate('cases')}>
                  View All Cases
                </button>
              </div>

              {data.cases.length === 0 ? (
                <div className="empty-state" style={{ padding: 24 }}>
                  <Briefcase size={24} aria-hidden="true" />
                  <p>You have not submitted any legal aid requests yet.</p>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => onNavigate('request')}>
                    Submit Your First Request
                  </button>
                </div>
              ) : (
                <div style={{ display: 'grid', gap: 10 }}>
                  {data.cases.slice(0, 4).map((c) => (
                    <div key={c.id} className="dash-case-row">
                      <div style={{ display: 'grid', gap: 4 }}>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                          <span className="badge badge-navy" style={{ fontVariantNumeric: 'tabular-nums' }}>
                            {c.ref_code}
                          </span>
                          <StatusBadge status={c.status} />
                          <UrgencyBadge urgency={c.urgency} />
                        </div>
                        <strong style={{ color: 'var(--blue-950)', fontSize: '0.96rem' }}>{c.title}</strong>
                        <span className="field-hint">
                          {c.category} · {c.city}
                          {c.assigned_lawyer ? ` · Counsel: ${c.assigned_lawyer.name}` : ' · Pending assignment'}
                        </span>
                      </div>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSelectedCaseId(c.id)}>
                        Open Case
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Secondary Column: Legal Awareness + Nearby Clinics + Helplines */}
          <aside className="dash-side" aria-label="Legal awareness and local support">
            {/* 4. LEGAL AWARENESS */}
            <section className="card" aria-labelledby="dash-awareness-title">
              <div className="dash-panel-head" style={{ marginBottom: 4 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                  <span className="topic-tile__icon" aria-hidden="true" style={{ width: 36, height: 36 }}>
                    <BookOpen size={17} />
                  </span>
                  <div>
                    <h2 id="dash-awareness-title" className="card__title" style={{ fontSize: '1.1rem' }}>
                      Legal Awareness
                    </h2>
                    <p className="field-hint">{data.legal_awareness.total_guides} curated guides</p>
                  </div>
                </div>
                <button type="button" className="auth-inline-link" onClick={() => onNavigate('rights')}>
                  All →
                </button>
              </div>

              {data.legal_awareness.saved_guides.length > 0 && (
                <div style={{ display: 'grid', gap: 8 }}>
                  <div className="dash-mini-label">
                    <Bookmark size={12} aria-hidden="true" />
                    Saved by you ({data.legal_awareness.saved_guides.length})
                  </div>
                  {data.legal_awareness.saved_guides.map((g) => (
                    <div key={g.id} className="dash-guide-item">
                      <button type="button" className="dash-guide-item__btn" onClick={() => onOpenGuide(g.slug)}>
                        <span className="badge badge-brass">{g.category}</span>
                        <strong>{g.title}</strong>
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label={`Remove bookmark for ${g.title}`}
                        onClick={() => onToggleBookmark(g)}
                      >
                        <Bookmark size={14} fill="var(--primary)" color="var(--primary)" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div style={{ display: 'grid', gap: 8 }}>
                <div className="dash-mini-label">
                  <Sparkles size={12} aria-hidden="true" />
                  Recommended reading
                </div>
                {data.legal_awareness.recommended_guides.slice(0, 3).map((g) => (
                  <div key={g.id} className="dash-guide-item">
                    <button type="button" className="dash-guide-item__btn" onClick={() => onOpenGuide(g.slug)}>
                      <span className="field-hint">{g.category} · {g.read_minutes} min</span>
                      <strong>{g.title}</strong>
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Save ${g.title}`}
                      onClick={() => onToggleBookmark(g)}
                    >
                      <Bookmark size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </section>

            {/* Nearby Clinics */}
            <section className="card" aria-labelledby="dash-clinics-title">
              <div className="dash-panel-head" style={{ marginBottom: 4 }}>
                <h2 id="dash-clinics-title" className="card__title" style={{ fontSize: '1.08rem' }}>
                  {data.legal_services.matched_by_location ? `Clinics Near ${data.user.city || data.user.state}` : 'Verified Legal Aid Clinics'}
                </h2>
                <button type="button" className="auth-inline-link" onClick={() => onNavigate('directory')}>
                  More →
                </button>
              </div>
              <div style={{ display: 'grid', gap: 10 }}>
                {data.legal_services.nearby_clinics.map((c) => (
                  <div key={c.id} className="dash-clinic-item">
                    <span className="badge badge-info">{c.type}</span>
                    <strong style={{ color: 'var(--blue-950)', fontSize: '0.9rem' }}>{c.name}</strong>
                    <span className="field-hint">{c.city}, {c.state} · {c.hours}</span>
                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 2 }}>
                      <button
                        type="button"
                        className="auth-inline-link"
                        onClick={() => setSelectedOrgId(c.id)}
                      >
                        View Details
                      </button>
                      <a href={`tel:${c.phone}`} className="auth-inline-link">{c.phone}</a>
                      <button
                        type="button"
                        className="auth-inline-link"
                        onClick={() => onRequestAid('Housing & Tenancy', '', 'not_checked', c.id)}
                      >
                        Request referral
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Upcoming Camps */}
            <section className="card" aria-labelledby="dash-ws-title">
              <div className="dash-panel-head" style={{ marginBottom: 4 }}>
                <h2 id="dash-ws-title" className="card__title" style={{ fontSize: '1.08rem' }}>
                  Upcoming Camps
                </h2>
                <button type="button" className="auth-inline-link" onClick={() => onNavigate('workshops')}>
                  RSVP →
                </button>
              </div>
              <div style={{ display: 'grid', gap: 10 }}>
                {data.legal_services.upcoming_workshops.map((w) => (
                  <div key={w.id} className="dash-clinic-item">
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
                      <span className="badge badge-navy">{w.mode}</span>
                      {w.is_registered ? (
                        <span className="badge badge-success">
                          <CheckCircle2 size={11} aria-hidden="true" /> Reserved
                        </span>
                      ) : (
                        <span className="field-hint">{w.seats_left} seats left</span>
                      )}
                    </div>
                    <strong style={{ color: 'var(--blue-950)', fontSize: '0.9rem' }}>{w.title}</strong>
                    <span className="field-hint">{w.event_date} · {w.event_time}</span>
                  </div>
                ))}
              </div>
            </section>

            {/* Quick Helplines */}
            <section className="card dash-helplines-card" aria-labelledby="dash-hl-title">
              <h2 id="dash-hl-title" style={{ color: '#fff', fontSize: '1.06rem', display: 'flex', alignItems: 'center', gap: 7 }}>
                <PhoneCall size={17} aria-hidden="true" />
                24×7 Quick Helplines
              </h2>
              <div className="dash-hl-grid">
                {data.helplines.map((h) => (
                  <a key={h.number} href={`tel:${h.number}`} className="dash-hl-pill">
                    <span>{h.name.replace('National ', '').replace(' Free Legal Aid Helpline', ' Legal Aid')}</span>
                    <strong>{h.number}</strong>
                  </a>
                ))}
              </div>
            </section>
          </aside>
        </div>
      </section>

      <RequestDetailDialog
        requestId={selectedCaseId}
        onClose={() => setSelectedCaseId(null)}
        onUpdated={loadDashboard}
        notify={notify}
      />

      <OrganizationDetailDialog
        organizationId={selectedOrgId}
        onClose={() => setSelectedOrgId(null)}
        notify={notify}
        onRequestReferral={(org) =>
          onRequestAid('Housing & Tenancy', `Referral to ${org.name}`, 'not_checked', org.id)
        }
      />
    </>
  );
}
