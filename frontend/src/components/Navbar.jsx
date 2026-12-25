import { useState } from 'react';
import { LogOut, Menu, Scale, Shield, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

const BASE_NAV = [
  { id: 'home', label: 'Home' },
  { id: 'rights', label: 'Know Your Rights' },
  { id: 'eligibility', label: 'Eligibility' },
  { id: 'directory', label: 'Legal Directory' },
  { id: 'templates', label: 'Templates' },
  { id: 'workshops', label: 'Workshops' },
  { id: 'cases', label: 'My Cases' },
];

export default function Navbar({ page, onNavigate, onOpenAuth }) {
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  const navItems = user?.role === 'admin'
    ? [...BASE_NAV, { id: 'admin', label: 'Admin' }]
    : BASE_NAV;

  const go = (id) => {
    onNavigate(id);
    setMenuOpen(false);
  };

  const initials = user?.name
    ? user.name
        .split(' ')
        .map((n) => n[0])
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : '';

  return (
    <header className="navbar">
      <a href="#main-content" className="skip-link visually-hidden">
        Skip to main content
      </a>
      <div className="container navbar__inner">
        <button type="button" className="brand" onClick={() => go('home')}>
          <span className="brand__mark" aria-hidden="true">
            <Scale size={20} strokeWidth={2.2} />
          </span>
          <span className="brand__text">
            <span className="brand__name">AidLink</span>
            <span className="brand__tag">Legal Awareness &amp; Aid</span>
          </span>
        </button>

        <nav className="nav-links" aria-label="Primary">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`nav-link${page === item.id ? ' is-active' : ''}`}
              aria-current={page === item.id ? 'page' : undefined}
              onClick={() => go(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="nav-actions">
          <button
            type="button"
            className="btn btn-accent btn-sm desktop-only"
            onClick={() => go('request')}
          >
            Request Legal Aid
          </button>

          {user ? (
            <div className="user-chip desktop-only">
              <span className="user-avatar" aria-hidden="true">{initials}</span>
              <span style={{ fontWeight: 600 }}>{user.name.split(' ')[0]}</span>
              {user.role !== 'citizen' && (
                <span className="badge badge-brass" title={`Signed in as ${user.role}`}>
                  <Shield size={11} aria-hidden="true" />
                  {user.role}
                </span>
              )}
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ padding: '4px 6px', minHeight: 28 }}
                aria-label="Sign out"
                onClick={() => {
                  logout();
                  if (page === 'admin') go('home');
                }}
              >
                <LogOut size={15} aria-hidden="true" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="btn btn-secondary btn-sm desktop-only"
              onClick={() => onOpenAuth('login')}
            >
              Sign In
            </button>
          )}

          <button
            type="button"
            className="mobile-menu-btn"
            aria-expanded={menuOpen}
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMenuOpen((o) => !o)}
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav className="mobile-drawer" aria-label="Mobile">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`nav-link${page === item.id ? ' is-active' : ''}`}
              aria-current={page === item.id ? 'page' : undefined}
              onClick={() => go(item.id)}
            >
              {item.label}
            </button>
          ))}
          <hr className="divider" />
          <button type="button" className="btn btn-accent" onClick={() => go('request')}>
            Request Legal Aid
          </button>
          {user ? (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                logout();
                setMenuOpen(false);
                if (page === 'admin') go('home');
              }}
            >
              <LogOut size={16} aria-hidden="true" />
              Sign Out ({user.name})
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setMenuOpen(false);
                onOpenAuth('login');
              }}
            >
              Sign In / Create Account
            </button>
          )}
        </nav>
      )}
    </header>
  );
}
