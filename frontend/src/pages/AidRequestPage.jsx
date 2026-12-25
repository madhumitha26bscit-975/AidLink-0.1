import { useEffect, useState } from 'react';
import { CheckCircle2, Lock, ShieldAlert } from 'lucide-react';
import { apiRequest } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';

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

export default function AidRequestPage({ prefill, onSubmitted, onNavigate, notify }) {
  const { user } = useAuth();
  const [clinics, setClinics] = useState([]);
  const [submittedRef, setSubmittedRef] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    applicant_name: user?.name || '',
    applicant_email: user?.email || '',
    applicant_phone: user?.phone || '',
    city: user?.city || '',
    state: user?.state || '',
    language: user?.preferred_language || 'English',
    category: prefill?.category || 'Housing & Tenancy',
    urgency: 'normal',
    title: prefill?.title || '',
    description: '',
    eligibility_flag: prefill?.eligibility_flag || 'not_checked',
    preferred_clinic_id: prefill?.preferred_clinic_id ? String(prefill.preferred_clinic_id) : '',
    preferred_lawyer_id: prefill?.preferred_lawyer_id ? String(prefill.preferred_lawyer_id) : '',
    consent: false,
  });

  useEffect(() => {
    apiRequest('/api/directory/clinics')
      .then((d) => setClinics(d.clinics || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (user) {
      setForm((prev) => ({
        ...prev,
        applicant_name: prev.applicant_name || user.name || '',
        applicant_email: prev.applicant_email || user.email || '',
        applicant_phone: prev.applicant_phone || user.phone || '',
        city: prev.city || user.city || '',
        state: prev.state || user.state || '',
        language: prev.language || user.preferred_language || 'English',
      }));
    }
  }, [user]);

  useEffect(() => {
    if (prefill) {
      setForm((prev) => ({
        ...prev,
        category: prefill.category || prev.category,
        title: prefill.title || prev.title,
        eligibility_flag: prefill.eligibility_flag || prev.eligibility_flag,
        preferred_clinic_id: prefill.preferred_clinic_id ? String(prefill.preferred_clinic_id) : prev.preferred_clinic_id,
        preferred_lawyer_id: prefill.preferred_lawyer_id ? String(prefill.preferred_lawyer_id) : prev.preferred_lawyer_id,
      }));
    }
  }, [prefill]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.consent) {
      setError('Please confirm the confidentiality & informational disclaimer checkbox.');
      return;
    }
    setBusy(true);
    try {
      const payload = {
        ...form,
        preferred_clinic_id: form.preferred_clinic_id ? Number(form.preferred_clinic_id) : null,
        preferred_lawyer_id: form.preferred_lawyer_id ? Number(form.preferred_lawyer_id) : null,
      };
      const res = await apiRequest('/api/requests', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setSubmittedRef(res.request);
      notify(`Request submitted (${res.request.ref_code})`, 'success');
      onSubmitted?.(res.request);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (submittedRef) {
    return (
      <section className="section">
        <div className="container" style={{ maxWidth: 680 }}>
          <div className="card" style={{ padding: 28 }}>
            <div className="alert alert-success">
              <CheckCircle2 size={22} aria-hidden="true" />
              <div>
                <strong style={{ display: 'block', fontSize: '1.1rem' }}>
                  Legal Aid Request Received
                </strong>
                <span>Save your tracking code below to check updates anytime.</span>
              </div>
            </div>
            <div style={{ background: 'var(--surface-muted)', padding: 18, borderRadius: 'var(--radius-sm)', border: '1px solid var(--line)', textAlign: 'center' }}>
              <div className="field-hint">Reference Number</div>
              <div className="serif" style={{ fontSize: '2rem', fontWeight: 700, color: 'var(--navy)', fontVariantNumeric: 'tabular-nums' }}>
                {submittedRef.ref_code}
              </div>
              <div style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)', marginTop: 4 }}>
                {submittedRef.title} · {submittedRef.category}
              </div>
            </div>
            <p className="card__body">
              A legal aid coordinator or pro-bono advocate will review your request. Sign in with <strong>{submittedRef.applicant_email}</strong> to exchange messages and upload supporting documents.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <button type="button" className="btn btn-primary" onClick={() => onNavigate('cases')}>
                Go to My Cases &amp; Lookup
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => setSubmittedRef(null)}>
                Submit Another Request
              </button>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <h1 className="page-hero__title">Request Legal Aid</h1>
          <p className="page-hero__sub">
            Share a concise summary of your situation. You do not need an account to submit — we’ll generate a private tracking reference code immediately.
          </p>
        </div>
      </section>

      <section className="section">
        <div className="container" style={{ maxWidth: 840 }}>
          <div className="alert alert-warning" style={{ marginBottom: 20 }}>
            <ShieldAlert size={18} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
            <span>
              <strong>In immediate danger or active online fraud?</strong> Do not wait for a portal reply — call <strong>112</strong> (Emergency), <strong>181</strong> (Women Helpline), or <strong>1930</strong> (Cyber Fraud) immediately.
            </span>
          </div>

          <form className="card form-stack" onSubmit={handleSubmit} aria-labelledby="aid-intake-heading">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <h2 id="aid-intake-heading" className="card__title serif" style={{ fontSize: '1.35rem' }}>
                Confidential Intake Form
              </h2>
              <span className="badge badge-success">
                <Lock size={12} aria-hidden="true" />
                Stored securely in AidLink DB
              </span>
            </div>

            {error && <div className="alert alert-danger" role="alert">{error}</div>}

            <div className="form-grid-2">
              <div className="field">
                <label htmlFor="req-name">Full name <span aria-hidden="true">*</span></label>
                <input
                  id="req-name"
                  required
                  value={form.applicant_name}
                  onChange={(e) => setForm({ ...form, applicant_name: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="req-email">Email address <span aria-hidden="true">*</span></label>
                <input
                  id="req-email"
                  type="email"
                  required
                  value={form.applicant_email}
                  onChange={(e) => setForm({ ...form, applicant_email: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="req-phone">Phone number (optional)</label>
                <input
                  id="req-phone"
                  type="tel"
                  value={form.applicant_phone}
                  onChange={(e) => setForm({ ...form, applicant_phone: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="req-lang">Preferred language</label>
                <select id="req-lang" value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value })}>
                  {['English', 'Hindi', 'Tamil', 'Kannada', 'Marathi', 'Telugu', 'Bengali', 'Urdu', 'Malayalam'].map((l) => (
                    <option key={l} value={l}>{l}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="req-city">City <span aria-hidden="true">*</span></label>
                <input id="req-city" required value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
              </div>
              <div className="field">
                <label htmlFor="req-state">State <span aria-hidden="true">*</span></label>
                <input id="req-state" required value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} />
              </div>
            </div>

            <div className="form-grid-2">
              <div className="field">
                <label htmlFor="req-cat">Legal issue category <span aria-hidden="true">*</span></label>
                <select id="req-cat" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="req-urgency">Urgency level</label>
                <select id="req-urgency" value={form.urgency} onChange={(e) => setForm({ ...form, urgency: e.target.value })}>
                  <option value="normal">Normal (general advice / notice help)</option>
                  <option value="high">High (deadline or hearing within 7 days)</option>
                  <option value="urgent">Urgent (eviction, arrest, safety threat)</option>
                </select>
              </div>
            </div>

            <div className="field">
              <label htmlFor="req-clinic">Preferred legal clinic (optional)</label>
              <select
                id="req-clinic"
                value={form.preferred_clinic_id}
                onChange={(e) => setForm({ ...form, preferred_clinic_id: e.target.value })}
              >
                <option value="">Auto-match based on my city &amp; category</option>
                {clinics.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.name} ({c.city})
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="req-title">Short issue headline <span aria-hidden="true">*</span></label>
              <input
                id="req-title"
                required
                minLength={6}
                placeholder="e.g., Security deposit withheld after moving out"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </div>

            <div className="field">
              <label htmlFor="req-desc">Describe what happened <span aria-hidden="true">*</span></label>
              <textarea
                id="req-desc"
                required
                minLength={20}
                placeholder="Include approximate dates, what steps you already took, and what help you need (do not paste passwords or OTPs)."
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>

            <label className="check-tile">
              <input
                type="checkbox"
                checked={form.consent}
                onChange={(e) => setForm({ ...form, consent: e.target.checked })}
                required
              />
              <span style={{ fontSize: '0.88rem' }}>
                I understand that submitting this form does not create an attorney-client relationship until a legal aid provider accepts my request, and I agree to AidLink storing these details solely for legal aid triage.
              </span>
            </label>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn btn-secondary" onClick={() => onNavigate('eligibility')}>
                Check Free-Aid Eligibility
              </button>
              <button type="submit" className="btn btn-accent btn-lg" disabled={busy}>
                {busy ? 'Submitting...' : 'Submit Legal Aid Request'}
              </button>
            </div>
          </form>
        </div>
      </section>
    </>
  );
}
