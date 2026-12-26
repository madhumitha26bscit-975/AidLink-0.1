import { useCallback, useEffect, useState } from 'react';
import { ChevronRight, Home } from 'lucide-react';
import { apiRequest } from './api.js';
import EmergencyBanner from './components/EmergencyBanner.jsx';
import Footer from './components/Footer.jsx';
import GuideReaderDialog from './components/GuideReaderDialog.jsx';
import Navbar from './components/Navbar.jsx';
import ToastRegion from './components/ToastRegion.jsx';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import AdminDashboardPage from './pages/AdminDashboardPage.jsx';
import AidRequestPage from './pages/AidRequestPage.jsx';
import CasesPage from './pages/CasesPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import DirectoryPage from './pages/DirectoryPage.jsx';
import EligibilityPage from './pages/EligibilityPage.jsx';
import FeedbackPage from './pages/FeedbackPage.jsx';
import HomePage from './pages/HomePage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import RightsPage from './pages/RightsPage.jsx';
import TemplatesPage from './pages/TemplatesPage.jsx';
import WorkshopsPage from './pages/WorkshopsPage.jsx';

const PAGE_TITLES = {
  home: 'AidLink — Legal Awareness & Legal Aid',
  dashboard: 'Dashboard | AidLink',
  profile: 'Account & Profile | AidLink',
  login: 'Sign In | AidLink',
  register: 'Create Account | AidLink',
  rights: 'Know Your Rights | AidLink',
  eligibility: 'Free Legal Aid Eligibility | AidLink',
  directory: 'Legal Aid Directory | AidLink',
  request: 'Request Legal Aid | AidLink',
  cases: 'Case Tracker | AidLink',
  templates: 'Document Builder | AidLink',
  workshops: 'Workshops & Camps | AidLink',
  feedback: 'Reviews & Suggestions | AidLink',
  admin: 'Admin Console | AidLink',
};

const PAGE_LABELS = {
  login: 'Sign In',
  dashboard: 'Dashboard',
  profile: 'Account & Profile',
  register: 'Register',
  rights: 'Know Your Rights',
  eligibility: 'Eligibility Checker',
  directory: 'Legal Directory',
  request: 'Request Legal Aid',
  cases: 'Case Tracker',
  templates: 'Document Builder',
  workshops: 'Workshops & Camps',
  feedback: 'Feedback',
  admin: 'Admin Console',
};

