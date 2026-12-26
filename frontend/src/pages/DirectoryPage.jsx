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

const ORG_META = {
  legal_aid_center: { label: 'Legal Aid Center', badge: 'badge-navy' },
  ngo: { label: 'NGO', badge: 'badge-success' },
  legal_service_org: { label: 'Legal Service Org', badge: 'badge-info' },
};

export default function DirectoryPage({ onRequestAid }) {
  const [section, setSection] = useState('all'); // 'all' | 'legal_aid_center' | 'ngo' | 'legal_service_org' | 'lawyers'
  const [clinics, setClinics] = useState([]);
  const [counts, setCounts] = useState({ all: 0, legal_aid_center: 0, ngo: 0, legal_service_org: 0 });
  const [lawyers, setLawyers] = useState([]);
  const [cities, setCities] = useState([]);
  const [specialties, setSpecialties] = useState([]);

  const [q, setQ] = useState('');
  const [city, setCity] = useState('All');
  const [specialty, setSpecialty] = useState('All');
  const [language, setLanguage] = useState('All');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (city !== 'All') params.set('city', city);
    if (language !== 'All') params.set('language', language);

    const clinicParams = new URLSearchParams(params);
    if (['legal_aid_center', 'ngo', 'legal_service_org'].includes(section)) {
      clinicParams.set('org_category', section);
    }

    const lawyerParams = new URLSearchParams(params);
    if (specialty !== 'All') lawyerParams.set('specialty', specialty);

    Promise.all([
      apiRequest(`/api/directory/clinics?${clinicParams.toString()}`),
      apiRequest(`/api/directory/lawyers?${lawyerParams.toString()}`),
    ])
      .then(([cData, lData]) => {
        setClinics(cData.clinics || []);
        if (cData.category_counts) setCounts(cData.category_counts);
        setLawyers(lData.lawyers || []);
        const allCities = [...new Set([...(cData.cities || []), ...(lData.cities || [])])].sort();
        setCities(allCities);
        setSpecialties(lData.specialties || []);
      })
      .finally(() => setLoading(false));
  }, [section, q, city, specialty, language]);

  const isLawyersView = section === 'lawyers';
  const hasFilters = q || city !== 'All' || language !== 'All' || (isLawyersView && specialty !== 'All');

  const resetFilters = () => {
    setQ('');
    setCity('All');
    setSpecialty('All');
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
          <h1 className="page-hero__title">Legal Aid Directory</h1>
          <p className="page-hero__sub">
            Connect with free <strong>Legal Aid Centers</strong>, rights-focused <strong>NGOs</strong>, statutory <strong>Legal Service Organisations</strong> (NALSA/SLSA/DLSA), and pro-bono advocates across India.
          </p>
          <p className="field-hint" style={{ marginTop: 6 }}>
            Note: Directory entries are sample/reference records stored in AidLink’s SQLite database for demonstration. Public helpline 15100 is live pan-India.
          </p>

          <div className="awareness-pillar-strip" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))' }}>
            <button type="button" className={`pillar-btn${section === 'all' ? ' is-active' : ''}`} onClick={() => setSection('all')}>
              <Building2 size={18} aria-hidden="true" />
              <span>
                <strong>All Organisations</strong>
                <small>{counts.all} listed bodies</small>
              </span>
            </button>
            <button type="button" className={`pillar-btn${section === 'legal_aid_center' ? ' is-active' : ''}`} onClick={() => setSection('legal_aid_center')}>
              <Scale size={18} aria-hidden="true" />
              <span>
                <strong>Legal Aid Centers</strong>
                <small>{counts.legal_aid_center} clinics &amp; centers</small>
              </span>
            </button>
            <button type="button" className={`pillar-btn${section === 'ngo' ? ' is-active' : ''}`} onClick={() => setSection('ngo')}>
              <HeartHandshake size={18} aria-hidden="true" />
              <span>
                <strong>NGOs &amp; Trusts</strong>
                <small>{counts.ngo} non-profit organisations</small>
              </span>
            </button>
            <button type="button" className={`pillar-btn${section === 'legal_service_org' ? ' is-active' : ''}`} onClick={() => setSection('legal_service_org')}>
              <Landmark size={18} aria-hidden="true" />
              <span>
                <strong>Legal Service Orgs</strong>
                <small>{counts.legal_service_org} NALSA / SLSA / DLSA</small>
              </span>
            </button>
            <button type="button" className={`pillar-btn${section === 'lawyers' ? ' is-active' : ''}`} onClick={() => setSection('lawyers')}>
              <Award size={18} aria-hidden="true" />
              <span>
                <strong>Pro-Bono Advocates</strong>
                <small>{lawyers.length} verified counsel</small>
              </span>
            </button>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <search>
            <div className="filter-bar">
              <div className="filter-field" style={{ flex: '2 1 240px' }}>
                <label htmlFor="dir-search" className="field-label">Search directory</label>
                <input
                  id="dir-search"
                  type="search"
                  placeholder="Name, service, NGO, DLSA, or city..."
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                />
              </div>
              <div className="filter-field">
                <label htmlFor="dir-city" className="field-label">City</label>
                <select id="dir-city" value={city} onChange={(e) => setCity(e.target.value)}>
                  <option value="All">All cities</option>
                  {cities.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              {isLawyersView && (
                <div className="filter-field">
                  <label htmlFor="dir-spec" className="field-label">Specialty</label>
                  <select id="dir-spec" value={specialty} onChange={(e) => setSpecialty(e.target.value)}>
                    <option value="All">All specialties</option>
                    {specialties.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              )}
              <div className="filter-field">
                <label htmlFor="dir-lang" className="field-label">Language</label>
                <select id="dir-lang" value={language} onChange={(e) => setLanguage(e.target.value)}>
                  <option value="All">Any language</option>
                  {['English', 'Hindi', 'Tamil', 'Kannada', 'Marathi', 'Telugu', 'Bengali', 'Urdu', 'Malayalam', 'Gujarati', 'Rajasthani'].map((l) => (
                    <option key={l} value={l}>{l}</option>
                  ))}
                </select>
              </div>
              {hasFilters && (
                <button type="button" className="btn btn-ghost" onClick={resetFilters}>
                  Reset
                </button>
              )}
            </div>
          </search>

          {loading ? (
            <p className="field-hint">Loading legal aid directory...</p>
          ) : !isLawyersView ? (
            clinics.length === 0 ? (
              <div className="empty-state">
                <Search size={28} aria-hidden="true" />
                <p>No organisations matched your filters.</p>
                <button type="button" className="btn btn-secondary btn-sm" onClick={resetFilters}>
                  Show all listings
                </button>
              </div>
            ) : (
              <div className="grid grid-2">
                {clinics.map((c) => {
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
                        <a href={`tel:${c.phone}`} className="btn btn-secondary btn-sm">
                          <Phone size={13} aria-hidden="true" /> Call Now
                        </a>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => onRequestAid('Housing & Tenancy', `Referral to ${c.name}`, 'not_checked', c.id)}
                        >
                          Request Referral Here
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
              <p>No pro-bono advocates matched your filters.</p>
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
    </>
  );
}
