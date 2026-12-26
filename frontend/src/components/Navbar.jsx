import { useState } from 'react';
import {
  BookOpen,
  Briefcase,
  Building2,
  CalendarDays,
  CheckSquare,
  FileText,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareHeart,
  PlusCircle,
  Scale,
  Shield,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import NotificationBell from './NotificationBell.jsx';

const BASE_NAV = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'rights', label: 'Rights', icon: BookOpen },
  { id: 'eligibility', label: 'Eligibility', icon: CheckSquare },
  { id: 'directory', label: 'Directory', icon: Building2 },
  { id: 'templates', label: 'Templates', icon: FileText },
  { id: 'workshops', label: 'Workshops', icon: CalendarDays },
  { id: 'cases', label: 'Cases', icon: Briefcase },
  { id: 'feedback', label: 'Feedback', icon: MessageSquareHeart },
];

export default function Navbar({ page, onNavigate, onOpenAuth, onOpenGuide }) {
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  const authedNav = user
    ? [
        BASE_NAV[0],
        { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
        ...BASE_NAV.slice(1),
      ]
    : BASE_NAV;

  const navItems = user?.role === 'admin'
    ? [...authedNav, { id: 'admin', label: 'Admin', icon: Shield }]
    : authedNav;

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
    <>
      <header className="navbar">
        <a href="#main-content" className="skip-link visually-hidden">
          Skip to main content
        </a>
        <div className="container navbar__inner">
          <button type="button" className="brand" onClick={() => go('home')}>
            <span className="brand__mark" aria-hidden="true">
              <Scale size={21} strokeWidth={2.2} />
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
            <NotificationBell onNavigate={onNavigate} onOpenGuide={onOpenGuide} />
            <button
              type="button"
              className="btn btn-primary btn-sm desktop-only"
              onClick={() => go('request')}
            >
              <PlusCircle size={15} aria-hidden="true" />
              Request Aid
            </button>

            {user ? (
              <div className="user-chip desktop-only">
                <button
                  type="button"
                  onClick={() => go('profile')}
                  title="Open profile & account settings"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 7, background: 'none', border: 0, padding: 0, cursor: 'pointer', color: 'inherit' }}
                >
                  <span className="user-avatar" aria-hidden="true">{initials}</span>
                  <span style={{ fontWeight: 600 }}>{user.name.split(' ')[0]}</span>
                </button>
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
                    if (page === 'admin' || page === 'profile') go('home');
                  }}
                >
                  <LogOut size={15} aria-hidden="true" />
                </button>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm desktop-only"
                  onClick={() => onOpenAuth('login')}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm desktop-only"
                  style={{ color: 'var(--blue-700)' }}
                  onClick={() => onOpenAuth('register')}
                >
                  Register
                </button>
              </>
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
          <nav className="mobile-drawer" aria-label="Mobile menu">
            {navItems.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                className={`nav-link${page === id ? ' is-active' : ''}`}
                aria-current={page === id ? 'page' : undefined}
                onClick={() => go(id)}
              >
                <Icon size={17} aria-hidden="true" />
                {label}
              </button>
            ))}
            <hr className="divider" />
            <button type="button" className="btn btn-primary" onClick={() => go('request')}>
              <PlusCircle size={16} aria-hidden="true" />
              Request Legal Aid
            </button>
            {user ? (
              <>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => go('profile')}
                >
                  <User size={16} aria-hidden="true" />
                  Account &amp; Profile
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => {
                    logout();
                    setMenuOpen(false);
                    if (page === 'admin' || page === 'profile') go('home');
                  }}
                >
                  <LogOut size={16} aria-hidden="true" />
                  Sign Out ({user.name})
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenAuth('login');
                  }}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  style={{ color: 'var(--blue-700)' }}
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenAuth('register');
                  }}
                >
                  Create Free Account
                </button>
              </>
            )}
          </nav>
        )}
      </header>

      {/* One-thumb bottom quick navigation for mobile screens */}
      <nav className="mobile-bottom-nav" aria-label="Quick mobile">
        <button
          type="button"
          className={`bottom-nav-btn${page === 'home' ? ' is-active' : ''}`}
          aria-current={page === 'home' ? 'page' : undefined}
          onClick={() => go('home')}
        >
          <Home size={18} aria-hidden="true" />
          <span>Home</span>
        </button>
        <button
          type="button"
          className={`bottom-nav-btn${page === 'rights' ? ' is-active' : ''}`}
          aria-current={page === 'rights' ? 'page' : undefined}
          onClick={() => go('rights')}
        >
          <BookOpen size={18} aria-hidden="true" />
          <span>Rights</span>
        </button>
        <button
          type="button"
          className="bottom-nav-btn bottom-nav-btn--cta"
          onClick={() => go('request')}
        >
          <span className="bottom-nav-pill">
            <PlusCircle size={18} aria-hidden="true" />
          </span>
          <span>Get Aid</span>
        </button>
        <button
          type="button"
          className={`bottom-nav-btn${page === 'cases' ? ' is-active' : ''}`}
          aria-current={page === 'cases' ? 'page' : undefined}
          onClick={() => go('cases')}
        >
          <Briefcase size={18} aria-hidden="true" />
          <span>Cases</span>
        </button>
        <button
          type="button"
          className={`bottom-nav-btn${menuOpen ? ' is-active' : ''}`}
          onClick={() => setMenuOpen((o) => !o)}
        >
          <Menu size={18} aria-hidden="true" />
          <span>More</span>
        </button>
      </nav>
    </>
  );
}
