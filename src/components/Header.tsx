import React from 'react';
import { User, Language } from '../types.ts';
import {
  Shield,
  User as UserIcon,
  LogOut,
  Globe,
  CheckCircle,
  FileText,
  Clock3,
  ClipboardList,
  ClipboardCheck,
  Sun,
  Moon,
  LayoutDashboard,
  type LucideIcon,
} from 'lucide-react';
import logoUrl from '../assets/images/logo.png';

interface HeaderProps {
  user: User | null;
  language: Language;
  onLanguageToggle: () => void;
  onOpenAuth: () => void;
  onOpenMyRequests?: () => void;
  onLogout: () => void;
  activeSection: string;
  onNavigate: (section: string) => void;
}

interface SubNavItem {
  id: string;
  label: string;
  onClick: () => void;
  active: boolean;
  accent?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  user,
  language,
  onLanguageToggle,
  onOpenAuth,
  onOpenMyRequests,
  onLogout,
  activeSection,
  onNavigate,
}) => {
  const isFil = language === 'fil';
  const isAdmin = user?.role === 'admin';
  const canManageRequests = user?.role === 'staff';

  const [darkMode, setDarkMode] = React.useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      const stored = window.localStorage.getItem('theme');
      if (stored === 'dark') return true;
      if (stored === 'light') return false;
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    } catch {
      return false;
    }
  });

  React.useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      window.localStorage.setItem('theme', darkMode ? 'dark' : 'light');
    } catch {
      void 0;
    }
  }, [darkMode]);

  // Keep dashboard, request management, and survey navigation separate for staff and admins.
  const subnavItems: Array<SubNavItem | null> = isAdmin
    ? [
        {
          id: 'dashboard',
          label: 'Dashboard',
          onClick: () => onNavigate('dashboard'),
          active: activeSection === 'dashboard',
        },
        {
          id: 'admin-requests',
          label: isFil ? 'Pamamahala' : 'Manage',
          onClick: () => onNavigate('admin-requests'),
          active: activeSection === 'admin-requests',
        },
        {
          id: 'evaluation',
          label: isFil ? 'TAM Survey' : 'TAM Survey',
          onClick: () => onNavigate('evaluation'),
          active: activeSection === 'evaluation',
        },
      ]
    : [
      canManageRequests
        ? {
            id: 'dashboard',
            label: 'Dashboard',
            onClick: () => onNavigate('dashboard'),
            active: activeSection === 'dashboard',
          }
        : null,
        {
          id: 'documents',
          label: isFil ? 'Dokumento' : 'Documents',
          onClick: () => onNavigate('documents'),
          active: activeSection === 'documents',
        },
        user?.role === 'resident' && onOpenMyRequests
          ? {
              id: 'requests',
              label: isFil ? 'Kahilingan' : 'Requests',
              onClick: onOpenMyRequests,
              active: true,
              accent: true,
            }
          : null,
        canManageRequests
          ? {
              id: 'admin-requests',
              label: isFil ? 'Pamamahala' : 'Manage',
              onClick: () => onNavigate('admin-requests'),
              active: activeSection === 'admin-requests',
            }
          : null,
        user
          ? {
              id: 'evaluation',
              label: isFil ? 'TAM Survey' : 'TAM Survey',
              onClick: () => onNavigate('evaluation'),
              active: activeSection === 'evaluation',
            }
          : null,
        {
          id: 'fairness',
          label: isFil ? 'Oras & Patakaran' : 'Schedule',
          onClick: () => onNavigate('fairness'),
          active: activeSection === 'fairness',
        },
      ];

  const visibleSubnavItems = subnavItems.filter((item): item is SubNavItem => item !== null);
  const navIcons: Record<string, LucideIcon> = {
    dashboard: LayoutDashboard,
    documents: FileText,
    requests: ClipboardList,
    'admin-requests': ClipboardCheck,
    evaluation: ClipboardCheck,
    fairness: Clock3,
  };
  return (
    <header className="sticky top-0 z-30 bg-emerald-950 text-white shadow-md border-b border-emerald-900">
      {/* Top Advisory Strip for Low Digital Literacy & Office Hours */}
      <div className="bg-emerald-900/90 text-white text-xs py-1.5 px-4 border-b border-emerald-800/60">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-semibold text-white shrink-0">
              {isFil ? 'Oras ng Tanggapan:' : 'Office Schedule:'}
            </span>
            {/* Short schedule for mobile */}
            <span className="lg:hidden truncate">
              {isFil
                ? 'Lun-Huw 8:00 AM - 5:00 PM · Biy. Half-day · Sab-Linggo Sarado'
                : 'Mon-Thu 8:00 AM - 5:00 PM · Fri Half-day · Sat-Sun Closed'}
            </span>
            {/* Full schedule for tablet/desktop */}
            <span className="hidden lg:inline">
              {isFil
                ? 'Lunes-Huwebes 8:00 AM - 5:00 PM | Biyernes 8:00 AM - 12:00 PM (Half-day) | Sabado-Linggo Sarado'
                : 'Mon-Thu 8:00 AM - 5:00 PM | Fri 8:00 AM - 12:00 PM (Half-day) | Sat-Sun Closed'}
            </span>
          </div>
          <div className="hidden xl:flex items-center gap-2 text-[11px] text-slate-200 shrink-0">
            <Shield className="w-3.5 h-3.5 text-emerald-300" />
            <span>{isFil ? 'Pantay na Serbisyo (First-Come, First-Served)' : 'Fair Service (First-Come, First-Served)'}</span>
          </div>
        </div>
      </div>

      {/* Main Top Bar: 3-Zone Contract */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 sm:py-3 min-h-20 sm:min-h-24 flex items-center justify-between gap-2 sm:gap-4">
        {/* Zone 1: Logo / Wordmark / Brand */}
        <button
          type="button"
          onClick={() => onNavigate(user && user.role !== 'resident' ? 'dashboard' : 'documents')}
          className="flex flex-1 items-center gap-2.5 sm:gap-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 focus-visible:ring-offset-emerald-950 rounded-lg group min-w-0 cursor-pointer"
        >
          <img
            src={logoUrl}
            alt="Barangay Kaong logo"
            className="w-12 h-12 sm:w-16 sm:h-16 lg:w-20 lg:h-20 rounded-full bg-white object-contain object-center p-0.5 shadow-inner shrink-0 group-hover:scale-105 transition-transform ring-1 ring-emerald-800"
          />
          <div className="min-w-0 flex-1 leading-tight">
            <div className="font-bold text-sm sm:text-lg lg:text-xl tracking-tight text-white flex items-center gap-1.5 min-w-0">
              <span className="truncate">Barangay Kaong</span>
              <span className="hidden md:inline text-white text-xs sm:text-sm font-normal px-2 py-0.5 rounded bg-emerald-900 border border-emerald-800 shrink-0">
                Silang, Cavite
              </span>
            </div>
            {/* Short subtitle for mobile */}
            <div className="text-[11px] sm:hidden text-white/90 truncate">
              {isFil ? 'Sistemang Kahilingan' : 'Document Request System'}
            </div>
            {/* Full subtitle for larger screens */}
            <div className="hidden sm:block text-xs sm:text-sm text-white/90 truncate max-w-[280px]">
              {isFil ? 'Sistemang Kahilingan ng Dokumento' : 'Document Request & Processing System'}
            </div>
          </div>
        </button>

        {/* Zone 3: Language Toggle & User Auth Action */}
        <div className="flex items-center gap-1 sm:gap-2 md:gap-3 shrink-0">
          {/* Theme Toggle */}
          <button
            onClick={() => setDarkMode((value) => !value)}
            className="p-2 sm:p-2.5 text-white bg-emerald-900 hover:bg-emerald-800 border border-emerald-700/60 rounded-lg transition-colors shrink-0"
            title={
              darkMode
                ? isFil ? 'Ilipat sa light mode' : 'Switch to light mode'
                : isFil ? 'Ilipat sa dark mode' : 'Switch to dark mode'
            }
            aria-label={
              darkMode
                ? isFil ? 'Ilipat sa light mode' : 'Switch to light mode'
                : isFil ? 'Ilipat sa dark mode' : 'Switch to dark mode'
            }
          >
            {darkMode ? (
              <Sun className="w-4 h-4 sm:w-5 sm:h-5" />
            ) : (
              <Moon className="w-4 h-4 sm:w-5 sm:h-5" />
            )}
          </button>

          {/* Language Switcher */}
          <button
            onClick={onLanguageToggle}
            className="flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-emerald-900 hover:bg-emerald-800 text-white border border-emerald-700/60 transition-colors shrink-0"
            title={isFil ? 'Switch to English' : 'Lumipat sa Filipino'}
          >
            <Globe className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-300" />
            <span>{language.toUpperCase()}</span>
          </button>

          {/* User Status / Login Button */}
          {user ? (
            <div className="flex items-center gap-1 sm:gap-2">
              <div className="hidden md:flex flex-col text-right leading-tight min-w-0">
                <span className="text-sm font-semibold text-white max-w-[160px] truncate">{user.full_name}</span>
                <span className="text-xs text-white/90 font-medium capitalize flex items-center justify-end gap-1">
                  {user.role === 'admin' ? 'Punong Barangay / Admin' : user.role === 'staff' ? 'Kawani ng Barangay' : 'Residente'}
                  <CheckCircle className="w-3.5 h-3.5 text-emerald-400 inline" />
                </span>
              </div>
              {onOpenMyRequests && (
                <button
                  onClick={onOpenMyRequests}
                  className="p-2 sm:px-3 sm:py-2 text-xs sm:text-sm font-semibold rounded-lg bg-emerald-900 hover:bg-emerald-800 text-white border border-emerald-700/60 transition-colors flex items-center gap-1.5 shrink-0"
                  title={isFil ? 'Aking mga Kahilingan' : 'My Requests'}
                >
                  <FileText className="w-4 h-4" />
                  <span className="hidden sm:inline">{isFil ? 'Aking Kahilingan' : 'My Requests'}</span>
                </button>
              )}
              <button
                onClick={onLogout}
                className="p-2 sm:p-2.5 text-white/90 hover:text-red-300 hover:bg-emerald-900 rounded-lg transition-colors shrink-0"
                title={isFil ? `Mag-logout bilang ${user.full_name}` : `Log out ${user.full_name}`}
              >
                <LogOut className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            </div>
          ) : (
            <button
              onClick={onOpenAuth}
              className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 lg:px-5 py-2 sm:py-2.5 text-xs sm:text-sm lg:text-base font-semibold text-white bg-emerald-600 hover:bg-emerald-500 active:scale-95 rounded-lg shadow-sm transition-all shrink-0"
            >
              <UserIcon className="w-4 h-4 sm:w-5 sm:h-5" />
              <span className="hidden min-[400px]:inline">{isFil ? 'Mag-sign In' : 'Sign In'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Desktop Floating Side Navigation */}
      {visibleSubnavItems.length > 0 && (
        <nav
          aria-label={isFil ? 'Pangunahing nabigasyon' : 'Main navigation'}
          className="hidden md:flex fixed right-4 top-1/2 z-40 -translate-y-1/2 flex-col items-end gap-3"
        >
          {visibleSubnavItems.map((item) => (
            <button
              type="button"
              key={item.id}
              onClick={item.onClick}
              aria-label={item.label}
              aria-current={item.active ? 'page' : undefined}
              className={`group relative z-0 flex h-14 w-14 cursor-pointer flex-row-reverse items-center justify-start overflow-hidden rounded-full bg-emerald-950 px-0 text-white shadow-lg transition-[width,background-color] duration-200 hover:z-10 hover:w-60 hover:bg-emerald-900 focus-visible:z-10 focus-visible:w-60 focus-visible:bg-emerald-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-slate-50 ${
                item.active ? 'ring-2 ring-white ring-offset-2 ring-offset-slate-50' : ''
              }`}
            >
              <span className="relative z-10 flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-emerald-950 group-hover:bg-emerald-900">
                {React.createElement(navIcons[item.id] ?? FileText, { className: 'h-5 w-5' })}
              </span>
              <span className="max-w-0 overflow-hidden whitespace-nowrap text-right text-lg font-bold opacity-0 transition-[max-width,opacity] duration-200 group-hover:mr-1 group-hover:max-w-44 group-hover:opacity-100 group-focus-visible:mr-1 group-focus-visible:max-w-44 group-focus-visible:opacity-100">
                {item.label}
              </span>
            </button>
          ))}
        </nav>
      )}

      {/* Mobile / Tablet Subnav Strip */}
      {visibleSubnavItems.length > 0 && (
        <nav aria-label={isFil ? 'Pangunahing nabigasyon' : 'Main navigation'} className={`md:hidden ${canManageRequests ? 'grid grid-cols-2 sm:grid-cols-5' : 'flex'} items-stretch bg-emerald-950/95 border-t border-emerald-800 text-[11px] sm:text-xs py-1.5 px-2`}>
          {visibleSubnavItems.map((item) => (
            <button
              type="button"
              key={item.id}
              onClick={item.onClick}
              className={`cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-400 ${canManageRequests ? 'min-w-0 px-2 py-2 text-center' : 'flex-1 min-w-0 px-1.5 py-1 truncate'} rounded ${
                item.accent
                  ? 'text-white font-semibold bg-emerald-900/60'
                  : item.active
                    ? 'text-white font-bold bg-emerald-900'
                    : 'text-slate-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      )}
    </header>
  );
};
