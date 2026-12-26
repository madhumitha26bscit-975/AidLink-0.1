import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  CheckCircle2,
  Landmark,
  Lightbulb,
  PhoneCall,
  Scale,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { apiRequest } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';

function AwarenessTopicCard({ topic, onRequestAid }) {
  return (
    <article className="card awareness-card">
      <div className="card__top">
        <span className="badge badge-brass">{topic.badge_label}</span>
      </div>
      <h2 className="card__title" style={{ fontSize: '1.16rem' }}>{topic.title}</h2>
      <p className="card__body" style={{ fontSize: '0.94rem' }}>{topic.simple_summary}</p>

      <div className="awareness-example">
        <div className="awareness-example__head">
          <Lightbulb size={15} aria-hidden="true" />
          <strong>In everyday life</strong>
        </div>
        <p>{topic.everyday_example}</p>
      </div>

      {topic.key_points?.length > 0 && (
        <div>
          <h3 style={{ fontSize: '0.84rem', textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--blue-700)', marginBottom: 6 }}>
            Key points to remember
          </h3>
          <ul className="clean-list" style={{ fontSize: '0.88rem' }}>
            {topic.key_points.map((pt, i) => (
              <li key={i}>{pt}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="awareness-why">
        <CheckCircle2 size={15} color="var(--success)" style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
        <span><strong>Why it matters:</strong> {topic.why_it_matters}</span>
      </div>

      <div className="card__footer">
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => onRequestAid('Housing & Tenancy', `Question about: ${topic.title}`)}
        >
          Ask for Legal Aid <ArrowRight size={13} aria-hidden="true" />
        </button>
      </div>
    </article>
  );
}

export default function RightsPage({ initialCategory = 'All', onOpenGuide, onToggleBookmark, onRequestAid, refreshKey }) {
  const { user } = useAuth();
  const [tab, setTab] = useState(initialCategory && initialCategory !== 'All' ? 'guides' : 'fundamental');
  const [awareness, setAwareness] = useState({
    fundamental_rights: [],
    citizens_rights: [],
    essential_laws: [],
    totals: { fundamental_rights: 0, citizens_rights: 0, essential_laws: 0 },
  });
  const [awarenessQ, setAwarenessQ] = useState('');

  const [guides, setGuides] = useState([]);
  const [categories, setCategories] = useState([]);
  const [helplines, setHelplines] = useState([]);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState(initialCategory || 'All');
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (initialCategory && initialCategory !== 'All') {
      setCategory(initialCategory);
      setTab('guides');
    }
  }, [initialCategory]);

  // Fetch plain-language Fundamental Rights, Citizens' Rights & Essential Laws
  useEffect(() => {
    const qs = awarenessQ.trim() ? `?q=${encodeURIComponent(awarenessQ.trim())}` : '';
    apiRequest(`/api/guides/awareness${qs}`)
      .then((data) => setAwareness(data))
      .catch(() => {});
  }, [awarenessQ]);

  // Fetch practical action guides + helplines
  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (category && category !== 'All') params.set('category', category);
    if (bookmarkedOnly && user) params.set('bookmarked', '1');

    Promise.all([
      apiRequest(`/api/guides?${params.toString()}`),
      apiRequest('/api/guides/helplines'),
    ])
      .then(([gData, hData]) => {
        if (!active) return;
        setGuides(gData.guides || []);
        setCategories(gData.categories || []);
        setHelplines(hData.helplines || []);
      })
      .catch(() => {
        if (active) setGuides([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [q, category, bookmarkedOnly, user, refreshKey]);

  const activeTopics =
    tab === 'fundamental'
      ? awareness.fundamental_rights
      : tab === 'citizens'
        ? awareness.citizens_rights
        : awareness.essential_laws;

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <span className="eyebrow" style={{ marginBottom: 10 }}>
            <BookOpen size={14} aria-hidden="true" />
            Legal Awareness in Simple Language
          </span>
          <h1 className="page-hero__title">Fundamental Rights, Citizens’ Rights &amp; Laws</h1>
          <p className="page-hero__sub">
            Understand India’s Constitution, everyday citizen protections, and major laws explained in clear, simple English with real-life examples and action steps.
          </p>

          <div className="awareness-pillar-strip">
            <button type="button" className={`pillar-btn${tab === 'fundamental' ? ' is-active' : ''}`} onClick={() => setTab('fundamental')}>
              <Landmark size={18} aria-hidden="true" />
              <span>
                <strong>Fundamental Rights</strong>
                <small>{awareness.totals.fundamental_rights} constitutional pillars</small>
              </span>
            </button>
            <button type="button" className={`pillar-btn${tab === 'citizens' ? ' is-active' : ''}`} onClick={() => setTab('citizens')}>
              <ShieldCheck size={18} aria-hidden="true" />
              <span>
                <strong>Citizens’ Rights</strong>
                <small>{awareness.totals.citizens_rights} everyday protections</small>
              </span>
            </button>
            <button type="button" className={`pillar-btn${tab === 'laws' ? ' is-active' : ''}`} onClick={() => setTab('laws')}>
              <Scale size={18} aria-hidden="true" />
              <span>
                <strong>Essential Laws</strong>
                <small>{awareness.totals.essential_laws} major acts made simple</small>
              </span>
            </button>
            <button type="button" className={`pillar-btn${tab === 'guides' ? ' is-active' : ''}`} onClick={() => setTab('guides')}>
              <BookOpen size={18} aria-hidden="true" />
              <span>
                <strong>Action Guides &amp; Helplines</strong>
                <small>{guides.length} step-by-step guides</small>
              </span>
            </button>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          {tab !== 'guides' ? (
            <>
              <search>
                <div className="filter-bar">
                  <div className="filter-field" style={{ flex: '2 1 280px' }}>
                    <label htmlFor="awareness-search" className="field-label">
                      Search rights or laws in simple words
                    </label>
                    <input
                      id="awareness-search"
                      type="search"
                      placeholder="Try equality, privacy, arrest, RTI, salary, consumer, elderly..."
                      value={awarenessQ}
                      onChange={(e) => setAwarenessQ(e.target.value)}
                    />
                  </div>
                  {awarenessQ && (
                    <button type="button" className="btn btn-ghost" onClick={() => setAwarenessQ('')}>
                      Clear
                    </button>
                  )}
                </div>
              </search>

              <div className="alert alert-info" style={{ marginBottom: 22 }}>
                <Lightbulb size={18} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
                <span>
                  {tab === 'fundamental' && (
                    <><strong>Fundamental Rights (Part III of the Constitution)</strong> are basic protections guaranteed to people in India. Courts can directly enforce them if violated.</>
                  )}
                  {tab === 'citizens' && (
                    <><strong>Citizens’ Rights</strong> cover practical protections you use in daily life — at work, at a police station, while shopping, online, and when dealing with government offices.</>
                  )}
                  {tab === 'laws' && (
                    <><strong>Essential Laws Explained Simply</strong> breaks down important Indian Acts into plain language — what each law covers, an everyday example, and why it matters to you.</>
                  )}
                </span>
              </div>

              {activeTopics.length === 0 ? (
                <div className="empty-state">
                  <Search size={28} aria-hidden="true" />
                  <p>No topics matched “{awarenessQ}” in this tab.</p>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setAwarenessQ('')}>
                    Show all topics
                  </button>
                </div>
              ) : (
                <div className="grid grid-2">
                  {activeTopics.map((topic) => (
                    <AwarenessTopicCard key={topic.id} topic={topic} onRequestAid={onRequestAid} />
                  ))}
                </div>
              )}
            </>
          ) : (
            <>
              <search>
                <div className="filter-bar">
                  <div className="filter-field" style={{ flex: '2 1 260px' }}>
                    <label htmlFor="rights-search" className="field-label">Search action guides</label>
                    <input
                      id="rights-search"
                      type="search"
                      placeholder="Try deposit, salary, FIR, RTI, refund..."
                      value={q}
                      onChange={(e) => setQ(e.target.value)}
                    />
                  </div>
                  <div className="filter-field">
                    <label htmlFor="rights-cat" className="field-label">Category</label>
                    <select id="rights-cat" value={category} onChange={(e) => setCategory(e.target.value)}>
                      <option value="All">All categories</option>
                      {categories.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  {user && (
                    <button
                      type="button"
                      className={`btn ${bookmarkedOnly ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => setBookmarkedOnly((b) => !b)}
                    >
                      <Bookmark size={15} fill={bookmarkedOnly ? 'currentColor' : 'none'} aria-hidden="true" />
                      Saved Only
                    </button>
                  )}
                  {(q || category !== 'All' || bookmarkedOnly) && (
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={() => {
                        setQ('');
                        setCategory('All');
                        setBookmarkedOnly(false);
                      }}
                    >
                      Reset
                    </button>
                  )}
                </div>
              </search>

              {loading ? (
                <p className="field-hint">Loading rights guides...</p>
              ) : guides.length === 0 ? (
                <div className="empty-state">
                  <Search size={28} aria-hidden="true" />
                  <p>No rights guides matched your current filters.</p>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      setQ('');
                      setCategory('All');
                      setBookmarkedOnly(false);
                    }}
                  >
                    Show all guides
                  </button>
                </div>
              ) : (
                <div className="grid grid-2">
                  {guides.map((g) => (
                    <article key={g.id} className="card card--interactive">
                      <div className="card__top">
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                          <span className="badge badge-brass">{g.category}</span>
                          <span className="badge badge-navy">
                            <BookOpen size={12} aria-hidden="true" />
                            {g.read_minutes} min
                          </span>
                        </div>
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label={g.is_bookmarked ? `Remove bookmark for ${g.title}` : `Save ${g.title}`}
                          aria-pressed={g.is_bookmarked}
                          onClick={() => onToggleBookmark(g)}
                        >
                          <Bookmark size={16} fill={g.is_bookmarked ? 'var(--primary)' : 'none'} color={g.is_bookmarked ? 'var(--primary)' : 'currentColor'} />
                        </button>
                      </div>
                      <h2 className="card__title">{g.title}</h2>
                      <p className="card__body">{g.summary}</p>
                      <div className="meta-row">
                        <span>{g.key_rights?.length || 0} key rights</span>
                        <span>{g.action_steps?.length || 0} action steps</span>
                        <span>{g.laws?.length || 0} laws cited</span>
                      </div>
                      <div className="card__footer">
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => onOpenGuide(g.slug)}>
                          Read Full Guide
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => onRequestAid(g.category, `Help regarding: ${g.title}`)}
                        >
                          Request Aid <ArrowRight size={14} aria-hidden="true" />
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}

              {helplines.length > 0 && (
                <div style={{ marginTop: 42 }}>
                  <h2 className="section__title" style={{ marginBottom: 14 }}>All Emergency &amp; Civic Helplines</h2>
                  <div className="table-wrap">
                    <table>
                      <caption>Verified Pan-India Reference Helpline Numbers</caption>
                      <thead>
                        <tr>
                          <th scope="col">Service</th>
                          <th scope="col">Number</th>
                          <th scope="col">Category</th>
                          <th scope="col">Hours</th>
                          <th scope="col">What it covers</th>
                        </tr>
                      </thead>
                      <tbody>
                        {helplines.map((h) => (
                          <tr key={h.id}>
                            <td><strong>{h.name}</strong></td>
                            <td>
                              <a href={`tel:${h.number}`} className="badge badge-danger" style={{ textDecoration: 'none' }}>
                                <PhoneCall size={11} aria-hidden="true" />
                                {h.number}
                              </a>
                            </td>
                            <td>{h.category}</td>
                            <td style={{ whiteSpace: 'nowrap' }}>{h.availability}</td>
                            <td>{h.description}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </section>
    </>
  );
}
