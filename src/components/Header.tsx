import React from 'react';
import { User, Language } from '../types.ts';
import { Shield, User as UserIcon, LogOut, Globe, CheckCircle, FileText } from 'lucide-react';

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

  return (
    <header className="sticky top-0 z-30 bg-emerald-950 text-white shadow-md border-b border-emerald-900">
      {/* Top Advisory Strip for Low Digital Literacy & Office Hours */}
      <div className="bg-emerald-900/90 text-emerald-100 text-xs py-1.5 px-4 border-b border-emerald-800/60">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-amber-300">
              {isFil ? 'Oras ng Tanggapan:' : 'Office Schedule:'}
            </span>
            <span>
              {isFil 
                ? 'Lunes-Huwebes 8:00 AM - 5:00 PM | Biyernes 8:00 AM - 12:00 PM (Half-day) | Sabado-Linggo Sarado' 
                : 'Mon-Thu 8:00 AM - 5:00 PM | Fri 8:00 AM - 12:00 PM (Half-day) | Sat-Sun Closed'}
            </span>
          </div>
          <div className="flex items-center gap-2 text-[11px] text-emerald-200">
            <Shield className="w-3.5 h-3.5 text-amber-300" />
            <span>{isFil ? 'Pantay na Serbisyo (First-Come, First-Served)' : 'Fair Service (First-Come, First-Served)'}</span>
          </div>
        </div>
      </div>

      {/* Main Top Bar: 3-Zone Contract */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* Zone 1: Wordmark / Brand */}
        <button
          onClick={() => onNavigate('documents')}
          className="flex items-center gap-3 text-left focus:outline-none group"
        >
          <div className="w-10 h-10 rounded-full bg-amber-400 text-emerald-950 flex items-center justify-center font-bold text-lg shadow-inner shrink-0 group-hover:scale-105 transition-transform">
            K
          </div>
          <div className="leading-tight">
            <div className="font-bold text-base sm:text-lg tracking-tight text-white flex items-center gap-1.5">
              <span>Barangay Kaong</span>
              <span className="text-amber-400 text-xs font-normal px-1.5 py-0.5 rounded bg-emerald-900 border border-emerald-800">
                Silang, Cavite
              </span>
            </div>
            <div className="text-xs text-emerald-200">
              {isFil ? 'Sistemang Kahilingan ng Dokumento' : 'Document Request & Processing System'}
            </div>
          </div>
        </button>

        {/* Zone 2: Navigation Links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
          <button
            onClick={() => onNavigate('documents')}
            className={`transition-colors whitespace-nowrap hover:text-amber-300 ${
              activeSection === 'documents' ? 'text-amber-400 font-semibold border-b-2 border-amber-400 pb-0.5' : 'text-emerald-100'
            }`}
          >
            {isFil ? 'Mga Dokumento at Kahingian' : 'Documents & Requirements'}
          </button>
          <button
            onClick={() => onNavigate('fairness')}
            className={`transition-colors whitespace-nowrap hover:text-amber-300 ${
              activeSection === 'fairness' ? 'text-amber-400 font-semibold border-b-2 border-amber-400 pb-0.5' : 'text-emerald-100'
            }`}
          >
            {isFil ? 'Patakaran sa Pagproseso' : 'Processing Policy & Hours'}
          </button>
          <button
            onClick={() => onNavigate('architecture')}
            className={`transition-colors whitespace-nowrap hover:text-amber-300 ${
              activeSection === 'architecture' ? 'text-amber-400 font-semibold border-b-2 border-amber-400 pb-0.5' : 'text-emerald-100'
            }`}
          >
            {isFil ? 'Arkitektura at Agile (Siklo 1)' : 'Agile & TAM Architecture'}
          </button>
        </nav>

        {/* Zone 3: Language Toggle & User Auth Action */}
        <div className="flex items-center gap-3 shrink-0">
          {/* Language Switcher */}
          <button
            onClick={onLanguageToggle}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-emerald-900 hover:bg-emerald-800 text-emerald-100 border border-emerald-700/60 transition-colors"
            title={isFil ? 'Switch to English' : 'Lumipat sa Filipino'}
          >
            <Globe className="w-3.5 h-3.5 text-amber-300" />
            <span>{language.toUpperCase()}</span>
          </button>

          {/* User Status / Login Button */}
          {user ? (
            <div className="flex items-center gap-2">
              {onOpenMyRequests && (
                <button
                  onClick={onOpenMyRequests}
                  className="px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-emerald-900 hover:bg-emerald-800 text-amber-300 border border-emerald-700/60 transition-colors flex items-center gap-1.5"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{isFil ? 'Aking Kahilingan' : 'My Requests'}</span>
                </button>
              )}
              <div className="hidden sm:flex flex-col text-right leading-tight">
                <span className="text-xs font-semibold text-white max-w-[140px] truncate">{user.full_name}</span>
                <span className="text-[10px] text-amber-300 font-medium capitalize flex items-center justify-end gap-1">
                  {user.role === 'admin' ? 'Punong Barangay / Admin' : user.role === 'staff' ? 'Barangay Staff' : 'Resident'}
                  <CheckCircle className="w-3 h-3 text-emerald-400 inline" />
                </span>
              </div>
              <button
                onClick={onLogout}
                className="p-2 text-emerald-200 hover:text-red-300 hover:bg-emerald-900 rounded-lg transition-colors"
                title={isFil ? 'Mag-logout' : 'Log out'}
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              onClick={onOpenAuth}
              className="flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-emerald-950 bg-amber-400 hover:bg-amber-300 active:scale-95 rounded-lg shadow-sm transition-all"
            >
              <UserIcon className="w-4 h-4" />
              <span>{isFil ? 'Mag-sign in / Magrehistro' : 'Sign In / Register'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile Subnav Strip */}
      <div className="md:hidden flex items-center justify-around bg-emerald-950/95 border-t border-emerald-800 text-xs py-2 px-2">
        <button
          onClick={() => onNavigate('documents')}
          className={`px-2 py-1 rounded ${activeSection === 'documents' ? 'text-amber-400 font-bold bg-emerald-900' : 'text-emerald-200'}`}
        >
          {isFil ? 'Dokumento' : 'Documents'}
        </button>
        {user && onOpenMyRequests && (
          <button
            onClick={onOpenMyRequests}
            className="px-2 py-1 rounded text-amber-300 font-semibold bg-emerald-900/60"
          >
            {isFil ? 'Kahilingan' : 'Requests'}
          </button>
        )}
        <button
          onClick={() => onNavigate('fairness')}
          className={`px-2 py-1 rounded ${activeSection === 'fairness' ? 'text-amber-400 font-bold bg-emerald-900' : 'text-emerald-200'}`}
        >
          {isFil ? 'Oras at Patakaran' : 'Schedule'}
        </button>
        <button
          onClick={() => onNavigate('architecture')}
          className={`px-2 py-1 rounded ${activeSection === 'architecture' ? 'text-amber-400 font-bold bg-emerald-900' : 'text-emerald-200'}`}
        >
          {isFil ? 'Arkitektura' : 'Architecture'}
        </button>
      </div>
    </header>
  );
};
