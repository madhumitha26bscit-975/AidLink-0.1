import { useEffect, useState } from 'react';
import {
  Award,
  Building2,
  CheckCircle2,
  Clock,
  ExternalLink,
  Globe,
  HeartHandshake,
  Landmark,
  Mail,
  MapPin,
  Phone,
  Scale,
  Search,
} from 'lucide-react';
import { apiRequest } from '../api.js';
import OrganizationDetailDialog from '../components/OrganizationDetailDialog.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const ORG_META = {
  legal_aid_center: { label: 'Legal Aid Center', badge: 'badge-navy' },
  ngo: { label: 'NGO', badge: 'badge-success' },
  legal_service_org: { label: 'Legal Service Org', badge: 'badge-info' },
};

export default function DirectoryPage({ initialFilters, onRequestAid, notify }) {
  const { user } = useAuth();
  const [section, setSection] = useState('all'); // 'all' | 'legal_aid_center' | 'ngo' | 'legal_service_org' | 'lawyers'
  const [selectedOrgId, setSelectedOrgId] = useState(null);
  const [organizations, setOrganizations] = useState([]);
  const [counts, setCounts] = useState({ all: 0, legal_aid_center: 0, ngo: 0, legal_service_org: 0 });
  const [lawyers, setLawyers] = useState([]);
  const [locations, setLocations] = useState([]);
  const [categories, setCategories] = useState([]);

  const [q, setQ] = useState(initialFilters?.q || '');
  const [location, setLocation] = useState(initialFilters?.location || '');
  const [category, setCategory] = useState(initialFilters?.category || 'All');
  const [language, setLanguage] = useState('All');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (initialFilters) {
      if (initialFilters.location !== undefined) setLocation(initialFilters.location);
      if (initialFilters.category !== undefined) setCategory(initialFilters.category || 'All');
      if (initialFilters.q !== undefined) setQ(initialFilters.q);
    }
  }, [initialFilters]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (location.trim()) params.set('location', location.trim());
    if (category && category !== 'All') params.set('category', category);
    if (language !== 'All') params.set('language', language);
    if (['legal_aid_center', 'ngo', 'legal_service_org'].includes(section)) {
      params.set('org_category', section);
    }

    apiRequest(`/api/directory/search?${params.toString()}`)
      .then((data) => {
        if (!active) return;
        setOrganizations(data.organizations || []);
        setLawyers(data.lawyers || []);
        if (data.category_counts) setCounts(data.category_counts);
        setLocations(data.available_locations || []);
        setCategories(data.service_categories || []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [section, q, location, category, language]);

  const isLawyersView = section === 'lawyers';
  const hasFilters = Boolean(q.trim() || location.trim() || category !== 'All' || language !== 'All');

  const resetFilters = () => {
    setQ('');
    setLocation('');
    setCategory('All');
    setLanguage('All');
  };

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <span className="eyebrow" style={{ marginBottom: 10 }}>
            <Building2 size={14} aria-hidden="true" />
            Verified Legal Support Network
          </span>
          <h1 className="page-hero__title">Find Legal Aid Services</h1>
          <p className="page-hero__sub">
            Search <strong>Legal Aid Centers</strong>, rights-focused <strong>NGOs</strong>, statutory <strong>Legal Service Organisations</strong> (NALSA/SLSA/DLSA), and pro-bono advocates by <strong>location</strong> and <strong>service category</strong>.
          </p>

          <search>
            <div className="dir-search-panel">
              <div className="filter-field" style={{ flex: '1.3 1 220px' }}>
                <label htmlFor="dir-location" className="field-label">
                  <MapPin size={13} style={{ verticalAlign: '-2px', marginRight: 4, color: 'var(--blue-600)' }} aria-hidden="true" />
                  Location (City or State)
                </label>
                <input
                  id="dir-location"
                  list="aidlink-locations"
                  type="search"
                  placeholder="e.g., Bengaluru, Mumbai, Kerala..."
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                />
                <datalist id="aidlink-locations">
                  {locations.map((loc) => (
                    <option key={loc} value={loc} />
                  ))}
                </datalist>
              </div>

              <div className="filter-field" style={{ flex: '1.3 1 230px' }}>
                <label htmlFor="dir-category" className="field-label">
                  <Scale size={13} style={{ verticalAlign: '-2px', marginRight: 4, color: 'var(--blue-600)' }} aria-hidden="true" />
                  Service Category
                </label>
                <select id="dir-category" value={category} onChange={(e) => setCategory(e.target.value)}>
                  <option value="All">All service categories</option>
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>

              <div className="filter-field" style={{ flex: '1.2 1 190px' }}>
                <label htmlFor="dir-search" className="field-label">Keyword</label>
                <input
                  id="dir-search"
                  type="search"
                  placeholder="NGO, DLSA, bail, RTI..."
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                />
              </div>

              <div className="filter-field" style={{ flex: '0.9 1 150px' }}>
                <label htmlFor="dir-lang" className="field-label">Language</label>
                <select id="dir-lang" value={language} onChange={(e) => setLanguage(e.target.value)}>
                  <option value="All">Any language</option>
                  {['English', 'Hindi', 'Tamil', 'Kannada', 'Marathi', 'Telugu', 'Bengali', 'Urdu', 'Malayalam', 'Gujarati', 'Rajasthani'].map((l) => (
                    <option key={l} value={l}>{l}</option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                {user?.city && location.toLowerCase() !== user.city.toLowerCase() && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ minHeight: 44 }}
                    onClick={() => setLocation(user.city)}
                  >
                    <MapPin size={15} aria-hidden="true" />
                    Near {user.city}
                  </button>
                )}
                {hasFilters && (
                  <button type="button" className="btn btn-ghost" style={{ minHeight: 44 }} onClick={resetFilters}>
                    Reset
                  </button>
                )}
              </div>
            </div>
          </search>

          <div className="awareness-pillar-strip" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))' }}>
            <button type="button" className={`pillar-btn${section === 'all' ? ' is-active' : ''}`} onClick={() => setSection('all')}>
              <Building2 size={18} aria-hidden="true" />
              <span>
                <strong>All Organisations</strong>
                <small>{counts.all} matched</small>
              </span>
            </button>
            <button type="button" className={`pillar-btn${section === 'legal_aid_center' ? ' is-active' : ''}`} onClick={() => setSection('legal_aid_center')}>
              <Scale size={18} aria-hidden="true" />
              <span>
                <strong>Legal Aid Centers</strong>
                <small>{counts.legal_aid_center} matched</small>
              </span>
            </button>
            <button type="button" className={`pillar-btn${section === 'ngo' ? ' is-active' : ''}`} onClick={() => setSection('ngo')}>
              <HeartHandshake size={18} aria-hidden="true" />
              <span>
                <strong>NGOs &amp; Trusts</strong>
                <small>{counts.ngo} matched</small>
              </span>
            </button>
            <button type="button" className={`pillar-btn${section === 'legal_service_org' ? ' is-active' : ''}`} onClick={() => setSection('legal_service_org')}>
              <Landmark size={18} aria-hidden="true" />
              <span>
                <strong>Legal Service Orgs</strong>
                <small>{counts.legal_service_org} matched</small>
              </span>
            </button>
            <button type="button" className={`pillar-btn${section === 'lawyers' ? ' is-active' : ''}`} onClick={() => setSection('lawyers')}>
              <Award size={18} aria-hidden="true" />
              <span>
                <strong>Pro-Bono Advocates</strong>
                <small>{lawyers.length} matched</small>
              </span>
            </button>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          {hasFilters && !loading && (
            <div className="alert alert-info" style={{ marginBottom: 20, justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
              <span>
                Showing <strong>{organizations.length}</strong> organisation(s) and <strong>{lawyers.length}</strong> pro-bono advocate(s)
                {location.trim() ? <> in <strong>“{location.trim()}”</strong></> : ''}
                {category !== 'All' ? <> for <strong>{category}</strong></> : ''}.
              </span>
              <button type="button" className="auth-inline-link" onClick={resetFilters}>
                Clear search
              </button>
            </div>
          )}

          {loading ? (
            <p className="field-hint">Searching legal aid services...</p>
          ) : !isLawyersView ? (
            organizations.length === 0 ? (
              <div className="empty-state">
                <Search size={28} aria-hidden="true" />
                <p>No legal aid organisations matched your location and category filter.</p>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={resetFilters}>
                    Show all listings
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => onRequestAid(category !== 'All' ? category : 'Housing & Tenancy', 'Need legal aid referral')}
                  >
                    Submit Request for Auto-Matching
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-2">
                {organizations.map((c) => {
                  const meta = ORG_META[c.org_category] || ORG_META.legal_aid_center;
                  return (
                    <article key={c.id} className="card card--interactive">
                      <div className="card__top">
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                          <span className={`badge ${meta.badge}`}>{meta.label}</span>
                          <span className="badge badge-brass">{c.type}</span>
                        </div>
                        {c.verified && (
                          <span className="badge badge-success">
                            <CheckCircle2 size={12} aria-hidden="true" />
                            Verified
                          </span>
                        )}
                      </div>
                      <h2 className="card__title">{c.name}</h2>
                      <div style={{ display: 'grid', gap: 5, fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
                        <span style={{ display: 'flex', gap: 6, alignItems: 'flex-start' }}>
                          <MapPin size={15} style={{ flexShrink: 0, marginTop: 3, color: 'var(--blue-600)' }} aria-hidden="true" />
                          <span>{c.address}</span>
                        </span>
                        <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                          <Clock size={15} style={{ color: 'var(--blue-600)' }} aria-hidden="true" />
                          {c.hours}
                        </span>
                        <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                          <Phone size={15} style={{ color: 'var(--blue-600)' }} aria-hidden="true" />
                          <a href={`tel:${c.phone}`}>{c.phone}</a>
                        </span>
                        {c.email && (
                          <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                            <Mail size={15} style={{ color: 'var(--blue-600)' }} aria-hidden="true" />
                            {c.email}
                          </span>
                        )}
                        {c.website && (
                          <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                            <ExternalLink size={15} style={{ color: 'var(--blue-600)' }} aria-hidden="true" />
                            <a href={c.website} target="_blank" rel="noopener noreferrer">{c.website}</a>
                          </span>
                        )}
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                        {c.services?.map((s) => (
                          <span key={s} className="badge badge-navy">{s}</span>
                        ))}
                      </div>
                      <div className="meta-row">
                        <span><Globe size={13} aria-hidden="true" /> {c.languages?.join(', ')}</span>
                      </div>
                      <div className="card__footer">
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setSelectedOrgId(c.id)}
                        >
                          View Full Details
                        </button>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => onRequestAid(category !== 'All' ? category : 'Housing & Tenancy', `Referral to ${c.name}`, 'not_checked', c.id)}
                        >
                          Request Referral
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )
          ) : lawyers.length === 0 ? (
            <div className="empty-state">
              <Search size={28} aria-hidden="true" />
              <p>No pro-bono advocates matched your location and category filter.</p>
              <button type="button" className="btn btn-secondary btn-sm" onClick={resetFilters}>
                Show all advocates
              </button>
            </div>
          ) : (
            <div className="grid grid-2">
              {lawyers.map((l) => (
                <article key={l.id} className="card card--interactive">
                  <div className="card__top">
                    <span className="badge badge-brass">{l.specialty}</span>
                    {l.pro_bono_available ? (
                      <span className="badge badge-success">Pro-Bono Available</span>
                    ) : (
                      <span className="badge badge-warning">Waitlist</span>
                    )}
                  </div>
                  <h2 className="card__title">{l.name}</h2>
                  <div className="meta-row">
                    <span><Award size={13} aria-hidden="true" /> {l.experience_years} yrs exp</span>
                    <span><MapPin size={13} aria-hidden="true" /> {l.city}, {l.state}</span>
                    <span>Bar ID: {l.bar_id}</span>
                  </div>
                  <p className="card__body">{l.bio}</p>
                  <div className="meta-row">
                    <span><Globe size={13} aria-hidden="true" /> {l.languages?.join(', ')}</span>
                    <span>{l.cases_helped} matters assisted</span>
                  </div>
                  <div className="card__footer">
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => onRequestAid(l.specialty, `Consultation request with ${l.name}`, 'not_checked', null, l.id)}
                    >
                      Request Consultation
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      <OrganizationDetailDialog
        organizationId={selectedOrgId}
        onClose={() => setSelectedOrgId(null)}
        notify={notify}
        onRequestReferral={(org) =>
          onRequestAid(category !== 'All' ? category : 'Housing & Tenancy', `Referral to ${org.name}`, 'not_checked', org.id)
        }
      />
    </>
  );
}
