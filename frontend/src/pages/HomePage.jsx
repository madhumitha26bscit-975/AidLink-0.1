import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  Building2,
  CheckCircle2,
  CheckSquare,
  FileText,
  Home,
  MapPin,
  PhoneCall,
  Scale,
  Search,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Users,
} from 'lucide-react';
import { apiRequest } from '../api.js';
import TriageAssistant from '../components/TriageAssistant.jsx';

const TOPIC_TILES = [
  { category: 'Housing & Tenancy', icon: Home, desc: 'Security deposits, eviction notice & rent receipts' },
  { category: 'Workplace & Wages', icon: Briefcase, desc: 'Unpaid salary, termination & POSH safeguards' },
  { category: 'Family & Domestic Safety', icon: ShieldCheck, desc: 'Protection orders, residence & emergency aid' },
  { category: 'Consumer Rights', icon: ShoppingBag, desc: 'Defective goods, warranties & refund claims' },
  { category: 'Cyber & Online Fraud', icon: Smartphone, desc: 'UPI scams, phishing & 1930 golden-hour steps' },
  { category: 'Arrest, Police & Bail', icon: Scale, desc: 'Article 22 safeguards, arrest memo & free counsel' },
];

export default function HomePage({ onNavigate, onOpenGuide, onRequestAid, onSearchDirectory }) {
  const [stats, setStats] = useState(null);
  const [featuredGuides, setFeaturedGuides] = useState([]);
  const [helplines, setHelplines] = useState([]);
  const [searchLoc, setSearchLoc] = useState('');
  const [searchCat, setSearchCat] = useState('All');
  const [locations, setLocations] = useState([]);
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    Promise.all([
      apiRequest('/api/directory/stats').catch(() => null),
      apiRequest('/api/guides?featured=1').catch(() => ({ guides: [] })),
      apiRequest('/api/guides/helplines').catch(() => ({ helplines: [] })),
      apiRequest('/api/directory/search').catch(() => ({ available_locations: [], service_categories: [] })),
    ]).then(([s, g, h, d]) => {
      if (s) setStats(s);
      setFeaturedGuides((g?.guides || []).slice(0, 4));
      setHelplines((h?.helplines || []).slice(0, 4));
      setLocations(d?.available_locations || []);
      setCategories(d?.service_categories || []);
    });
  }, []);

  return (
    <>
      <section className="hero">
        <div className="container">
          <div className="hero__grid">
            <div>
              <span className="eyebrow">
                <Scale size={14} aria-hidden="true" />
                Free Legal Awareness &amp; Aid Platform
              </span>
              <h1 className="hero__title">
                Know your rights.{' '}
                <span className="hero__title-accent">Reach free legal help</span>{' '}
                faster.
              </h1>
              <p className="hero__subtitle">
                AidLink simplifies Indian laws into clear steps, checks your free legal aid eligibility under NALSA rules, drafts formal notices, and connects you with verified clinics and pro-bono advocates.
              </p>
              <div className="hero__cta">
                <button type="button" className="btn btn-primary btn-lg" onClick={() => onNavigate('request')}>
                  Request Free Legal Aid
                  <ArrowRight size={18} aria-hidden="true" />
                </button>
                <button type="button" className="btn btn-secondary btn-lg" onClick={() => onNavigate('eligibility')}>
                  Check Eligibility
                </button>
              </div>
              <div className="trust-note">
                <span><CheckCircle2 size={16} color="var(--blue-600)" aria-hidden="true" /> Plain-language guides</span>
                <span><CheckCircle2 size={16} color="var(--blue-600)" aria-hidden="true" /> Confidential intake</span>
                <span><CheckCircle2 size={16} color="var(--blue-600)" aria-hidden="true" /> Free notice templates</span>
              </div>

              {stats && (
                <div className="stats-strip" aria-label="AidLink platform overview">
                  <div className="stat-card">
                    <div className="stat-card__value">{stats.guides}</div>
                    <div className="stat-card__label">Rights Guides</div>
                  </div>
                  <div className="stat-card">
                    <div className="stat-card__value">{stats.clinics}</div>
                    <div className="stat-card__label">Legal Aid Clinics</div>
                  </div>
                  <div className="stat-card">
                    <div className="stat-card__value">{stats.lawyers}</div>
                    <div className="stat-card__label">Pro-Bono Counsel</div>
                  </div>
                  <div className="stat-card">
                    <div className="stat-card__value">{stats.workshops}</div>
                    <div className="stat-card__label">Awareness Camps</div>
                  </div>
                </div>
              )}
            </div>

            <TriageAssistant onOpenGuide={onOpenGuide} onRequestAid={onRequestAid} />
          </div>

          <div className="quick-launch" aria-label="Quick actions">
            <button type="button" className="quick-launch__card" onClick={() => onNavigate('rights')}>
              <span className="quick-launch__icon" aria-hidden="true"><BookOpen size={20} /></span>
              <span>
                <span className="quick-launch__title">Rights Library</span>
                <span className="quick-launch__sub">Step-by-step legal guides</span>
              </span>
            </button>
            <button type="button" className="quick-launch__card" onClick={() => onNavigate('eligibility')}>
              <span className="quick-launch__icon" aria-hidden="true"><CheckSquare size={20} /></span>
              <span>
                <span className="quick-launch__title">Eligibility Check</span>
                <span className="quick-launch__sub">Free aid in 60 seconds</span>
              </span>
            </button>
            <button type="button" className="quick-launch__card" onClick={() => onNavigate('templates')}>
              <span className="quick-launch__icon" aria-hidden="true"><FileText size={20} /></span>
              <span>
                <span className="quick-launch__title">Draft a Notice</span>
                <span className="quick-launch__sub">RTI, rent, wage &amp; consumer</span>
              </span>
            </button>
            <button type="button" className="quick-launch__card" onClick={() => onNavigate('cases')}>
              <span className="quick-launch__icon" aria-hidden="true"><Briefcase size={20} /></span>
              <span>
                <span className="quick-launch__title">Track My Case</span>
                <span className="quick-launch__sub">Status &amp; counsel messages</span>
              </span>
            </button>
          </div>

          <search>
            <form
              className="dir-search-panel"
              style={{ marginTop: 18 }}
              onSubmit={(e) => {
                e.preventDefault();
                onSearchDirectory?.({ location: searchLoc.trim(), category: searchCat });
              }}
              aria-label="Find legal aid by location and service category"
            >
              <div className="filter-field" style={{ flex: '1.3 1 210px' }}>
                <label htmlFor="home-aid-loc" className="field-label">
                  <MapPin size={13} style={{ verticalAlign: '-2px', marginRight: 4, color: 'var(--blue-600)' }} aria-hidden="true" />
                  Search by City or State
                </label>
                <input
                  id="home-aid-loc"
                  list="home-aid-locations"
                  type="search"
                  placeholder="Bengaluru, Mumbai, Delhi, Kerala..."
                  value={searchLoc}
                  onChange={(e) => setSearchLoc(e.target.value)}
                />
                <datalist id="home-aid-locations">
                  {locations.map((loc) => (
                    <option key={loc} value={loc} />
                  ))}
                </datalist>
              </div>
              <div className="filter-field" style={{ flex: '1.3 1 220px' }}>
                <label htmlFor="home-aid-cat" className="field-label">
                  <Scale size={13} style={{ verticalAlign: '-2px', marginRight: 4, color: 'var(--blue-600)' }} aria-hidden="true" />
                  Service Category
                </label>
                <select id="home-aid-cat" value={searchCat} onChange={(e) => setSearchCat(e.target.value)}>
                  <option value="All">All legal aid services</option>
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>
              <button type="submit" className="btn btn-primary" style={{ minHeight: 44 }}>
                <Search size={16} aria-hidden="true" />
                Find Legal Aid
              </button>
            </form>
          </search>
        </div>
      </section>

      <section className="section section--white">
        <div className="container">
          <div className="section__header">
            <div>
              <h2 className="section__title">Browse by Legal Issue</h2>
              <p className="section__lead">
                Jump straight to plain-language protections, required documents, and step-by-step remedies.
              </p>
            </div>
            <button type="button" className="btn btn-secondary" onClick={() => onNavigate('rights')}>
              All Rights Guides
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-3">
            {TOPIC_TILES.map(({ category, icon: Icon, desc }) => (
              <button
                key={category}
                type="button"
                className="topic-tile"
                onClick={() => onNavigate('rights', { category })}
              >
                <span className="topic-tile__icon" aria-hidden="true">
                  <Icon size={21} />
                </span>
                <div>
                  <div className="topic-tile__title">{category}</div>
                  <div className="topic-tile__meta">{desc}</div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="section section--alt">
        <div className="container">
          <div className="section__header">
            <div>
              <h2 className="section__title">Featured Legal Awareness Guides</h2>
              <p className="section__lead">
                Curated summaries referencing key statutes, evidence checklists, and official helplines.
              </p>
            </div>
          </div>

          <div className="grid grid-2">
            {featuredGuides.map((g) => (
              <article key={g.id} className="card card--interactive">
                <div className="card__top">
                  <span className="badge badge-brass">{g.category}</span>
                  <span className="badge badge-navy">
                    <BookOpen size={12} aria-hidden="true" />
                    {g.read_minutes} min
                  </span>
                </div>
                <h3 className="card__title">{g.title}</h3>
                <p className="card__body">{g.summary}</p>
                <div className="card__footer">
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => onOpenGuide(g.slug)}>
                    Read Guide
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
        </div>
      </section>

      <section className="section section--white">
        <div className="container">
          <div className="section__header">
            <div>
              <h2 className="section__title">How AidLink Supports You</h2>
              <p className="section__lead">
                From first awareness question to structured legal aid coordination — all free for citizens.
              </p>
            </div>
          </div>

          <div className="grid grid-3">
            <div className="card card--interactive">
              <div className="topic-tile__icon" aria-hidden="true"><FileText size={20} /></div>
              <h3 className="card__title">Document Notice Builder</h3>
              <p className="card__body">
                Generate formatted RTI requests, security deposit notices, unpaid salary demands, and POSH complaints in seconds.
              </p>
              <div className="card__footer">
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => onNavigate('templates')}>
                  Open Templates
                </button>
              </div>
            </div>

            <div className="card card--interactive">
              <div className="topic-tile__icon" aria-hidden="true"><Building2 size={20} /></div>
              <h3 className="card__title">Clinics &amp; Pro-Bono Counsel</h3>
              <p className="card__body">
                Filter District Legal Services Authorities, university clinics, NGOs, and verified pro-bono advocates by city and language.
              </p>
              <div className="card__footer">
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => onNavigate('directory')}>
                  Browse Directory
                </button>
              </div>
            </div>

            <div className="card card--interactive">
              <div className="topic-tile__icon" aria-hidden="true"><Users size={20} /></div>
              <h3 className="card__title">Trackable Aid Requests</h3>
              <p className="card__body">
                Submit a confidential intake, receive a tracking code, attach evidence safely, and message assigned counsel directly.
              </p>
              <div className="card__footer">
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => onNavigate('cases')}>
                  Track a Case
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {helplines.length > 0 && (
        <section className="section section--alt">
          <div className="container">
            <div className="section__header">
              <div>
                <h2 className="section__title">National Toll-Free Helplines</h2>
                <p className="section__lead">Key public support numbers available across India.</p>
              </div>
              <button type="button" className="btn btn-secondary" onClick={() => onNavigate('rights')}>
                All Helplines
                <ArrowRight size={15} aria-hidden="true" />
              </button>
            </div>
            <div className="grid grid-4">
              {helplines.map((h) => (
                <div key={h.id} className="card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <span className="badge badge-navy">
                      <PhoneCall size={11} aria-hidden="true" />
                      {h.number}
                    </span>
                    <span style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>{h.availability}</span>
                  </div>
                  <h3 className="card__title" style={{ fontSize: '1rem' }}>{h.name}</h3>
                  <p className="card__body" style={{ fontSize: '0.84rem' }}>{h.description}</p>
                  <div className="card__footer">
                    <a href={`tel:${h.number}`} className="btn btn-primary btn-sm">Call {h.number}</a>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="section section--white">
        <div className="container">
          <div className="cta-banner">
            <div>
              <h2>Ready to get clear guidance on your legal issue?</h2>
              <p>
                Submit a confidential legal aid request without needing an account, or locate a verified free clinic in your city.
              </p>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <button type="button" className="btn btn-white btn-lg" onClick={() => onNavigate('request')}>
                Request Free Aid
                <ArrowRight size={17} aria-hidden="true" />
              </button>
              <button type="button" className="btn btn-outline-white btn-lg" onClick={() => onNavigate('directory')}>
                Find a Clinic
              </button>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
