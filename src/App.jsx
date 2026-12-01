import React, { useState, useEffect, Suspense, lazy, useMemo } from 'react';
import { useLenis } from './hooks/useLenis';
import { translations } from './translations/content';
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import Services from './components/Services';
import Pricing from './components/Pricing';
import Process from './components/Process';
import TechStack from './components/TechStack';
import Testimonials from './components/Testimonials';
import FAQ from './components/FAQ';
import CtaBanner from './components/CtaBanner';
import Footer from './components/Footer';
import FloatingWhatsApp from './components/FloatingWhatsApp';
import { updatePageSEO } from './utils/seo';
import { fetchApprovedTestimonials } from './services/testimonialService';

// Lazy-loaded components for optimal bundle splitting & performance
const Projects = lazy(() => import('./components/Projects'));
const Contact = lazy(() => import('./components/Contact'));
const ChatWidget = lazy(() => import('./components/ChatWidget'));
const Privacy = lazy(() => import('./components/Privacy'));
const NotFound = lazy(() => import('./components/NotFound'));
const ReviewPage = lazy(() => import('./components/ReviewPage'));
const AdminLogin = lazy(() => import('./components/AdminLogin'));
const AdminDashboard = lazy(() => import('./components/AdminDashboard'));
const AdminLeads = lazy(() => import('./components/AdminLeads'));
const AdminChats = lazy(() => import('./components/AdminChats'));
const AdminKnowledge = lazy(() => import('./components/AdminKnowledge'));
const AdminTestimonials = lazy(() => import('./components/AdminTestimonials'));
const AdminGuard = lazy(() => import('./components/AdminGuard'));
import { AdminAuthProvider } from './context/AdminAuthContext';

// Lightweight skeletons for smooth route transitions
const RouteSkeleton = () => (
  <div className="min-h-[70vh] max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-32 pb-20 animate-pulse">
    <div className="h-4 bg-white/10 rounded w-28 mb-6" />
    <div className="h-10 bg-white/10 rounded-xl w-64 mb-4" />
    <div className="h-4 bg-white/5 rounded w-96 max-w-full mb-12" />
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      <div className="h-64 bg-white/[0.03] border border-white/5 rounded-2xl" />
      <div className="h-64 bg-white/[0.03] border border-white/5 rounded-2xl" />
      <div className="h-64 bg-white/[0.03] border border-white/5 rounded-2xl" />
    </div>
  </div>
);

const SectionSkeleton = () => (
  <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 animate-pulse">
    <div className="h-4 bg-white/10 rounded w-24 mx-auto mb-3" />
    <div className="h-8 bg-white/10 rounded-xl w-64 mx-auto mb-10" />
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <div className="h-72 bg-white/[0.03] border border-white/5 rounded-2xl" />
      <div className="h-72 bg-white/[0.03] border border-white/5 rounded-2xl" />
    </div>
  </div>
);

const getQueryParam = (param) => {
  if (typeof window === 'undefined') return null;
  const search = window.location.search;
  const params = new URLSearchParams(search);
  if (params.get(param)) return params.get(param);

  if (window.location.hash.includes('?')) {
    const hashQuery = window.location.hash.split('?')[1];
    const hashParams = new URLSearchParams(hashQuery);
    return hashParams.get(param);
  }
  return null;
};

const resolveRoute = (path = '/', hash = '') => {
  if (path === '/admin/login' || hash.includes('/admin/login')) return '/admin/login';
  if (path.includes('/admin/chats') || hash.includes('/admin/chats')) return '/admin/chats';
  if (path.includes('/admin/knowledge') || hash.includes('/admin/knowledge')) return '/admin/knowledge';
  if (path.includes('/admin/testimonials') || hash.includes('/admin/testimonials')) return '/admin/testimonials';
  if (path.includes('/admin/leads') || hash.includes('/admin/leads')) return '/admin/leads';
  if (path === '/admin' || hash === '#admin' || path.startsWith('/admin')) return '/admin';
  if (path === '/contact' || hash.includes('/contact')) return '/contact';
  if (path === '/privacy' || hash.includes('/privacy')) return '/privacy';
  if (path === '/projects') return '/projects';
  if (path.startsWith('/review') || hash.includes('/review')) return '/review';
  if (path === '/' || path === '') return '/';
  return '/404';
};

