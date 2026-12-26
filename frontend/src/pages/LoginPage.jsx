import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  Scale,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { apiRequest } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';

const PASSWORD_RULES = [
  { key: 'len', label: 'At least 8 characters', test: (p) => p.length >= 8 },
  { key: 'upper', label: 'One uppercase letter (A–Z)', test: (p) => /[A-Z]/.test(p) },
  { key: 'lower', label: 'One lowercase letter (a–z)', test: (p) => /[a-z]/.test(p) },
  { key: 'num', label: 'One number (0–9)', test: (p) => /[0-9]/.test(p) },
  { key: 'spec', label: 'One special character (!@#$...)', test: (p) => /[^A-Za-z0-9]/.test(p) },
];

const REMEMBER_EMAIL_KEY = 'aidlink_remember_email';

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

export default function LoginPage({ initialMode = 'login', initialResetToken = '', onSuccess, onBack, onGoRegister, notify }) {
  const { login, register } = useAuth();
  const [mode, setMode] = useState(initialResetToken ? 'reset' : initialMode);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [capsLock, setCapsLock] = useState(false);

  const [showPw, setShowPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [rememberEmail, setRememberEmail] = useState(() => {
    try {
      return Boolean(localStorage.getItem(REMEMBER_EMAIL_KEY));
    } catch {
      return false;
    }
  });

  const [email, setEmail] = useState(() => {
    try {
      return localStorage.getItem(REMEMBER_EMAIL_KEY) || '';
    } catch {
      return '';
    }
  });
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [stateVal, setStateVal] = useState('');
  const [resetToken, setResetToken] = useState(initialResetToken || '');
  const [devResetToken, setDevResetToken] = useState('');

  useEffect(() => {
    if (initialResetToken) {
      setMode('reset');
      setResetToken(initialResetToken);
    } else if (initialMode) {
      setMode(initialMode);
    }
  }, [initialMode, initialResetToken]);

  const switchMode = (next) => {
    setMode(next);
    setError('');
    setInfo('');
    setShowPw(false);
    setShowConfirmPw(false);
    if (next !== 'reset') {
      setConfirmPassword('');
    }
  };

  const handleCapsCheck = (e) => {
    if (typeof e.getModifierState === 'function') {
      setCapsLock(e.getModifierState('CapsLock'));
    }
  };

  const quickFill = (demoEmail, demoPw) => {
    switchMode('login');
    setEmail(demoEmail);
    setPassword(demoPw);
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setBusy(true);
    try {
      const user = await login(email.trim(), password);
      try {
        if (rememberEmail) localStorage.setItem(REMEMBER_EMAIL_KEY, email.trim());
        else localStorage.removeItem(REMEMBER_EMAIL_KEY);
      } catch {
        // ignore storage errors
      }
      onSuccess?.(user, 'login');
    } catch (err) {
      setError(err.message || 'Sign in failed. Please check your credentials.');
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    const unmet = PASSWORD_RULES.find((r) => !r.test(password));
    if (unmet) {
      setError(`Password requirement missing: ${unmet.label}.`);
      return;
    }
    setBusy(true);
    try {
      const user = await register({
        name: name.trim(),
        email: email.trim(),
        password,
        city: city.trim(),
        state: stateVal.trim(),
      });
      onSuccess?.(user, 'register');
    } catch (err) {
      setError(err.message || 'Could not create account.');
    } finally {
      setBusy(false);
    }
  };

  const handleForgotPassword = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setDevResetToken('');
    setBusy(true);
    try {
      const data = await apiRequest('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim() }),
      });
      setInfo(data.message);
      if (data.dev_reset_token) {
        setDevResetToken(data.dev_reset_token);
        setResetToken(data.dev_reset_token);
      }
    } catch (err) {
      setError(err.message || 'Could not process password reset request.');
    } finally {
      setBusy(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    if (password !== confirmPassword) {
      setError('New passwords do not match.');
      return;
    }
    const unmet = PASSWORD_RULES.find((r) => !r.test(password));
    if (unmet) {
      setError(`Password requirement missing: ${unmet.label}.`);
      return;
    }
    setBusy(true);
    try {
      const data = await apiRequest('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token: resetToken.trim(), new_password: password }),
      });
      setPassword('');
      setConfirmPassword('');
      setResetToken('');
      setDevResetToken('');
      setMode('login');
      setInfo(data.message);
      notify?.('Password updated securely. Sign in with your new password.', 'success');
    } catch (err) {
      setError(err.message || 'Could not reset password.');
    } finally {
      setBusy(false);
    }
  };

  const copyToken = async () => {
    try {
      await navigator.clipboard.writeText(devResetToken);
      notify?.('Reset token copied.', 'success');
    } catch {
      notify?.('Select and copy the token manually.', 'info');
    }
  };

  const headings = {
    login: { title: 'Welcome back', sub: 'Sign in securely to access saved rights guides, confidential cases, and counsel messages.' },
    register: { title: 'Create your account', sub: 'Register for free to track legal aid requests, save bookmarks, and store eligibility checks.' },
    forgot: { title: 'Forgot your password?', sub: 'Enter your registered email address to generate a single-use password reset token valid for 15 minutes.' },
    reset: { title: 'Set a new password', sub: 'Enter your reset token and choose a strong new password. Previous sessions will be signed out.' },
  };

  return (
    <section className="auth-page">
      <div className="container">
        <div className="auth-shell">
          {/* Left Showcase Panel (Royal Blue) */}
          <aside className="auth-aside" aria-label="AidLink security overview">
            <div>
              <div className="auth-brand">
                <span className="auth-brand__mark" aria-hidden="true">
                  <Scale size={22} />
                </span>
                <div>
                  <div className="auth-brand__name">AidLink</div>
                  <div className="auth-brand__tag">Protected Legal Portal</div>
                </div>
              </div>

              <h2 className="auth-aside__title">
                Secure, private access to free legal awareness and aid.
              </h2>
              <p className="auth-aside__sub">
                Your legal aid inquiries, uploaded evidence, and eligibility checks are protected with modern cryptographic standards.
              </p>

              <ul className="auth-features">
                <li>
                  <ShieldCheck size={18} aria-hidden="true" />
                  <span><strong>scrypt password hashing</strong> with unique per-user salts</span>
                </li>
                <li>
                  <Lock size={18} aria-hidden="true" />
                  <span><strong>Single-use reset tokens</strong> hashed with SHA-256 &amp; 15-min expiry</span>
                </li>
                <li>
                  <KeyRound size={18} aria-hidden="true" />
                  <span><strong>Session revocation</strong> signs out old tokens after password reset</span>
                </li>
              </ul>
            </div>

            <div className="auth-demo-box">
              <div className="auth-demo-box__title">Demo Accounts (Quick Fill)</div>
              <div className="auth-demo-row">
                <div>
                  <strong>Citizen</strong>
                  <span>ananya@aidlink.org</span>
                </div>
                <button type="button" className="auth-demo-btn" onClick={() => quickFill('ananya@aidlink.org', 'Citizen@123')}>
                  Use
                </button>
              </div>
              <div className="auth-demo-row">
                <div>
                  <strong>Lawyer</strong>
                  <span>adv.meera@aidlink.org</span>
                </div>
                <button type="button" className="auth-demo-btn" onClick={() => quickFill('adv.meera@aidlink.org', 'Lawyer@123')}>
                  Use
                </button>
              </div>
              <div className="auth-demo-row">
                <div>
                  <strong>Admin</strong>
                  <span>coordinator@aidlink.org</span>
                </div>
                <button type="button" className="auth-demo-btn" onClick={() => quickFill('coordinator@aidlink.org', 'Admin@123')}>
                  Use
                </button>
              </div>
            </div>
          </aside>

          {/* Right Auth Form Card (Pure White) */}
          <div className="auth-card">
            <div className="auth-card__top">
              {(mode === 'login' || mode === 'register') && (
                <div className="auth-mode-tabs" role="tablist" aria-label="Authentication view">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'login'}
                    className={`auth-mode-tab${mode === 'login' ? ' is-active' : ''}`}
                    onClick={() => switchMode('login')}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'register'}
                    className={`auth-mode-tab${mode === 'register' ? ' is-active' : ''}`}
                    onClick={() => (onGoRegister ? onGoRegister() : switchMode('register'))}
                  >
                    Register
                  </button>
                </div>
              )}

              {(mode === 'forgot' || mode === 'reset') && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ paddingLeft: 6 }}
                  onClick={() => switchMode('login')}
                >
                  <ArrowLeft size={15} aria-hidden="true" />
                  Back to Sign In
                </button>
              )}

              <button type="button" className="btn btn-ghost btn-sm" onClick={onBack}>
                Back to Home
              </button>
            </div>

            <div style={{ marginBottom: 18 }}>
              <h1 className="auth-card__title">{headings[mode].title}</h1>
              <p className="auth-card__sub">{headings[mode].sub}</p>
            </div>

            {error && (
              <div className="alert alert-danger" role="alert" style={{ marginBottom: 16 }}>
                {error}
              </div>
            )}

            {info && (
              <div className="alert alert-success" role="status" style={{ marginBottom: 16, flexDirection: 'column', gap: 6 }}>
                <span>{info}</span>
                {devResetToken && mode === 'forgot' && (
                  <div className="dev-reset-box">
                    <span className="field-hint" style={{ color: '#065f46' }}>
                      <strong>Local Preview Mode</strong> (no email server configured) — single-use reset token:
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <code className="dev-reset-code">{devResetToken}</code>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={copyToken}>
                        <Copy size={13} aria-hidden="true" /> Copy
                      </button>
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      style={{ alignSelf: 'flex-start', marginTop: 4 }}
                      onClick={() => {
                        setError('');
                        setInfo('');
                        setMode('reset');
                      }}
                    >
                      Continue to Reset Password
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* SIGN IN FORM */}
            {mode === 'login' && (
              <form className="form-stack" onSubmit={handleLogin} aria-label="Sign in form">
                <div className="field">
                  <label htmlFor="login-email">Email address</label>
                  <div className="input-icon-wrap">
                    <Mail size={17} className="input-icon" aria-hidden="true" />
                    <input
                      id="login-email"
                      name="email"
                      type="email"
                      autoComplete="username"
                      autoCapitalize="none"
                      spellCheck="false"
                      placeholder="you@example.org"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                </div>

                <div className="field">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <label htmlFor="login-password">Password</label>
                    <button
                      type="button"
                      className="auth-inline-link"
                      onClick={() => switchMode('forgot')}
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="input-icon-wrap has-trailing">
                    <Lock size={17} className="input-icon" aria-hidden="true" />
                    <input
                      id="login-password"
                      name="password"
                      type={showPw ? 'text' : 'password'}
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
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
                </div>

                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.88rem', color: 'var(--ink-secondary)', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={rememberEmail}
                    onChange={(e) => setRememberEmail(e.target.checked)}
                    style={{ width: 16, height: 16, accentColor: 'var(--blue-600)' }}
                  />
                  Remember my email on this device
                </label>

                <button type="submit" className="btn btn-primary btn-lg" disabled={busy}>
                  <Lock size={17} aria-hidden="true" />
                  {busy ? 'Signing in...' : 'Sign In Securely'}
                </button>

                <p className="auth-switch-hint">
                  New to AidLink?{' '}
                  <button
                    type="button"
                    className="auth-inline-link"
                    onClick={() => (onGoRegister ? onGoRegister() : switchMode('register'))}
                  >
                    Create a free citizen account
                  </button>
                </p>
              </form>
            )}

            {/* REGISTER FORM */}
            {mode === 'register' && (
              <form className="form-stack" onSubmit={handleRegister} aria-label="Create account form">
                <div className="field">
                  <label htmlFor="reg-name">Full name</label>
                  <input
                    id="reg-name"
                    name="name"
                    type="text"
                    autoComplete="name"
                    placeholder="Enter your full name"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>

                <div className="field">
                  <label htmlFor="reg-email">Email address</label>
                  <div className="input-icon-wrap">
                    <Mail size={17} className="input-icon" aria-hidden="true" />
                    <input
                      id="reg-email"
                      name="email"
                      type="email"
                      autoComplete="username"
                      autoCapitalize="none"
                      spellCheck="false"
                      placeholder="you@example.org"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                </div>

                <div className="field">
                  <label htmlFor="reg-password">Password</label>
                  <div className="input-icon-wrap has-trailing">
                    <Lock size={17} className="input-icon" aria-hidden="true" />
                    <input
                      id="reg-password"
                      name="password"
                      type={showPw ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="Create a strong password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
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
                  <PasswordStrengthMeter password={password} />
                </div>

                <div className="field">
                  <label htmlFor="reg-confirm">Confirm password</label>
                  <div className="input-icon-wrap has-trailing">
                    <Lock size={17} className="input-icon" aria-hidden="true" />
                    <input
                      id="reg-confirm"
                      name="confirmPassword"
                      type={showConfirmPw ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="Re-enter your password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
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
                  {confirmPassword && password !== confirmPassword && (
                    <span className="field-hint" style={{ color: 'var(--danger)' }}>Passwords do not match.</span>
                  )}
                </div>

                <div className="form-grid-2">
                  <div className="field">
                    <label htmlFor="reg-city">City (optional)</label>
                    <input id="reg-city" value={city} onChange={(e) => setCity(e.target.value)} />
                  </div>
                  <div className="field">
                    <label htmlFor="reg-state">State (optional)</label>
                    <input id="reg-state" value={stateVal} onChange={(e) => setStateVal(e.target.value)} />
                  </div>
                </div>

                <button type="submit" className="btn btn-primary btn-lg" disabled={busy}>
                  <UserPlus size={17} aria-hidden="true" />
                  {busy ? 'Creating account...' : 'Create Free Account'}
                </button>
              </form>
            )}

            {/* FORGOT PASSWORD FORM */}
            {mode === 'forgot' && (
              <form className="form-stack" onSubmit={handleForgotPassword} aria-label="Forgot password form">
                <div className="field">
                  <label htmlFor="forgot-email">Registered email address</label>
                  <div className="input-icon-wrap">
                    <Mail size={17} className="input-icon" aria-hidden="true" />
                    <input
                      id="forgot-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      autoCapitalize="none"
                      spellCheck="false"
                      placeholder="you@example.org"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                  <span className="field-hint">
                    For your privacy, we always show the same confirmation message whether or not an account exists.
                  </span>
                </div>

                <button type="submit" className="btn btn-primary btn-lg" disabled={busy}>
                  <KeyRound size={17} aria-hidden="true" />
                  {busy ? 'Generating token...' : 'Send Reset Instructions'}
                </button>

                <p className="auth-switch-hint">
                  Already have a reset token?{' '}
                  <button type="button" className="auth-inline-link" onClick={() => switchMode('reset')}>
                    Enter token to reset password
                  </button>
                </p>
              </form>
            )}

            {/* RESET PASSWORD FORM */}
            {mode === 'reset' && (
              <form className="form-stack" onSubmit={handleResetPassword} aria-label="Reset password form">
                <div className="field">
                  <label htmlFor="reset-token">Password reset token</label>
                  <div className="input-icon-wrap">
                    <KeyRound size={17} className="input-icon" aria-hidden="true" />
                    <input
                      id="reset-token"
                      name="token"
                      type="text"
                      autoComplete="one-time-code"
                      spellCheck="false"
                      placeholder="Paste your 48-character reset token"
                      required
                      value={resetToken}
                      onChange={(e) => setResetToken(e.target.value)}
                    />
                  </div>
                </div>

                <div className="field">
                  <label htmlFor="reset-new-pw">New password</label>
                  <div className="input-icon-wrap has-trailing">
                    <Lock size={17} className="input-icon" aria-hidden="true" />
                    <input
                      id="reset-new-pw"
                      name="newPassword"
                      type={showPw ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="Create a strong new password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      onKeyUp={handleCapsCheck}
                    />
                    <button
                      type="button"
                      className="input-trailing-btn"
                      aria-pressed={showPw}
                      aria-label={showPw ? 'Hide new password' : 'Show new password'}
                      onClick={() => setShowPw((s) => !s)}
                    >
                      {showPw ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>
                  <PasswordStrengthMeter password={password} />
                </div>

                <div className="field">
                  <label htmlFor="reset-confirm-pw">Confirm new password</label>
                  <div className="input-icon-wrap has-trailing">
                    <Lock size={17} className="input-icon" aria-hidden="true" />
                    <input
                      id="reset-confirm-pw"
                      name="confirmNewPassword"
                      type={showConfirmPw ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="Re-enter your new password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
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
                  {confirmPassword && password !== confirmPassword && (
                    <span className="field-hint" style={{ color: 'var(--danger)' }}>Passwords do not match.</span>
                  )}
                </div>

                <button type="submit" className="btn btn-primary btn-lg" disabled={busy}>
                  <ShieldCheck size={17} aria-hidden="true" />
                  {busy ? 'Updating password...' : 'Reset Password Securely'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
