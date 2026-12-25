import { useEffect, useState } from 'react';
import { Award, Building2, CheckCircle2, Clock, Globe, Mail, MapPin, Phone, Scale } from 'lucide-react';
import { apiRequest } from '../api.js';

export default function DirectoryPage({ onRequestAid }) {
  const [tab, setTab] = useState('clinics');
  const [clinics, setClinics] = useState([]);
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
    if (tab === 'lawyers' && specialty !== 'All') params.set('specialty', specialty);

    Promise.all([
      apiRequest(`/api/directory/clinics?${params.toString()}`),
      apiRequest(`/api/directory/lawyers?${params.toString()}`),
    ])
      .then(([cData, lData]) => {
        setClinics(cData.clinics || []);
        setLawyers(lData.lawyers || []);
        const allCities = [...new Set([...(cData.cities || []), ...(lData.cities || [])])].sort();
        setCities(allCities);
        setSpecialties(lData.specialties || []);
      })
      .finally(() => setLoading(false));
  }, [tab, q, city, specialty, language]);

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <h1 className="page-hero__title">Legal Aid Clinics &amp; Pro-Bono Counsel</h1>
          <p className="page-hero__sub">
            Locate District Legal Services Authorities, university legal clinics, NGO helpdesks, and pro-bono advocates filtered by city, specialty, and spoken language.
          </p>
          <p className="field-hint" style={{ marginTop: 8 }}>
            Note: Directory records below are sample/reference entries seeded in AidLink’s database for demonstration.
          </p>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="tabs" role="tablist" aria-label="Directory view">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'clinics'}
              className={`tab-btn${tab === 'clinics' ? ' is-active' : ''}`}
              onClick={() => setTab('clinics')}
            >
              <Building2 size={15} style={{ marginRight: 6, verticalAlign: '-2px' }} aria-hidden="true" />
              Legal Aid Clinics ({clinics.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'lawyers'}
              className={`tab-btn${tab === 'lawyers' ? ' is-active' : ''}`}
              onClick={() => setTab('lawyers')}
            >
              <Scale size={15} style={{ marginRight: 6, verticalAlign: '-2px' }} aria-hidden="true" />
              Pro-Bono Advocates ({lawyers.length})
            </button>
          </div>

          <search>
            <div className="filter-bar">
              <div className="filter-field" style={{ flex: '2 1 220px' }}>
                <label htmlFor="dir-search" className="field-label">Search</label>
                <input
                  id="dir-search"
                  type="search"
                  placeholder="Name, service, or city..."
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
              {tab === 'lawyers' && (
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
                  {['English', 'Hindi', 'Tamil', 'Kannada', 'Marathi', 'Telugu', 'Bengali', 'Urdu'].map((l) => (
                    <option key={l} value={l}>{l}</option>
                  ))}
                </select>
              </div>
            </div>
          </search>

          {loading ? (
            <p className="field-hint">Loading directory...</p>
          ) : tab === 'clinics' ? (
            <div className="grid grid-2">
              {clinics.map((c) => (
                <article key={c.id} className="card">
                  <div className="card__top">
                    <span className="badge badge-navy">{c.type}</span>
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
                      <MapPin size={15} style={{ flexShrink: 0, marginTop: 3 }} aria-hidden="true" />
                      {c.address}
                    </span>
                    <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      <Clock size={15} aria-hidden="true" />
                      {c.hours}
                    </span>
                    <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      <Phone size={15} aria-hidden="true" />
                      <a href={`tel:${c.phone}`}>{c.phone}</a>
                    </span>
                    {c.email && (
                      <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        <Mail size={15} aria-hidden="true" />
                        {c.email}
                      </span>
                    )}
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                    {c.services?.map((s) => (
                      <span key={s} className="badge badge-brass">{s}</span>
                    ))}
                  </div>
                  <div className="meta-row">
                    <span><Globe size={13} aria-hidden="true" /> {c.languages?.join(', ')}</span>
                  </div>
                  <div className="card__footer">
                    <button
                      type="button"
                      className="btn btn-accent btn-sm"
                      onClick={() => onRequestAid('Housing & Tenancy', '', 'not_checked', c.id)}
                    >
                      Request Referral Here
                    </button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="grid grid-2">
              {lawyers.map((l) => (
                <article key={l.id} className="card">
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
                      className="btn btn-accent btn-sm"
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
