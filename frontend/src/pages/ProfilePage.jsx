import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogOut,
  MapPin,
  Phone,
  Shield,
  Trash2,
  User,
} from 'lucide-react';
import { apiRequest, setStoredToken } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';

const PASSWORD_RULES = [
  { key: 'len', label: 'At least 8 characters', test: (p) => p.length >= 8 },
  { key: 'upper', label: 'One uppercase letter (A–Z)', test: (p) => /[A-Z]/.test(p) },
  { key: 'lower', label: 'One lowercase letter (a–z)', test: (p) => /[a-z]/.test(p) },
  { key: 'num', label: 'One number (0–9)', test: (p) => /[0-9]/.test(p) },
  { key: 'spec', label: 'One special character (!@#$...)', test: (p) => /[^A-Za-z0-9]/.test(p) },
];

const LANGUAGES = ['English', 'Hindi', 'Tamil', 'Kannada', 'Marathi', 'Telugu', 'Bengali', 'Urdu', 'Malayalam', 'Gujarati'];

export default function ProfilePage({ onOpenAuth, onNavigate, notify }) {
  const { user, logout, refreshMe } = useAuth();
  const [tab, setTab] = useState('profile');
  const [busy, setBusy] = useState(false);

  const [profileForm, setProfileForm] = useState({
    name: '',
    phone: '',
    city: '',
    state: '',
    preferred_language: 'English',
  });
  const [profileError, setProfileError] = useState('');

  const [pwForm, setPwForm] = useState({ current_password: '', new_password: '', confirm_password: '' });
  const [pwError, setPwError] = useState('');
  const [showCur, setShowCur] = useState(false);
  const [showNew, setShowNew] = useState(false);

  const [deletePw, setDeletePw] = useState('');
  const [deleteConfirmed, setDeleteConfirmed] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    if (user) {
      setProfileForm({
        name: user.name || '',
        phone: user.phone || '',
        city: user.city || '',
        state: user.state || '',
        preferred_language: user.preferred_language || 'English',
      });
    }
  }, [user]);

  const pwPassed = useMemo(
    () => PASSWORD_RULES.filter((r) => r.test(pwForm.new_password)).length,
    [pwForm.new_password]
  );

  if (!user) {
    return (
      <section className="section">
        <div className="container" style={{ maxWidth: 600 }}>
          <div className="card" style={{ padding: 32, textAlign: 'center', alignItems: 'center', gap: 12 }}>
            <span className="dash-icon-circle" aria-hidden="true"><User size={26} /></span>
            <h1 className="serif" style={{ fontSize: '1.7rem' }}>Account Settings</h1>
            <p className="card__body">Please sign in to view or update your profile and security settings.</p>
            <button type="button" className="btn btn-primary" onClick={() => onOpenAuth('login')}>
              Sign In
            </button>
          </div>
        </div>
      </section>
    );
  }

  const initials = (user.name || 'U')
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileError('');
    if (profileForm.name.trim().length < 2) {
      setProfileError('Full name must be at least 2 characters.');
      return;
    }
    if (profileForm.phone.trim()) {
      const digits = profileForm.phone.replace(/\D/g, '');
      if (digits.length < 10 || digits.length > 15) {
        setProfileError('Please enter a valid mobile number (10 to 15 digits).');
        return;
      }
    }
    setBusy(true);
    try {
      const res = await apiRequest('/api/auth/me', {
        method: 'PATCH',
        body: JSON.stringify(profileForm),
      });
      await refreshMe();
      notify(res.message || 'Profile updated successfully.', 'success');
    } catch (err) {
      setProfileError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwError('');
    if (pwForm.new_password !== pwForm.confirm_password) {
      setPwError('New passwords do not match.');
      return;
    }
    const unmet = PASSWORD_RULES.find((r) => !r.test(pwForm.new_password));
    if (unmet) {
      setPwError(`Password requirement missing: ${unmet.label}.`);
      return;
    }
    setBusy(true);
    try {
      const res = await apiRequest('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({
          current_password: pwForm.current_password,
          new_password: pwForm.new_password,
        }),
      });
      if (res.token) setStoredToken(res.token);
      setPwForm({ current_password: '', new_password: '', confirm_password: '' });
      notify(res.message || 'Password updated securely.', 'success');
    } catch (err) {
      setPwError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleLogoutAll = async () => {
    setBusy(true);
    try {
      await apiRequest('/api/auth/logout-all', { method: 'POST' });
      logout();
      notify('Signed out of all devices and sessions.', 'success');
      onNavigate('home');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleExportData = async () => {
    setBusy(true);
    try {
      const data = await apiRequest('/api/auth/export');
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `aidlink-my-data-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      notify('Your data export has been downloaded.', 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAccount = async (e) => {
    e.preventDefault();
    setDeleteError('');
    if (!deleteConfirmed) {
      setDeleteError('Please check the confirmation box before deleting your account.');
      return;
    }
    setBusy(true);
    try {
      const res = await apiRequest('/api/auth/me', {
        method: 'DELETE',
        body: JSON.stringify({ password: deletePw }),
      });
      logout();
      notify(res.message || 'Account permanently deleted.', 'success');
      onNavigate('home');
    } catch (err) {
      setDeleteError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
            <span className="profile-avatar-lg" aria-hidden="true">{initials}</span>
            <div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 4 }}>
                <span className="badge badge-info">
                  <Shield size={11} aria-hidden="true" />
                  {user.role.toUpperCase()}
                </span>
                {user.city && (
                  <span className="badge badge-navy">
                    <MapPin size={11} aria-hidden="true" />
                    {[user.city, user.state].filter(Boolean).join(', ')}
                  </span>
                )}
              </div>
              <h1 className="page-hero__title" style={{ marginBottom: 2 }}>{user.name}</h1>
              <p className="page-hero__sub">{user.email}</p>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container" style={{ maxWidth: 880 }}>
          <div className="tabs" role="tablist" aria-label="Account management sections">
            {[
              { id: 'profile', label: 'Profile Details', icon: User },
              { id: 'security', label: 'Security & Password', icon: Lock },
              { id: 'privacy', label: 'Privacy & Account', icon: Shield },
            ].map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                className={`tab-btn${tab === id ? ' is-active' : ''}`}
                onClick={() => setTab(id)}
              >
                <Icon size={15} style={{ marginRight: 6, verticalAlign: '-2px' }} aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>

          {/* 1. PROFILE DETAILS */}
          {tab === 'profile' && (
            <form className="card form-stack" onSubmit={handleSaveProfile} aria-labelledby="profile-details-heading">
              <div>
                <h2 id="profile-details-heading" className="card__title" style={{ fontSize: '1.25rem' }}>
                  Personal &amp; Location Information
                </h2>
                <p className="field-hint">
                  Keep your contact number and location updated so AidLink can match you with nearby clinics and send case updates.
                </p>
              </div>

              {profileError && <div className="alert alert-danger" role="alert">{profileError}</div>}

              <div className="form-grid-2">
                <div className="field">
                  <label htmlFor="prof-name">Full name</label>
                  <input
                    id="prof-name"
                    required
                    minLength={2}
                    value={profileForm.name}
                    onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label htmlFor="prof-email">Email address (read-only)</label>
                  <input id="prof-email" value={user.email} disabled style={{ background: 'var(--surface-muted)' }} />
                </div>
              </div>

              <div className="form-grid-2">
                <div className="field">
                  <label htmlFor="prof-phone">
                    <Phone size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} aria-hidden="true" />
                    Mobile number
                  </label>
                  <input
                    id="prof-phone"
                    type="tel"
                    inputMode="tel"
                    placeholder="+91 98765 43210"
                    value={profileForm.phone}
                    onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label htmlFor="prof-lang">Preferred language</label>
                  <select
                    id="prof-lang"
                    value={profileForm.preferred_language}
                    onChange={(e) => setProfileForm({ ...profileForm, preferred_language: e.target.value })}
                  >
                    {LANGUAGES.map((l) => (
                      <option key={l} value={l}>{l}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-grid-2">
                <div className="field">
                  <label htmlFor="prof-city">City / District</label>
                  <input
                    id="prof-city"
                    placeholder="e.g., Bengaluru"
                    value={profileForm.city}
                    onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label htmlFor="prof-state">State</label>
                  <input
                    id="prof-state"
                    placeholder="e.g., Karnataka"
                    value={profileForm.state}
                    onChange={(e) => setProfileForm({ ...profileForm, state: e.target.value })}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  {busy ? 'Saving...' : 'Save Profile Changes'}
                </button>
              </div>
            </form>
          )}

          {/* 2. SECURITY & PASSWORD */}
          {tab === 'security' && (
            <div style={{ display: 'grid', gap: 20 }}>
              <form className="card form-stack" onSubmit={handleChangePassword} aria-labelledby="change-pw-heading">
                <div>
                  <h2 id="change-pw-heading" className="card__title" style={{ fontSize: '1.25rem' }}>
                    Change Password
                  </h2>
                  <p className="field-hint">
                    Changing your password verifies your current password and immediately signs out all other active devices.
                  </p>
                </div>

                {pwError && <div className="alert alert-danger" role="alert">{pwError}</div>}

                <div className="field">
                  <label htmlFor="sec-cur-pw">Current password</label>
                  <div className="input-icon-wrap has-trailing">
                    <Lock size={16} className="input-icon" aria-hidden="true" />
                    <input
                      id="sec-cur-pw"
                      type={showCur ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      value={pwForm.current_password}
                      onChange={(e) => setPwForm({ ...pwForm, current_password: e.target.value })}
                    />
                    <button
                      type="button"
                      className="input-trailing-btn"
                      aria-label={showCur ? 'Hide current password' : 'Show current password'}
                      onClick={() => setShowCur((s) => !s)}
                    >
                      {showCur ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <div className="field">
                  <label htmlFor="sec-new-pw">New password</label>
                  <div className="input-icon-wrap has-trailing">
                    <KeyRound size={16} className="input-icon" aria-hidden="true" />
                    <input
                      id="sec-new-pw"
                      type={showNew ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      value={pwForm.new_password}
                      onChange={(e) => setPwForm({ ...pwForm, new_password: e.target.value })}
                    />
                    <button
                      type="button"
                      className="input-trailing-btn"
                      aria-label={showNew ? 'Hide new password' : 'Show new password'}
                      onClick={() => setShowNew((s) => !s)}
                    >
                      {showNew ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  {pwForm.new_password && (
                    <div className="pw-meter">
                      <div className="pw-meter__bars" aria-hidden="true">
                        {[1, 2, 3, 4, 5].map((i) => (
                          <span
                            key={i}
                            className="pw-meter__bar"
                            style={{ background: i <= pwPassed ? (pwPassed === 5 ? 'var(--success)' : 'var(--blue-500)') : 'var(--line)' }}
                          />
                        ))}
                      </div>
                      <ul className="pw-rules">
                        {PASSWORD_RULES.map((r) => {
                          const ok = r.test(pwForm.new_password);
                          return (
                            <li key={r.key} className={ok ? 'is-ok' : ''}>
                              {ok ? <CheckCircle2 size={13} aria-hidden="true" /> : <Circle size={13} aria-hidden="true" />}
                              <span>{r.label}</span>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}
                </div>

                <div className="field">
                  <label htmlFor="sec-confirm-pw">Confirm new password</label>
                  <input
                    id="sec-confirm-pw"
                    type="password"
                    autoComplete="new-password"
                    required
                    value={pwForm.confirm_password}
                    onChange={(e) => setPwForm({ ...pwForm, confirm_password: e.target.value })}
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button type="submit" className="btn btn-primary" disabled={busy}>
                    {busy ? 'Updating...' : 'Update Password Securely'}
                  </button>
                </div>
              </form>

              <div className="card" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
                <div>
                  <h2 className="card__title">Active Sessions</h2>
                  <p className="field-hint">
                    Revoke all JWT tokens issued on other browsers or devices using token versioning.
                  </p>
                </div>
                <button type="button" className="btn btn-secondary" disabled={busy} onClick={handleLogoutAll}>
                  <LogOut size={15} aria-hidden="true" />
                  Sign Out All Devices
                </button>
              </div>
            </div>
          )}

          {/* 3. PRIVACY & ACCOUNT MANAGEMENT */}
          {tab === 'privacy' && (
            <div style={{ display: 'grid', gap: 20 }}>
              <div className="card" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
                <div>
                  <h2 className="card__title">Download My Data (JSON)</h2>
                  <p className="field-hint">
                    Export your profile, saved rights guides, legal aid requests, eligibility checks, and workshop RSVPs (never includes password hashes).
                  </p>
                </div>
                <button type="button" className="btn btn-secondary" disabled={busy} onClick={handleExportData}>
                  <Download size={15} aria-hidden="true" />
                  Export My Data
                </button>
              </div>

              <form
                className="card form-stack"
                style={{ borderColor: '#fecaca', background: '#fffafa' }}
                onSubmit={handleDeleteAccount}
              >
                <div>
                  <h2 className="card__title" style={{ color: 'var(--danger)' }}>Delete Account Permanently</h2>
                  <p className="field-hint" style={{ color: '#7f1d1d' }}>
                    This permanently deletes your profile, saved bookmarks, and reset tokens. Enter your current password to confirm.
                  </p>
                </div>

                {deleteError && <div className="alert alert-danger" role="alert">{deleteError}</div>}

                <div className="field">
                  <label htmlFor="del-confirm-pw">Confirm current password</label>
                  <input
                    id="del-confirm-pw"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={deletePw}
                    onChange={(e) => setDeletePw(e.target.value)}
                  />
                </div>

                <label className="check-tile" style={{ background: '#ffffff', borderColor: '#fecaca' }}>
                  <input
                    type="checkbox"
                    checked={deleteConfirmed}
                    onChange={(e) => setDeleteConfirmed(e.target.checked)}
                    required
                  />
                  <span style={{ fontSize: '0.86rem', color: '#7f1d1d' }}>
                    I understand this action is permanent and cannot be undone.
                  </span>
                </label>

                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button type="submit" className="btn btn-danger" disabled={busy}>
                    <Trash2 size={15} aria-hidden="true" />
                    Delete My Account
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