function AidLinkShell() {
  const { user } = useAuth();
  const [page, setPage] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('resetToken') ? 'login' : 'home';
  });
  const [authMode, setAuthMode] = useState('login');
  const [resetTokenParam] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('resetToken') || '';
  });
  const [rightsCategory, setRightsCategory] = useState('All');
  const [directoryFilters, setDirectoryFilters] = useState(null);
  const [requestPrefill, setRequestPrefill] = useState(null);
  const [activeGuide, setActiveGuide] = useState(null);
  const [guidesRefreshKey, setGuidesRefreshKey] = useState(0);
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    document.title = PAGE_TITLES[page] || PAGE_TITLES.home;
  }, [page]);

  const notify = useCallback((message, type = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = (id) => setToasts((prev) => prev.filter((t) => t.id !== id));

  const navigate = useCallback((target, opts = {}) => {
    if (opts.category) setRightsCategory(opts.category);
    if (target === 'rights' && !opts.category) setRightsCategory('All');
    setPage(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openAuthPage = useCallback((mode = 'login') => {
    if (mode === 'register') {
      setPage('register');
    } else {
      setAuthMode(mode);
      setPage('login');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleRequestAid = useCallback((category, title = '', eligibility_flag = 'not_checked', preferred_clinic_id = null, preferred_lawyer_id = null) => {
    setRequestPrefill({ category, title, eligibility_flag, preferred_clinic_id, preferred_lawyer_id });
    setPage('request');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleSearchDirectory = useCallback((filters) => {
    setDirectoryFilters(filters);
    setPage('directory');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenGuide = useCallback(async (slugOrId) => {
    try {
      const data = await apiRequest(`/api/guides/${slugOrId}`);
      setActiveGuide(data.guide);
    } catch (err) {
      notify(err.message || 'Could not load guide.', 'error');
    }
  }, [notify]);

  const handleToggleBookmark = useCallback(async (guide) => {
    if (!user) {
      openAuthPage('login');
      notify('Please sign in to save rights guides.', 'info');
      return;
    }
    try {
      const res = await apiRequest(`/api/guides/${guide.id}/bookmark`, { method: 'POST' });
      setActiveGuide((prev) => (prev && prev.id === guide.id ? { ...prev, is_bookmarked: res.bookmarked } : prev));
      setGuidesRefreshKey((k) => k + 1);
      notify(res.bookmarked ? 'Guide saved to your bookmarks.' : 'Removed from saved guides.', 'success');
    } catch (err) {
      notify(err.message, 'error');
    }
  }, [user, notify, openAuthPage]);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <EmergencyBanner />
      <Navbar
        page={page}
        onNavigate={navigate}
        onOpenAuth={openAuthPage}
        onOpenGuide={handleOpenGuide}
      />

      <main id="main-content" tabIndex={-1} style={{ flex: 1 }}>
        {page !== 'home' && page !== 'login' && page !== 'register' && (
          <nav className="breadcrumb-bar no-print" aria-label="Breadcrumb">
            <div className="container breadcrumb-bar__inner">
              <div className="breadcrumb-trail">
                <button type="button" className="breadcrumb-home-btn" onClick={() => navigate('home')}>
                  <Home size={14} aria-hidden="true" />
                  Home
                </button>
                <ChevronRight size={14} aria-hidden="true" />
                <span className="breadcrumb-current">{PAGE_LABELS[page] || page}</span>
              </div>
              <div className="breadcrumb-shortcuts">
                {page !== 'rights' && (
                  <button type="button" className="chip-btn" onClick={() => navigate('rights')}>
                    Rights Guides
                  </button>
                )}
                {page !== 'directory' && (
                  <button type="button" className="chip-btn" onClick={() => navigate('directory')}>
                    Clinics
                  </button>
                )}
                {page !== 'request' && (
                  <button type="button" className="chip-btn" onClick={() => navigate('request')}>
                    Request Aid
                  </button>
                )}
              </div>
            </div>
          </nav>
        )}

        {page === 'login' && (
          <LoginPage
            initialMode={authMode}
            initialResetToken={resetTokenParam}
            onBack={() => navigate('home')}
            onGoRegister={() => openAuthPage('register')}
            notify={notify}
            onSuccess={(u, mode) => {
              notify(
                mode === 'register'
                  ? `Welcome to AidLink, ${u.name}!`
                  : `Signed in as ${u.name} (${u.role}).`,
                'success'
              );
              if (u.role === 'admin') navigate('admin');
              else navigate('dashboard');
            }}
          />
        )}

        {page === 'register' && (
          <RegisterPage
            onBack={() => navigate('home')}
            onGoLogin={() => openAuthPage('login')}
            onSuccess={(u) => {
              notify(`Welcome to AidLink, ${u.name}! Your account is ready.`, 'success');
              navigate('dashboard');
            }}
          />
        )}

        {page === 'dashboard' && (
          <DashboardPage
            onNavigate={navigate}
            onOpenAuth={openAuthPage}
            onOpenGuide={handleOpenGuide}
            onToggleBookmark={handleToggleBookmark}
            onRequestAid={handleRequestAid}
            notify={notify}
            refreshKey={guidesRefreshKey}
          />
        )}

        {page === 'profile' && (
          <ProfilePage
            onOpenAuth={openAuthPage}
            onNavigate={navigate}
            notify={notify}
          />
        )}

        {page === 'home' && (
          <HomePage
            onNavigate={navigate}
            onOpenGuide={handleOpenGuide}
            onRequestAid={handleRequestAid}
            onSearchDirectory={handleSearchDirectory}
          />
        )}
        {page === 'rights' && (
          <RightsPage
            initialCategory={rightsCategory}
            onOpenGuide={handleOpenGuide}
            onToggleBookmark={handleToggleBookmark}
            onRequestAid={handleRequestAid}
            refreshKey={guidesRefreshKey}
          />
        )}
        {page === 'eligibility' && (
          <EligibilityPage onRequestAid={handleRequestAid} onNavigate={navigate} notify={notify} />
        )}
        {page === 'directory' && (
          <DirectoryPage initialFilters={directoryFilters} onRequestAid={handleRequestAid} notify={notify} />
        )}
        {page === 'request' && (
          <AidRequestPage
            prefill={requestPrefill}
            onNavigate={navigate}
            notify={notify}
          />
        )}
        {page === 'cases' && (
          <CasesPage
            onNavigate={navigate}
            onOpenAuth={openAuthPage}
            notify={notify}
          />
        )}
        {page === 'templates' && (
          <TemplatesPage notify={notify} />
        )}
        {page === 'workshops' && (
          <WorkshopsPage notify={notify} />
        )}
        {page === 'feedback' && (
          <FeedbackPage notify={notify} />
        )}
        {page === 'admin' && (
          <AdminDashboardPage
            notify={notify}
            onGuidesChanged={() => setGuidesRefreshKey((k) => k + 1)}
          />
        )}
      </main>

      <Footer onNavigate={navigate} />

      <GuideReaderDialog
        guide={activeGuide}
        onClose={() => setActiveGuide(null)}
        onToggleBookmark={handleToggleBookmark}
        onRequestAid={handleRequestAid}
      />

      <ToastRegion toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AidLinkShell />
    </AuthProvider>
  );
}
