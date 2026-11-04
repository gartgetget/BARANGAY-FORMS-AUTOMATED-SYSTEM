import React from 'react';
import { User, Language } from '../types.ts';
import { Shield, User as UserIcon, LogOut, Globe, CheckCircle, FileText } from 'lucide-react';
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

  // Keep the admin request dashboard as the landing page while exposing survey results.
  const subnavItems: Array<SubNavItem | null> = isAdmin
    ? [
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
        {
          id: 'architecture',
          label: isFil ? 'Arkitektura' : 'Architecture',
          onClick: () => onNavigate('architecture'),
          active: activeSection === 'architecture',
        },
      ];

  const visibleSubnavItems = subnavItems.filter((item): item is SubNavItem => item !== null);

  return (
    <header className="sticky top-0 z-30 bg-emerald-950 text-white shadow-md border-b border-emerald-900">
      {/* Top Advisory Strip for Low Digital Literacy & Office Hours */}
      <div className="bg-emerald-900/90 text-emerald-100 text-xs py-1.5 px-4 border-b border-emerald-800/60">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-semibold text-amber-300 shrink-0">
              {isFil ? 'Oras ng Tanggapan:' : 'Office Schedule:'}
            </span>
            {/* Short schedule for mobile */}
            <span className="sm:hidden truncate">
              {isFil
                ? 'Lun-Huw 8:00 AM - 5:00 PM · Biy. Half-day · Sab-Linggo Sarado'
                : 'Mon-Thu 8:00 AM - 5:00 PM · Fri Half-day · Sat-Sun Closed'}
            </span>
            {/* Full schedule for tablet/desktop */}
            <span className="hidden sm:inline">
              {isFil
                ? 'Lunes-Huwebes 8:00 AM - 5:00 PM | Biyernes 8:00 AM - 12:00 PM (Half-day) | Sabado-Linggo Sarado'
                : 'Mon-Thu 8:00 AM - 5:00 PM | Fri 8:00 AM - 12:00 PM (Half-day) | Sat-Sun Closed'}
            </span>
          </div>
          <div className="hidden sm:flex items-center gap-2 text-[11px] text-emerald-200 shrink-0">
            <Shield className="w-3.5 h-3.5 text-amber-300" />
            <span>{isFil ? 'Pantay na Serbisyo (First-Come, First-Served)' : 'Fair Service (First-Come, First-Served)'}</span>
          </div>
        </div>
      </div>

      {/* Main Top Bar: 3-Zone Contract */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
        {/* Zone 1: Logo / Wordmark / Brand */}
        <button
          onClick={() => onNavigate('documents')}
          className="flex items-center gap-2.5 text-left focus:outline-none group min-w-0"
        >
          <img
            src={logoUrl}
            alt="Barangay Kaong logo"
            className="w-10 h-10 rounded-full bg-white object-cover object-center shadow-inner shrink-0 group-hover:scale-105 transition-transform ring-1 ring-emerald-800"
          />
          <div className="leading-tight min-w-0">
            <div className="font-bold text-sm sm:text-base lg:text-lg tracking-tight text-white whitespace-nowrap flex items-center gap-1.5 min-w-0">
              <span className="truncate">Barangay Kaong</span>
              <span className="hidden sm:inline text-amber-400 text-xs font-normal px-1.5 py-0.5 rounded bg-emerald-900 border border-emerald-800 shrink-0">
                Silang, Cavite
              </span>
            </div>
            {/* Short subtitle for mobile */}
            <div className="text-[11px] sm:hidden text-emerald-200 truncate max-w-[160px]">
              {isFil ? 'Sistemang Kahilingan' : 'Document Request System'}
            </div>
            {/* Full subtitle for larger screens */}
            <div className="hidden sm:block text-xs text-emerald-200 truncate max-w-[240px]">
              {isFil ? 'Sistemang Kahilingan ng Dokumento' : 'Document Request & Processing System'}
            </div>
          </div>
        </button>

        {/* Zone 2: Navigation Links (desktop) */}
        {!isAdmin && (
          <nav className={`hidden xl:flex items-center ${canManageRequests ? 'gap-3 2xl:gap-4' : 'gap-4 2xl:gap-6'} text-[13px] font-medium`}>
            <button
          onClick={() => (isAdmin ? undefined : onNavigate('documents'))}
              className={`transition-colors whitespace-nowrap hover:text-amber-300 ${
                activeSection === 'documents' ? 'text-amber-400 font-semibold border-b-2 border-amber-400 pb-0.5' : 'text-emerald-100'
              }`}
            >
              {canManageRequests
                ? (isFil ? 'Mga Dokumento' : 'Documents')
                : (isFil ? 'Mga Dokumento at Kahingian' : 'Documents & Requirements')}
            </button>
            <button
              onClick={() => onNavigate('fairness')}
              className={`transition-colors whitespace-nowrap hover:text-amber-300 ${
                activeSection === 'fairness' ? 'text-amber-400 font-semibold border-b-2 border-amber-400 pb-0.5' : 'text-emerald-100'
              }`}
            >
              {canManageRequests
                ? (isFil ? 'Iskedyul' : 'Schedule')
                : (isFil ? 'Patakaran sa Pagproseso' : 'Processing Policy & Hours')}
            </button>
            <button
              onClick={() => onNavigate('architecture')}
              className={`transition-colors whitespace-nowrap hover:text-amber-300 ${
                activeSection === 'architecture' ? 'text-amber-400 font-semibold border-b-2 border-amber-400 pb-0.5' : 'text-emerald-100'
              }`}
            >
              {canManageRequests
                ? (isFil ? 'Arkitektura' : 'Architecture')
                : (isFil ? 'Arkitektura at Agile (Siklo 1)' : 'Agile & TAM Architecture')}
            </button>
            {user && (
                <button
                  onClick={() => onNavigate('evaluation')}
                  className={`transition-colors whitespace-nowrap hover:text-amber-300 ${
                    activeSection === 'evaluation' ? 'text-amber-400 font-semibold border-b-2 border-amber-400 pb-0.5' : 'text-emerald-100'
                  }`}
                >
                  TAM Survey
                </button>
            )}
            {canManageRequests && (
              <button
                onClick={() => onNavigate('admin-requests')}
                className={`transition-colors whitespace-nowrap hover:text-amber-300 ${
                  activeSection === 'admin-requests' ? 'text-amber-400 font-semibold border-b-2 border-amber-400 pb-0.5' : 'text-emerald-100'
                }`}
              >
                {isFil ? 'Pamamahala' : 'Manage'}
              </button>
            )}
          </nav>
        )}
        {isAdmin && (
          <nav className="hidden xl:flex items-center gap-4 text-[13px] font-medium">
            <button
              onClick={() => onNavigate('admin-requests')}
              className={`transition-colors whitespace-nowrap hover:text-amber-300 ${
                activeSection === 'admin-requests' ? 'text-amber-400 font-semibold border-b-2 border-amber-400 pb-0.5' : 'text-emerald-100'
              }`}
            >
              {isFil ? 'Pamamahala' : 'Manage'}
            </button>
            <button
              onClick={() => onNavigate('evaluation')}
              className={`transition-colors whitespace-nowrap hover:text-amber-300 ${
                activeSection === 'evaluation' ? 'text-amber-400 font-semibold border-b-2 border-amber-400 pb-0.5' : 'text-emerald-100'
              }`}
            >
              TAM Survey
            </button>
          </nav>
        )}

        {/* Zone 3: Language Toggle & User Auth Action */}
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          {/* Language Switcher */}
          <button
            onClick={onLanguageToggle}
            className="flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-emerald-900 hover:bg-emerald-800 text-emerald-100 border border-emerald-700/60 transition-colors shrink-0"
            title={isFil ? 'Switch to English' : 'Lumipat sa Filipino'}
          >
            <Globe className="w-3.5 h-3.5 text-amber-300" />
            <span>{language.toUpperCase()}</span>
          </button>

          {/* User Status / Login Button */}
          {user ? (
            <div className="flex items-center gap-2">
              <div className="hidden md:flex flex-col text-right leading-tight min-w-0">
                <span className="text-xs font-semibold text-white max-w-[140px] truncate">{user.full_name}</span>
                <span className="text-[10px] text-amber-300 font-medium capitalize flex items-center justify-end gap-1">
                  {user.role === 'admin' ? 'Punong Barangay / Admin' : user.role === 'staff' ? 'Kawani ng Barangay' : 'Residente'}
                  <CheckCircle className="w-3 h-3 text-emerald-400 inline" />
                </span>
              </div>
              {onOpenMyRequests && (
                <button
                  onClick={onOpenMyRequests}
                  className="px-2 sm:px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-emerald-900 hover:bg-emerald-800 text-amber-300 border border-emerald-700/60 transition-colors flex items-center gap-1.5 shrink-0 min-h-[32px]"
                  title={isFil ? 'Aking mga Kahilingan' : 'My Requests'}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{isFil ? 'Aking Kahilingan' : 'My Requests'}</span>
                </button>
              )}
              <button
                onClick={onLogout}
                className="p-2 text-emerald-200 hover:text-red-300 hover:bg-emerald-900 rounded-lg transition-colors shrink-0"
                title={isFil ? `Mag-logout bilang ${user.full_name}` : `Log out ${user.full_name}`}
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              onClick={onOpenAuth}
              className="flex items-center gap-2 px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-emerald-950 bg-amber-400 hover:bg-amber-300 active:scale-95 rounded-lg shadow-sm transition-all shrink-0"
            >
              <UserIcon className="w-4 h-4" />
              <span className="sm:hidden">Sign In</span>
              <span className="hidden sm:inline">{isFil ? 'Mag-sign In / Rehistro' : 'Sign In / Register'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile / Tablet Subnav Strip */}
      {visibleSubnavItems.length > 0 && (
        <nav className={`xl:hidden ${canManageRequests ? 'grid grid-cols-2 sm:grid-cols-5' : 'flex'} items-stretch bg-emerald-950/95 border-t border-emerald-800 text-[11px] sm:text-xs py-1.5 px-2`}>
          {visibleSubnavItems.map((item) => (
            <button
              key={item.id}
              onClick={item.onClick}
              className={`${canManageRequests ? 'min-w-0 px-2 py-2 text-center' : 'flex-1 min-w-0 px-1.5 py-1 truncate'} rounded ${
                item.accent
                  ? 'text-amber-300 font-semibold bg-emerald-900/60'
                  : item.active
                    ? 'text-amber-400 font-bold bg-emerald-900'
                    : 'text-emerald-200'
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
