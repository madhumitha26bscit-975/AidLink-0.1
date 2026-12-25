import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from './api.js';
import AuthDialog from './components/AuthDialog.jsx';
import EmergencyBanner from './components/EmergencyBanner.jsx';
import Footer from './components/Footer.jsx';
import GuideReaderDialog from './components/GuideReaderDialog.jsx';
import Navbar from './components/Navbar.jsx';
import ToastRegion from './components/ToastRegion.jsx';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import AdminDashboardPage from './pages/AdminDashboardPage.jsx';
import AidRequestPage from './pages/AidRequestPage.jsx';
import CasesPage from './pages/CasesPage.jsx';
import DirectoryPage from './pages/DirectoryPage.jsx';
import EligibilityPage from './pages/EligibilityPage.jsx';
import HomePage from './pages/HomePage.jsx';
import RightsPage from './pages/RightsPage.jsx';
import TemplatesPage from './pages/TemplatesPage.jsx';
import WorkshopsPage from './pages/WorkshopsPage.jsx';

const PAGE_TITLES = {
  home: 'AidLink — Legal Awareness & Legal Aid',
  rights: 'Know Your Rights | AidLink',
  eligibility: 'Free Legal Aid Eligibility | AidLink',
  directory: 'Legal Aid Directory | AidLink',
  request: 'Request Legal Aid | AidLink',
  cases: 'Case Tracker | AidLink',
  templates: 'Document Builder | AidLink',
  workshops: 'Workshops & Camps | AidLink',
  admin: 'Admin Console | AidLink',
};

function AidLinkShell() {
  const { user } = useAuth();
  const [page, setPage] = useState('home');
  const [rightsCategory, setRightsCategory] = useState('All');
  const [requestPrefill, setRequestPrefill] = useState(null);
  const [authDialog, setAuthDialog] = useState({ open: false, mode: 'login' });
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

  const handleRequestAid = useCallback((category, title = '', eligibility_flag = 'not_checked', preferred_clinic_id = null, preferred_lawyer_id = null) => {
    setRequestPrefill({ category, title, eligibility_flag, preferred_clinic_id, preferred_lawyer_id });
    setPage('request');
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
      setAuthDialog({ open: true, mode: 'login' });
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
  }, [user, notify]);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <EmergencyBanner />
      <Navbar
        page={page}
        onNavigate={navigate}
        onOpenAuth={(mode = 'login') => setAuthDialog({ open: true, mode })}
      />

      <main id="main-content" tabIndex={-1} style={{ flex: 1 }}>
        {page === 'home' && (
          <HomePage
            onNavigate={navigate}
            onOpenGuide={handleOpenGuide}
            onRequestAid={handleRequestAid}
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
          <EligibilityPage onRequestAid={handleRequestAid} onNavigate={navigate} />
        )}
        {page === 'directory' && (
          <DirectoryPage onRequestAid={handleRequestAid} />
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
            onOpenAuth={(mode = 'login') => setAuthDialog({ open: true, mode })}
            notify={notify}
          />
        )}
        {page === 'templates' && (
          <TemplatesPage notify={notify} />
        )}
        {page === 'workshops' && (
          <WorkshopsPage notify={notify} />
        )}
        {page === 'admin' && (
          <AdminDashboardPage
            notify={notify}
            onGuidesChanged={() => setGuidesRefreshKey((k) => k + 1)}
          />
        )}
      </main>

      <Footer onNavigate={navigate} />

      <AuthDialog
        open={authDialog.open}
        initialMode={authDialog.mode}
        onClose={() => setAuthDialog((prev) => ({ ...prev, open: false }))}
        onSuccess={(u, mode) => {
          notify(mode === 'register' ? `Welcome to AidLink, ${u.name}!` : `Signed in as ${u.name} (${u.role}).`, 'success');
          if (u.role === 'admin' && page === 'home') setPage('admin');
        }}
      />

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