export function App() {
  const [lang, setLang] = useState(() => {
    if (typeof window === 'undefined') return 'en';
    const langParam = getQueryParam('lang');
    if (langParam === 'ar') return 'ar';
    return 'en';
  });

  const [currentRoute, setCurrentRoute] = useState(() => {
    if (typeof window === 'undefined') return '/';
    return resolveRoute(window.location.pathname, window.location.hash);
  });

  const [activePlan, setActivePlan] = useState(() => getQueryParam('plan'));
  const [activeProject, setActiveProject] = useState(() => getQueryParam('project'));
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [shouldLoadChat, setShouldLoadChat] = useState(false);
  const [approvedTestimonials, setApprovedTestimonials] = useState([]);

  // Fetch approved testimonials dynamically from Supabase
  useEffect(() => {
    let isMounted = true;
    fetchApprovedTestimonials().then((data) => {
      if (isMounted && Array.isArray(data)) {
        setApprovedTestimonials(data);
      }
    });
    return () => {
      isMounted = false;
    };
  }, []);

  // Defer ChatWidget loading until page is idle or on first user interaction
  useEffect(() => {
    let triggered = false;
    const trigger = () => {
      if (triggered) return;
      triggered = true;
      setShouldLoadChat(true);
      window.removeEventListener('scroll', trigger);
      window.removeEventListener('mousemove', trigger);
      window.removeEventListener('touchstart', trigger);
      window.removeEventListener('keydown', trigger);
    };

    window.addEventListener('scroll', trigger, { passive: true, once: true });
    window.addEventListener('mousemove', trigger, { passive: true, once: true });
    window.addEventListener('touchstart', trigger, { passive: true, once: true });
    window.addEventListener('keydown', trigger, { passive: true, once: true });

    let idleId;
    let timerId;
    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      idleId = window.requestIdleCallback(() => trigger(), { timeout: 3500 });
    } else {
      timerId = setTimeout(trigger, 3000);
    }

    return () => {
      window.removeEventListener('scroll', trigger);
      window.removeEventListener('mousemove', trigger);
      window.removeEventListener('touchstart', trigger);
      window.removeEventListener('keydown', trigger);
      if (idleId && 'cancelIdleCallback' in window) window.cancelIdleCallback(idleId);
      if (timerId) clearTimeout(timerId);
    };
  }, []);

  // Listen to browser navigation changes
  useEffect(() => {
    const checkRoute = () => {
      const nextRoute = resolveRoute(window.location.pathname, window.location.hash);
      setCurrentRoute(nextRoute);

      if (nextRoute === '/contact') {
        setActivePlan(getQueryParam('plan'));
        setActiveProject(getQueryParam('project'));
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (nextRoute === '/projects') {
        setTimeout(() => {
          const el = document.getElementById('projects');
          if (el) el.scrollIntoView({ behavior: 'smooth' });
        }, 100);
      } else if (nextRoute === '/' && window.location.hash) {
        const id = window.location.hash.replace('#', '').split('?')[0];
        setTimeout(() => {
          const el = document.getElementById(id);
          if (el) el.scrollIntoView({ behavior: 'smooth' });
        }, 100);
      }
    };

    window.addEventListener('popstate', checkRoute);
    window.addEventListener('hashchange', checkRoute);
    return () => {
      window.removeEventListener('popstate', checkRoute);
      window.removeEventListener('hashchange', checkRoute);
    };
  }, []);

  // Handle HTML dir and lang attributes + dynamic SEO updates
  useEffect(() => {
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
    updatePageSEO(currentRoute, lang);
  }, [lang, currentRoute]);

  const toggleLanguage = () => {
    setLang((prev) => (prev === 'en' ? 'ar' : 'en'));
  };

  const navigateTo = (route) => {
    window.history.pushState({}, '', route);
    const baseRoute = route.split('?')[0].split('#')[0] || '/';
    const nextRoute = resolveRoute(baseRoute, window.location.hash);
    setCurrentRoute(nextRoute);

    if (baseRoute === '/contact') {
      setActivePlan(getQueryParam('plan'));
      setActiveProject(getQueryParam('project'));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (baseRoute === '/projects') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const currentTranslations = translations[lang] || translations.en;

  useLenis();

  const [scrollProgress, setScrollProgress] = useState(0);
  useEffect(() => {
    const handleScroll = () => {
      const total = document.documentElement.scrollHeight - window.innerHeight;
      setScrollProgress(total > 0 ? (window.scrollY / total) * 100 : 0);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Dynamically include testimonials link in Navbar and Footer ONLY if there is at least one approved testimonial
  const hasApprovedTestimonials = approvedTestimonials.length > 0;

  const enhancedTranslations = useMemo(() => {
    if (!hasApprovedTestimonials) return currentTranslations;

    const baseLinks = [...(currentTranslations.nav?.links || [])];
    const testimonialLink = {
      name: lang === 'ar' ? 'آراء العملاء' : 'Testimonials',
      href: '#testimonials',
    };

    if (!baseLinks.some((l) => l.href === '#testimonials')) {
      const contactIdx = baseLinks.findIndex((l) => l.href === '/contact');
      if (contactIdx !== -1) {
        baseLinks.splice(contactIdx, 0, testimonialLink);
      } else {
        baseLinks.push(testimonialLink);
      }
    }

    return {
      ...currentTranslations,
      nav: {
        ...currentTranslations.nav,
        links: baseLinks,
      },
    };
  }, [currentTranslations, hasApprovedTestimonials, lang]);

  // Render Protected Admin Views
  if (currentRoute.startsWith('/admin')) {
    return (
      <AdminAuthProvider onNavigate={navigateTo}>
        <div
          className={`min-h-screen bg-[#0A0A0A] text-[#A1A1AA] font-body selection:bg-[#00FF88] selection:text-[#0A0A0A] ${
            lang === 'ar' ? 'font-arabic' : 'font-body'
          }`}
        >
          <Suspense fallback={<RouteSkeleton />}>
            {currentRoute === '/admin/login' ? (
              <AdminLogin
                t={enhancedTranslations}
                currentLang={lang}
                onToggleLang={toggleLanguage}
                onBackToSite={() => navigateTo('/')}
                onNavigate={navigateTo}
              />
            ) : currentRoute === '/admin' ? (
              <AdminGuard onNavigate={navigateTo}>
                <AdminDashboard
                  t={enhancedTranslations}
                  currentLang={lang}
                  onToggleLang={toggleLanguage}
                  onBackToSite={() => navigateTo('/')}
                  onNavigate={navigateTo}
                />
              </AdminGuard>
            ) : currentRoute === '/admin/leads' ? (
              <AdminGuard onNavigate={navigateTo}>
                <AdminLeads
                  t={enhancedTranslations}
                  currentLang={lang}
                  onToggleLang={toggleLanguage}
                  onBackToSite={() => navigateTo('/')}
                  onNavigate={navigateTo}
                />
              </AdminGuard>
            ) : currentRoute === '/admin/chats' ? (
              <AdminGuard onNavigate={navigateTo}>
                <AdminChats
                  t={enhancedTranslations}
                  currentLang={lang}
                  onToggleLang={toggleLanguage}
                  onBackToSite={() => navigateTo('/')}
                  onNavigate={navigateTo}
                />
              </AdminGuard>
            ) : currentRoute === '/admin/knowledge' ? (
              <AdminGuard onNavigate={navigateTo}>
                <AdminKnowledge
                  t={enhancedTranslations}
                  currentLang={lang}
                  onToggleLang={toggleLanguage}
                  onBackToSite={() => navigateTo('/')}
                  onNavigate={navigateTo}
                />
              </AdminGuard>
            ) : currentRoute === '/admin/testimonials' ? (
              <AdminGuard onNavigate={navigateTo}>
                <AdminTestimonials
                  t={enhancedTranslations}
                  currentLang={lang}
                  onToggleLang={toggleLanguage}
                  onBackToSite={() => navigateTo('/')}
                  onNavigate={navigateTo}
                />
              </AdminGuard>
            ) : (
              <AdminGuard onNavigate={navigateTo}>
                <AdminDashboard
                  t={enhancedTranslations}
                  currentLang={lang}
                  onToggleLang={toggleLanguage}
                  onBackToSite={() => navigateTo('/')}
                  onNavigate={navigateTo}
                />
              </AdminGuard>
            )}
          </Suspense>
        </div>
      </AdminAuthProvider>
    );
  }

  return (
    <div
      className={`min-h-screen bg-[#0A0A0A] text-[#A1A1AA] font-body selection:bg-[#00FF88] selection:text-[#0A0A0A] ${
        lang === 'ar' ? 'font-arabic' : 'font-body'
      }`}
    >
      <div
        className="nav-progress-bar"
        style={{ width: `${scrollProgress}%` }}
        aria-hidden="true"
      />
      {/* Accessibility: Skip to Content link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[100] focus:px-4 focus:py-2.5 focus:bg-[#00FF88] focus:text-[#0A0A0A] focus:font-bold focus:rounded-xl focus:shadow-[0_0_20px_rgba(0,255,136,0.5)] focus:outline-none"
      >
        {enhancedTranslations.common?.skipToContent || (lang === 'ar' ? 'تخطّ إلى المحتوى' : 'Skip to content')}
      </a>

      {/* Sticky Blurred Navbar */}
      <Navbar
        t={enhancedTranslations}
        currentLang={lang}
        onToggleLang={toggleLanguage}
        currentRoute={currentRoute}
        onNavigate={navigateTo}
        onMenuToggle={setMobileMenuOpen}
      />

      {/* Main Content Area */}
      <main id="main-content" tabIndex="-1" className="focus:outline-none">
        {currentRoute === '/contact' ? (
          <div className="pt-24">
            <Suspense fallback={<RouteSkeleton />}>
              <Contact
                t={enhancedTranslations}
                currentLang={lang}
                initialPlan={activePlan}
                initialProject={activeProject}
                onClearPlan={() => setActivePlan(null)}
                onBackToHome={() => navigateTo('/')}
                onNavigate={navigateTo}
              />
            </Suspense>
          </div>
        ) : currentRoute === '/projects' ? (
          <div className="pt-24">
            <Suspense fallback={<RouteSkeleton />}>
              <Projects t={enhancedTranslations} currentLang={lang} onNavigate={navigateTo} isStandalonePage={true} />
            </Suspense>
          </div>
        ) : currentRoute === '/privacy' ? (
          <Suspense fallback={<RouteSkeleton />}>
            <Privacy
              t={enhancedTranslations}
              currentLang={lang}
              onBackToHome={() => navigateTo('/')}
            />
          </Suspense>
        ) : currentRoute === '/review' ? (
          <Suspense fallback={<RouteSkeleton />}>
            <ReviewPage
              t={enhancedTranslations}
              currentLang={lang}
              onNavigate={navigateTo}
            />
          </Suspense>
        ) : currentRoute === '/404' ? (
          <Suspense fallback={<RouteSkeleton />}>
            <NotFound
              t={enhancedTranslations}
              currentLang={lang}
              onBackToHome={() => navigateTo('/')}
              onNavigateToContact={() => navigateTo('/contact')}
            />
          </Suspense>
        ) : (
          /* Homepage sections */
          <>
            <Hero t={enhancedTranslations} onNavigate={navigateTo} />
            <Services t={enhancedTranslations} onNavigate={navigateTo} />
            <Suspense fallback={<SectionSkeleton />}>
              <Projects t={enhancedTranslations} currentLang={lang} onNavigate={navigateTo} />
            </Suspense>
            <Pricing t={enhancedTranslations} currentLang={lang} onNavigate={navigateTo} />
            <Process t={enhancedTranslations} />
            <TechStack t={enhancedTranslations} />
            {hasApprovedTestimonials && (
              <Testimonials
                t={enhancedTranslations}
                currentLang={lang}
                testimonials={approvedTestimonials}
              />
            )}
            <FAQ t={enhancedTranslations} />
            <CtaBanner t={enhancedTranslations} onNavigate={navigateTo} />
          </>
        )}
      </main>

      {/* Footer */}
      <Footer t={enhancedTranslations} onNavigate={navigateTo} />

      {/* Floating Action Elements */}
      <FloatingWhatsApp t={currentTranslations} currentLang={lang} hidden={mobileMenuOpen} />
      {shouldLoadChat && (
        <Suspense fallback={null}>
          <ChatWidget t={currentTranslations} currentLang={lang} hidden={mobileMenuOpen} />
        </Suspense>
      )}
    </div>
  );
}

export default App;
