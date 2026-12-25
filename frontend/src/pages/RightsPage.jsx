import { useEffect, useState } from 'react';
import { ArrowRight, Bookmark, BookOpen, PhoneCall, Search } from 'lucide-react';
import { apiRequest } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function RightsPage({ initialCategory = 'All', onOpenGuide, onToggleBookmark, onRequestAid, refreshKey }) {
  const { user } = useAuth();
  const [guides, setGuides] = useState([]);
  const [categories, setCategories] = useState([]);
  const [helplines, setHelplines] = useState([]);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState(initialCategory || 'All');
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setCategory(initialCategory || 'All');
  }, [initialCategory]);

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

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <h1 className="page-hero__title">Know Your Rights Library</h1>
          <p className="page-hero__sub">
            Plain-language guides covering housing, workplace wages, domestic safety, consumer refunds, cyber fraud, police arrest safeguards, RTI, and senior/disability rights.
          </p>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <search>
            <div className="filter-bar">
              <div className="filter-field" style={{ flex: '2 1 260px' }}>
                <label htmlFor="rights-search" className="field-label">Search guides</label>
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
                      <Bookmark size={16} fill={g.is_bookmarked ? 'var(--brass)' : 'none'} color={g.is_bookmarked ? 'var(--brass)' : 'currentColor'} />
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
        </div>
      </section>
    </>
  );
}
