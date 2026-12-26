import { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Info } from 'lucide-react';
import { apiRequest } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';

const FLAGS = [
  { key: 'woman_or_child', label: 'Woman or child (under 18)', note: 'Eligible under Section 12(c) regardless of income' },
  { key: 'sc_st', label: 'Scheduled Caste / Scheduled Tribe (SC/ST)', note: 'Eligible under Section 12(a)' },
  { key: 'person_with_disability', label: 'Person with disability', note: 'Eligible under Section 12(d)' },
  { key: 'industrial_workman', label: 'Industrial workman', note: 'Eligible under Section 12(f)' },
  { key: 'in_custody', label: 'Person in police or judicial custody', note: 'Eligible under Section 12(g)' },
  { key: 'victim_disaster_trafficking', label: 'Victim of trafficking, disaster, or mass violence', note: 'Eligible under Section 12(b)/(e)' },
  { key: 'bpl_card', label: 'Hold a Below Poverty Line (BPL) card', note: 'Supports income-based aid' },
  { key: 'senior_citizen', label: 'Senior citizen (60+)', note: 'May qualify under state-specific SLSA schemes' },
];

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

export default function EligibilityPage({ onRequestAid, onNavigate, notify }) {
  const { user } = useAuth();
  const [annualIncome, setAnnualIncome] = useState('180000');
  const [issueCategory, setIssueCategory] = useState('Housing & Tenancy');
  const [flags, setFlags] = useState([]);
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [busy, setBusy] = useState(false);

  const loadHistory = () => {
    if (!user) {
      setHistory([]);
      return;
    }
    apiRequest('/api/eligibility/history')
      .then((d) => setHistory(d.checks || []))
      .catch(() => setHistory([]));
  };

  useEffect(() => {
    loadHistory();
  }, [user]);

  const toggleFlag = (key) => {
    setFlags((prev) => (prev.includes(key) ? prev.filter((f) => f !== key) : [...prev, key]));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const data = await apiRequest('/api/eligibility/check', {
        method: 'POST',
        body: JSON.stringify({
          annual_income: Number(annualIncome) || 0,
          category_flags: flags,
          issue_category: issueCategory,
        }),
      });
      setResult(data);
      notify?.('Eligibility check completed and saved.', 'success');
      loadHistory();
    } catch (err) {
      notify?.(err.message || 'Could not evaluate eligibility right now.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <h1 className="page-hero__title">Free Legal Aid Eligibility Checker</h1>
          <p className="page-hero__sub">
            Estimate whether you qualify for free legal representation through NALSA / District Legal Services Authorities (Section 12, Legal Services Authorities Act, 1987).
          </p>
        </div>
      </section>

      <section className="section">
        <div className="container grid grid-2" style={{ alignItems: 'start' }}>
          <form className="card form-stack" onSubmit={handleSubmit} aria-labelledby="elig-form-heading">
            <h2 id="elig-form-heading" className="card__title serif" style={{ fontSize: '1.35rem' }}>
              Quick Self-Assessment
            </h2>

            <div className="field">
              <label htmlFor="elig-category">Type of legal issue</label>
              <select id="elig-category" value={issueCategory} onChange={(e) => setIssueCategory(e.target.value)}>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="elig-income">Approximate annual household income (₹)</label>
              <input
                id="elig-income"
                type="number"
                min="0"
                step="10000"
                value={annualIncome}
                onChange={(e) => setAnnualIncome(e.target.value)}
              />
              <span className="field-hint">
                Most states set free-aid caps between ₹1,00,000 and ₹3,00,000 per year (higher for High/Supreme Court matters).
              </span>
            </div>

            <fieldset>
              <legend>Do any of the following apply? (Optional)</legend>
              <div className="checkbox-grid" style={{ marginTop: 8 }}>
                {FLAGS.map((f) => (
                  <label key={f.key} className="check-tile">
                    <input
                      type="checkbox"
                      checked={flags.includes(f.key)}
                      onChange={() => toggleFlag(f.key)}
                    />
                    <span>
                      <strong style={{ display: 'block', fontSize: '0.88rem' }}>{f.label}</strong>
                      <span className="field-hint">{f.note}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <button type="submit" className="btn btn-primary btn-lg" disabled={busy}>
              {busy ? 'Evaluating...' : 'Check My Eligibility'}
            </button>
          </form>

          <div style={{ display: 'grid', gap: 18 }}>
            {result ? (
              <div className="card" role="region" aria-live="polite" aria-label="Eligibility assessment result">
                <div className={`alert ${result.is_eligible ? 'alert-success' : 'alert-warning'}`}>
                  {result.is_eligible ? (
                    <CheckCircle2 size={20} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
                  ) : (
                    <Info size={20} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
                  )}
                  <div>
                    <strong style={{ display: 'block', fontSize: '1.05rem' }}>
                      {result.is_eligible
                        ? 'Likely Eligible for Free Legal Aid'
                        : 'Verify Income Cap With Local DLSA'}
                    </strong>
                    <span>{result.next_step}</span>
                  </div>
                </div>

                <div>
                  <h3 style={{ fontSize: '0.96rem', marginBottom: 8 }}>Why we gave this result:</h3>
                  <ul className="clean-list" style={{ fontSize: '0.9rem' }}>
                    {result.reasons.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>

                <p className="field-hint">{result.disclaimer}</p>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                  <button
                    type="button"
                    className="btn btn-accent"
                    onClick={() =>
                      onRequestAid(result.issue_category, '', result.is_eligible ? 'eligible' : 'not_eligible')
                    }
                  >
                    Submit Legal Aid Request
                    <ArrowRight size={15} aria-hidden="true" />
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={() => onNavigate('directory')}>
                    Find Nearby Clinic
                  </button>
                </div>
              </div>
            ) : (
              <div className="card">
                <h2 className="card__title serif" style={{ fontSize: '1.25rem' }}>
                  What is Free Legal Aid?
                </h2>
                <p className="card__body">
                  Under Article 39A of the Constitution of India and the Legal Services Authorities Act, 1987, eligible citizens receive free advocates, court-fee waivers, drafting assistance, and Lok Adalat mediation.
                </p>
                <p className="card__body">
                  Complete the short form to receive an instant explanation stored in your account (when signed in) for faster intake triage.
                </p>
              </div>
            )}

            {history.length > 0 && (
              <div className="card">
                <h3 className="card__title" style={{ fontSize: '1rem' }}>Your Recent Saved Checks</h3>
                <div style={{ display: 'grid', gap: 8 }}>
                  {history.slice(0, 5).map((item) => (
                    <div
                      key={item.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: 8,
                        alignItems: 'center',
                        fontSize: '0.84rem',
                        padding: '8px 10px',
                        background: 'var(--surface-muted)',
                        borderRadius: 'var(--radius-xs)',
                      }}
                    >
                      <span>
                        <strong>{item.issue_category}</strong> · ₹{item.annual_income.toLocaleString('en-IN')}
                      </span>
                      <span className={`badge ${item.is_eligible ? 'badge-success' : 'badge-warning'}`}>
                        {item.is_eligible ? 'Eligible' : 'Verify'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
