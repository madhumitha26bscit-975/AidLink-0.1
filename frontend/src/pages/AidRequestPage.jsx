import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  FileText,
  Lock,
  Paperclip,
  ShieldAlert,
  Upload,
  X,
} from 'lucide-react';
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

const QUICK_PROBLEMS = [
  { category: 'Housing & Tenancy', label: 'Deposit withheld' },
  { category: 'Workplace & Wages', label: 'Unpaid salary' },
  { category: 'Consumer Rights', label: 'Refund refused' },
  { category: 'Cyber & Online Fraud', label: 'UPI / online scam' },
  { category: 'Family & Domestic Safety', label: 'Protection order help' },
  { category: 'Arrest, Police & Bail', label: 'Police / bail rights' },
];

export default function AidRequestPage({ prefill, onSubmitted, onNavigate, notify }) {
  const { user } = useAuth();
  const [clinics, setClinics] = useState([]);
  const [lawyers, setLawyers] = useState([]);
  const [submittedRef, setSubmittedRef] = useState(null);
  const [attachment, setAttachment] = useState(null);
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
    Promise.all([
      apiRequest('/api/directory/clinics').catch(() => ({ clinics: [] })),
      apiRequest('/api/directory/lawyers').catch(() => ({ lawyers: [] })),
    ]).then(([cData, lData]) => {
      setClinics(cData.clinics || []);
      setLawyers(lData.lawyers || []);
    });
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

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError('Attachment must be 5 MB or smaller.');
      e.target.value = '';
      return;
    }
    setError('');
    setAttachment(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (form.applicant_name.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (form.title.trim().length < 6) {
      setError('Please write a short headline summarizing your problem (at least 6 characters).');
      return;
    }
    if (form.description.trim().length < 20) {
      setError('Please describe your legal problem in at least 20 characters.');
      return;
    }
    if (!form.consent) {
      setError('Please confirm the confidentiality & informational disclaimer checkbox.');
      return;
    }

    setBusy(true);
    try {
      let res;
      if (attachment) {
        const fd = new FormData();
        Object.entries(form).forEach(([k, v]) => {
          if (k === 'consent') return;
          if (v !== '' && v !== null && v !== undefined) {
            fd.append(k, String(v));
          }
        });
        fd.append('file', attachment);
        res = await apiRequest('/api/requests', {
          method: 'POST',
          body: fd,
        });
      } else {
        res = await apiRequest('/api/requests', {
          method: 'POST',
          body: JSON.stringify({
            ...form,
            preferred_clinic_id: form.preferred_clinic_id ? Number(form.preferred_clinic_id) : null,
            preferred_lawyer_id: form.preferred_lawyer_id ? Number(form.preferred_lawyer_id) : null,
          }),
        });
      }

      setSubmittedRef(res.request);
      setAttachment(null);
      notify(`Legal assistance request submitted (${res.request.ref_code})`, 'success');
      onSubmitted?.(res.request);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const copyRef = async () => {
    try {
      await navigator.clipboard.writeText(submittedRef.ref_code);
      notify('Reference code copied to clipboard.', 'success');
    } catch {
      notify('Could not copy automatically — please note down the reference number.', 'info');
    }
  };

  if (submittedRef) {
    return (
      <section className="section">
        <div className="container" style={{ maxWidth: 680 }}>
          <div className="card" style={{ padding: 30, gap: 18 }}>
            <div className="alert alert-success">
              <CheckCircle2 size={22} aria-hidden="true" />
              <div>
                <strong style={{ display: 'block', fontSize: '1.1rem' }}>
                  Legal Assistance Request Submitted
                </strong>
                <span>Save your tracking code below to check updates or message your assigned legal aid coordinator.</span>
              </div>
            </div>

            <div style={{ background: 'var(--blue-50)', padding: 20, borderRadius: 'var(--radius-md)', border: '1px solid var(--blue-200)', textAlign: 'center' }}>
              <div className="field-hint" style={{ color: 'var(--blue-700)', fontWeight: 600 }}>Your Case Reference Number</div>
              <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--blue-950)', fontVariantNumeric: 'tabular-nums', marginBlock: '6px' }}>
                {submittedRef.ref_code}
              </div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={copyRef}>
                <Copy size={14} aria-hidden="true" /> Copy Reference Code
              </button>
              <div style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)', marginTop: 10 }}>
                <strong>{submittedRef.title}</strong> · {submittedRef.category}
                {submittedRef.attachments?.length > 0 && (
                  <> · <Paperclip size={12} style={{ verticalAlign: '-2px' }} aria-hidden="true" /> {submittedRef.attachments.length} file attached</>
                )}
              </div>
            </div>

            <p className="card__body">
              Use your reference code and email (<strong>{submittedRef.applicant_email}</strong>) anytime on the <strong>Case Tracker</strong> page to check progress. Sign in to exchange confidential messages and upload additional documents.
            </p>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <button type="button" className="btn btn-primary" onClick={() => onNavigate('cases')}>
                Track My Request
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setSubmittedRef(null);
                  setForm((prev) => ({ ...prev, title: '', description: '', consent: false }));
                }}
              >
                Submit Another Problem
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
          <span className="eyebrow" style={{ marginBottom: 10 }}>
            <FileText size={14} aria-hidden="true" />
            Confidential Legal Intake
          </span>
          <h1 className="page-hero__title">Legal Assistance Request Form</h1>
          <p className="page-hero__sub">
            Tell us about your legal problem in plain language. You can submit with or without an account — we’ll assign a unique reference number immediately for tracking and legal aid triage.
          </p>
        </div>
      </section>

      <section className="section">
        <div className="container" style={{ maxWidth: 880 }}>
          <div className="alert alert-warning" style={{ marginBottom: 20 }}>
            <ShieldAlert size={18} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
            <span>
              <strong>Immediate danger, arrest, or active financial fraud?</strong> Call <strong>112</strong> (Emergency), <strong>181</strong> (Women Helpline), or <strong>1930</strong> (Cyber Crime Fraud) immediately before submitting this form.
            </span>
          </div>

          <form className="card form-stack" onSubmit={handleSubmit} aria-labelledby="aid-intake-heading">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <h2 id="aid-intake-heading" className="card__title" style={{ fontSize: '1.35rem' }}>
                Submit Your Legal Problem
              </h2>
              <span className="badge badge-success">
                <Lock size={12} aria-hidden="true" />
                Confidential &amp; Free
              </span>
            </div>

            <div>
              <span className="field-hint" style={{ display: 'block', marginBottom: 6 }}>Common legal issues (quick select):</span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {QUICK_PROBLEMS.map((qp) => (
                  <button
                    key={qp.label}
                    type="button"
                    className={`chip-btn${form.category === qp.category ? ' is-active' : ''}`}
                    onClick={() => setForm((prev) => ({ ...prev, category: qp.category }))}
                  >
                    {qp.label}
                  </button>
                ))}
              </div>
            </div>

            {error && <div className="alert alert-danger" role="alert">{error}</div>}

            {/* Step 1: Contact Details */}
            <fieldset>
              <legend>1. Your Contact &amp; Location Details</legend>
              <div className="form-grid-2" style={{ marginTop: 10 }}>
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
                  <label htmlFor="req-phone">Mobile number (optional)</label>
                  <input
                    id="req-phone"
                    type="tel"
                    inputMode="tel"
                    placeholder="+91 98765 43210"
                    value={form.applicant_phone}
                    onChange={(e) => setForm({ ...form, applicant_phone: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label htmlFor="req-lang">Preferred language</label>
                  <select id="req-lang" value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value })}>
                    {['English', 'Hindi', 'Tamil', 'Kannada', 'Marathi', 'Telugu', 'Bengali', 'Urdu', 'Malayalam', 'Gujarati'].map((l) => (
                      <option key={l} value={l}>{l}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="req-city">City / District <span aria-hidden="true">*</span></label>
                  <input id="req-city" required value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor="req-state">State <span aria-hidden="true">*</span></label>
                  <input id="req-state" required value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} />
                </div>
              </div>
            </fieldset>

            {/* Step 2: Legal Problem Details */}
            <fieldset>
              <legend>2. Describe Your Legal Problem</legend>
              <div className="form-stack" style={{ marginTop: 10 }}>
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
                      <option value="normal">Normal (general advice / notice drafting)</option>
                      <option value="high">High (deadline or hearing within 7 days)</option>
                      <option value="urgent">Urgent (eviction, arrest, safety threat)</option>
                    </select>
                  </div>
                </div>

                <div className="form-grid-2">
                  <div className="field">
                    <label htmlFor="req-clinic">Preferred legal organisation (optional)</label>
                    <select
                      id="req-clinic"
                      value={form.preferred_clinic_id}
                      onChange={(e) => setForm({ ...form, preferred_clinic_id: e.target.value })}
                    >
                      <option value="">Auto-match by my city &amp; issue</option>
                      {clinics.map((c) => (
                        <option key={c.id} value={String(c.id)}>
                          {c.name} ({c.city})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor="req-lawyer">Preferred pro-bono advocate (optional)</label>
                    <select
                      id="req-lawyer"
                      value={form.preferred_lawyer_id}
                      onChange={(e) => setForm({ ...form, preferred_lawyer_id: e.target.value })}
                    >
                      <option value="">No preference (assign available)</option>
                      {lawyers.map((l) => (
                        <option key={l.id} value={String(l.id)}>
                          {l.name} — {l.specialty} ({l.city})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="field">
                  <label htmlFor="req-title">Short problem headline <span aria-hidden="true">*</span></label>
                  <input
                    id="req-title"
                    required
                    minLength={6}
                    maxLength={180}
                    placeholder="e.g., Security deposit of ₹45,000 withheld after moving out"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                  />
                </div>

                <div className="field">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <label htmlFor="req-desc">Describe what happened <span aria-hidden="true">*</span></label>
                    <span className="field-hint">{form.description.length} / 4000</span>
                  </div>
                  <textarea
                    id="req-desc"
                    required
                    minLength={20}
                    maxLength={4000}
                    rows={5}
                    placeholder="Include key dates, names of involved offices/companies, steps already taken, and what help you need. Never share passwords, PINs, or OTPs."
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                  />
                </div>

                <div className="field">
                  <span className="field-label">Supporting document or photo (optional)</span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
                    <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                      <Upload size={14} aria-hidden="true" />
                      {attachment ? 'Replace File' : 'Attach Evidence'}
                      <input
                        type="file"
                        accept=".pdf,.png,.jpg,.jpeg,.webp,.txt"
                        className="visually-hidden"
                        onChange={handleFileChange}
                      />
                    </label>
                    {attachment ? (
                      <span className="badge badge-info" style={{ padding: '6px 10px' }}>
                        <Paperclip size={12} aria-hidden="true" />
                        {attachment.name} ({Math.max(1, Math.round(attachment.size / 1024))} KB)
                        <button
                          type="button"
                          onClick={() => setAttachment(null)}
                          aria-label="Remove attached file"
                          style={{ background: 'none', border: 0, cursor: 'pointer', display: 'grid', padding: 0, marginLeft: 4, color: 'inherit' }}
                        >
                          <X size={13} />
                        </button>
                      </span>
                    ) : (
                      <span className="field-hint">Notice, receipt, agreement, or screenshot (PDF, PNG, JPG, WEBP, TXT — max 5 MB).</span>
                    )}
                  </div>
                </div>
              </div>
            </fieldset>

            {/* Step 3: Consent */}
            <label className="check-tile">
              <input
                type="checkbox"
                checked={form.consent}
                onChange={(e) => setForm({ ...form, consent: e.target.checked })}
                required
              />
              <span style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
                I understand that submitting this request does not create an attorney-client relationship until a legal aid provider accepts my case, and I agree to AidLink storing these details confidentially to coordinate legal assistance.
              </span>
            </label>

            <div style={{ display: 'flex', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 10 }}>
              <button type="button" className="btn btn-secondary" onClick={() => onNavigate('eligibility')}>
                Check Free-Aid Eligibility
              </button>
              <button type="submit" className="btn btn-primary btn-lg" disabled={busy}>
                {busy ? 'Submitting Request...' : 'Submit Legal Assistance Request'}
              </button>
            </div>
          </form>
        </div>
      </section>
    </>
  );
}
