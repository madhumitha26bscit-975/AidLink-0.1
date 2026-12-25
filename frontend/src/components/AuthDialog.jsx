import { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export default function AuthDialog({ open, initialMode = 'login', onClose, onSuccess }) {
  const dialogRef = useRef(null);
  const { login, register } = useAuth();
  const [mode, setMode] = useState(initialMode);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPw, setShowPw] = useState(false);

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    city: '',
    state: '',
    preferred_language: 'English',
  });

  useEffect(() => {
    setMode(initialMode);
    setError('');
  }, [initialMode, open]);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open && !dlg.open) dlg.showModal();
    if (!open && dlg.open) dlg.close();
  }, [open]);

  const handleClose = () => {
    setError('');
    onClose();
  };

  const quickFill = (email, password) => {
    setMode('login');
    setError('');
    setForm((prev) => ({ ...prev, email, password }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const user =
        mode === 'login'
          ? await login(form.email, form.password)
          : await register(form);
      onSuccess?.(user, mode);
      handleClose();
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="dialog-sm"
      aria-labelledby="auth-dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        handleClose();
      }}
    >
      <div className="dialog__header">
        <div>
          <h1 id="auth-dialog-title" className="dialog__title">
            {mode === 'login' ? 'Sign in to AidLink' : 'Create a citizen account'}
          </h1>
          <p className="field-hint">
            {mode === 'login'
              ? 'Access saved rights guides, case messages, and your dashboard.'
              : 'Free account to bookmark guides, track cases, and save eligibility checks.'}
          </p>
        </div>
        <button type="button" className="icon-btn" onClick={handleClose} aria-label="Close sign in dialog">
          <X size={18} />
        </button>
      </div>

      <div className="dialog__body">
        <div className="tabs" role="tablist" aria-label="Account mode" style={{ marginBottom: 4 }}>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            className={`tab-btn${mode === 'login' ? ' is-active' : ''}`}
            onClick={() => {
              setMode('login');
              setError('');
            }}
          >
            Sign In
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            className={`tab-btn${mode === 'register' ? ' is-active' : ''}`}
            onClick={() => {
              setMode('register');
              setError('');
            }}
          >
            Register
          </button>
        </div>

        {error && (
          <div className="alert alert-danger" role="alert">
            {error}
          </div>
        )}

        <form className="form-stack" onSubmit={handleSubmit}>
          {mode === 'register' && (
            <div className="field">
              <label htmlFor="auth-name">Full name <span aria-hidden="true">*</span></label>
              <input
                id="auth-name"
                name="name"
                type="text"
                autoComplete="name"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
          )}

          <div className="field">
            <label htmlFor="auth-email">Email <span aria-hidden="true">*</span></label>
            <input
              id="auth-email"
              name="email"
              type="email"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck="false"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>

          <div className="field">
            <label htmlFor="auth-password">Password <span aria-hidden="true">*</span></label>
            <div style={{ display: 'flex', gap: 6 }}>
              <input
                id="auth-password"
                name="password"
                type={showPw ? 'text' : 'password'}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                minLength={mode === 'register' ? 8 : 1}
                required
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
              <button
                type="button"
                className="icon-btn"
                style={{ width: 44, height: 44 }}
                aria-pressed={showPw}
                aria-label={showPw ? 'Hide password' : 'Show password'}
                onClick={() => setShowPw((s) => !s)}
              >
                {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {mode === 'register' && <span className="field-hint">At least 8 characters.</span>}
          </div>

          {mode === 'register' && (
            <div className="form-grid-2">
              <div className="field">
                <label htmlFor="auth-city">City</label>
                <input
                  id="auth-city"
                  type="text"
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="auth-state">State</label>
                <input
                  id="auth-state"
                  type="text"
                  value={form.state}
                  onChange={(e) => setForm({ ...form, state: e.target.value })}
                />
              </div>
            </div>
          )}

          <button type="submit" className="btn btn-primary btn-lg" disabled={busy}>
            {busy ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        {mode === 'login' && (
          <div className="demo-creds">
            <strong style={{ color: 'var(--navy)' }}>Demo Accounts (Quick Fill)</strong>
            <div className="demo-creds__row">
              <span>Citizen: <code>ananya@aidlink.org</code></span>
              <button type="button" className="chip-btn" onClick={() => quickFill('ananya@aidlink.org', 'Citizen@123')}>
                Fill Citizen
              </button>
            </div>
            <div className="demo-creds__row">
              <span>Lawyer: <code>adv.meera@aidlink.org</code></span>
              <button type="button" className="chip-btn" onClick={() => quickFill('adv.meera@aidlink.org', 'Lawyer@123')}>
                Fill Lawyer
              </button>
            </div>
            <div className="demo-creds__row">
              <span>Admin: <code>coordinator@aidlink.org</code></span>
              <button type="button" className="chip-btn" onClick={() => quickFill('coordinator@aidlink.org', 'Admin@123')}>
                Fill Admin
              </button>
            </div>
          </div>
        )}
      </div>
    </dialog>
  );
}
