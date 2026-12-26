import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Eye,
  EyeOff,
  Lock,
  Mail,
  MapPin,
  Phone,
  Scale,
  ShieldCheck,
  User,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

const PASSWORD_RULES = [
  { key: 'len', label: 'At least 8 characters', test: (p) => p.length >= 8 },
  { key: 'upper', label: 'One uppercase letter (A–Z)', test: (p) => /[A-Z]/.test(p) },
  { key: 'lower', label: 'One lowercase letter (a–z)', test: (p) => /[a-z]/.test(p) },
  { key: 'num', label: 'One number (0–9)', test: (p) => /[0-9]/.test(p) },
  { key: 'spec', label: 'One special character (!@#$...)', test: (p) => /[^A-Za-z0-9]/.test(p) },
];

function PasswordStrengthMeter({ password }) {
  const passed = useMemo(
    () => PASSWORD_RULES.filter((r) => r.test(password)).length,
    [password]
  );
  const label =
    passed <= 1 ? 'Weak' : passed <= 3 ? 'Fair' : passed === 4 ? 'Good' : 'Strong';
  const color =
    passed <= 1
      ? 'var(--danger)'
      : passed <= 3
        ? 'var(--warning)'
        : passed === 4
          ? 'var(--blue-500)'
          : 'var(--success)';

  if (!password) return null;

  return (
    <div className="pw-meter" aria-live="polite">
      <div className="pw-meter__head">
        <span>Password strength</span>
        <strong style={{ color }}>{label}</strong>
      </div>
      <div className="pw-meter__bars" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((i) => (
          <span
            key={i}
            className="pw-meter__bar"
            style={{ background: i <= passed ? color : 'var(--line)' }}
          />
        ))}
      </div>
      <ul className="pw-rules">
        {PASSWORD_RULES.map((rule) => {
          const ok = rule.test(password);
          return (
            <li key={rule.key} className={ok ? 'is-ok' : ''}>
              {ok ? <CheckCircle2 size={13} aria-hidden="true" /> : <Circle size={13} aria-hidden="true" />}
              <span>{rule.label}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default function RegisterPage({ onSuccess, onGoLogin, onBack }) {
  const { register } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [capsLock, setCapsLock] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    city: '',
    state: '',
    password: '',
    confirmPassword: '',
    agreed: false,
  });

  const handleCapsCheck = (e) => {
    if (typeof e.getModifierState === 'function') {
      setCapsLock(e.getModifierState('CapsLock'));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (form.name.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }

    const phoneDigits = form.phone.replace(/\D/g, '');
    if (phoneDigits.length < 10 || phoneDigits.length > 15) {
      setError('Please enter a valid mobile number (10 to 15 digits).');
      return;
    }

    if (form.city.trim().length < 2) {
      setError('Please enter your location (city, town, or district).');
      return;
    }

    const unmet = PASSWORD_RULES.find((r) => !r.test(form.password));
    if (unmet) {
      setError(`Password requirement missing: ${unmet.label}.`);
      return;
    }

    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    if (!form.agreed) {
      setError('Please confirm that you understand AidLink provides legal information and aid coordination.');
      return;
    }

    setBusy(true);
    try {
      const user = await register({
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        city: form.city.trim(),
        state: form.state.trim(),
        password: form.password,
        require_contact: true,
      });
      onSuccess?.(user);
    } catch (err) {
      setError(err.message || 'Could not create your account. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="auth-page">
      <div className="container">
        <div className="auth-shell">
          {/* Left Blue Showcase Panel */}
          <aside className="auth-aside" aria-label="Why register with AidLink">
            <div>
              <div className="auth-brand">
                <span className="auth-brand__mark" aria-hidden="true">
                  <Scale size={22} />
                </span>
                <div>
                  <div className="auth-brand__name">AidLink</div>
                  <div className="auth-brand__tag">Citizen Registration</div>
                </div>
              </div>

              <h2 className="auth-aside__title">
                Create your free account for faster legal help.
              </h2>
              <p className="auth-aside__sub">
                Your contact details and location help AidLink match you with nearby District Legal Services Authorities, clinics, and pro-bono advocates.
              </p>

              <ul className="auth-features">
                <li>
                  <CheckCircle2 size={18} aria-hidden="true" />
                  <span><strong>Track cases easily</strong> with direct messages and evidence uploads</span>
                </li>
                <li>
                  <MapPin size={18} aria-hidden="true" />
                  <span><strong>Local clinic matching</strong> using your city and state</span>
                </li>
                <li>
                  <ShieldCheck size={18} aria-hidden="true" />
                  <span><strong>Private &amp; secure</strong> — passwords hashed with unique salts</span>
                </li>
              </ul>
            </div>

            <div className="auth-demo-box">
              <div className="auth-demo-box__title">Already registered?</div>
              <div className="auth-demo-row">
                <div>
                  <strong>Return to your inbox</strong>
                  <span>Access saved guides &amp; active cases</span>
                </div>
                <button type="button" className="auth-demo-btn" onClick={onGoLogin}>
                  Sign In
                </button>
              </div>
            </div>
          </aside>

          {/* Right White Registration Card */}
          <div className="auth-card">
            <div className="auth-card__top">
              <div className="auth-mode-tabs" role="tablist" aria-label="Authentication view">
                <button
                  type="button"
                  role="tab"
                  aria-selected={false}
                  className="auth-mode-tab"
                  onClick={onGoLogin}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={true}
                  className="auth-mode-tab is-active"
                >
                  Register
                </button>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={onBack}>
                Back to Home
              </button>
            </div>

            <div style={{ marginBottom: 18 }}>
              <h1 className="auth-card__title">Create an account</h1>
              <p className="auth-card__sub">
                Fill in your details below to register as a citizen on AidLink.
              </p>
            </div>

            {error && (
              <div className="alert alert-danger" role="alert" style={{ marginBottom: 16 }}>
                {error}
              </div>
            )}

            <form className="form-stack" onSubmit={handleSubmit} aria-label="Registration form">
              <div className="field">
                <label htmlFor="reg-full-name">Full name <span aria-hidden="true">*</span></label>
                <div className="input-icon-wrap">
                  <User size={17} className="input-icon" aria-hidden="true" />
                  <input
                    id="reg-full-name"
                    name="name"
                    type="text"
                    autoComplete="name"
                    placeholder="e.g., Ananya Sharma"
                    required
                    minLength={2}
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-grid-2">
                <div className="field">
                  <label htmlFor="reg-email-addr">Email address <span aria-hidden="true">*</span></label>
                  <div className="input-icon-wrap">
                    <Mail size={17} className="input-icon" aria-hidden="true" />
                    <input
                      id="reg-email-addr"
                      name="email"
                      type="email"
                      autoComplete="email"
                      autoCapitalize="none"
                      spellCheck="false"
                      placeholder="you@example.org"
                      required
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                    />
                  </div>
                </div>

                <div className="field">
                  <label htmlFor="reg-mobile">Mobile number <span aria-hidden="true">*</span></label>
                  <div className="input-icon-wrap">
                    <Phone size={17} className="input-icon" aria-hidden="true" />
                    <input
                      id="reg-mobile"
                      name="phone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      placeholder="+91 98765 43210"
                      required
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    />
                  </div>
                  <span className="field-hint">10–15 digits (used for legal aid updates).</span>
                </div>
              </div>

              <div className="form-grid-2">
                <div className="field">
                  <label htmlFor="reg-location">Location (City / District) <span aria-hidden="true">*</span></label>
                  <div className="input-icon-wrap">
                    <MapPin size={17} className="input-icon" aria-hidden="true" />
                    <input
                      id="reg-location"
                      name="city"
                      type="text"
                      autoComplete="address-level2"
                      placeholder="e.g., Bengaluru"
                      required
                      value={form.city}
                      onChange={(e) => setForm({ ...form, city: e.target.value })}
                    />
                  </div>
                </div>

                <div className="field">
                  <label htmlFor="reg-state-input">State</label>
                  <input
                    id="reg-state-input"
                    name="state"
                    type="text"
                    autoComplete="address-level1"
                    placeholder="e.g., Karnataka"
                    value={form.state}
                    onChange={(e) => setForm({ ...form, state: e.target.value })}
                  />
                </div>
              </div>

              <div className="field">
                <label htmlFor="reg-pw">Password <span aria-hidden="true">*</span></label>
                <div className="input-icon-wrap has-trailing">
                  <Lock size={17} className="input-icon" aria-hidden="true" />
                  <input
                    id="reg-pw"
                    name="password"
                    type={showPw ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Create a strong password"
                    required
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    onKeyUp={handleCapsCheck}
                  />
                  <button
                    type="button"
                    className="input-trailing-btn"
                    aria-pressed={showPw}
                    aria-label={showPw ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPw((s) => !s)}
                  >
                    {showPw ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
                {capsLock && (
                  <span className="field-hint" style={{ color: 'var(--warning)', fontWeight: 600 }}>
                    Caps Lock is on.
                  </span>
                )}
                <PasswordStrengthMeter password={form.password} />
              </div>

              <div className="field">
                <label htmlFor="reg-pw-confirm">Confirm password <span aria-hidden="true">*</span></label>
                <div className="input-icon-wrap has-trailing">
                  <Lock size={17} className="input-icon" aria-hidden="true" />
                  <input
                    id="reg-pw-confirm"
                    name="confirmPassword"
                    type={showConfirmPw ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Re-enter your password"
                    required
                    value={form.confirmPassword}
                    onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                  />
                  <button
                    type="button"
                    className="input-trailing-btn"
                    aria-pressed={showConfirmPw}
                    aria-label={showConfirmPw ? 'Hide confirm password' : 'Show confirm password'}
                    onClick={() => setShowConfirmPw((s) => !s)}
                  >
                    {showConfirmPw ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
                {form.confirmPassword && form.password !== form.confirmPassword && (
                  <span className="field-hint" style={{ color: 'var(--danger)' }}>
                    Passwords do not match.
                  </span>
                )}
              </div>

              <label className="check-tile" style={{ padding: '10px 12px' }}>
                <input
                  type="checkbox"
                  checked={form.agreed}
                  onChange={(e) => setForm({ ...form, agreed: e.target.checked })}
                  required
                />
                <span style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
                  I agree that my account details are stored confidentially to coordinate legal awareness and legal aid requests.
                </span>
              </label>

              <button type="submit" className="btn btn-primary btn-lg" disabled={busy}>
                <UserPlus size={17} aria-hidden="true" />
                {busy ? 'Creating your account...' : 'Create Free Account'}
              </button>

              <p className="auth-switch-hint">
                Already have an account?{' '}
                <button type="button" className="auth-inline-link" onClick={onGoLogin}>
                  Sign in here
                </button>
              </p>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
