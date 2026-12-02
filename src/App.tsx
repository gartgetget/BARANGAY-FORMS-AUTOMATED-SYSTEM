/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { User, DocumentItem, Language } from './types.ts';
import { fetchCurrentUser, fetchDocuments, deleteRequirement, removeStoredToken } from './api.ts';
import { Header } from './components/Header.tsx';
import { DocumentCard } from './components/DocumentCard.tsx';
import { AuthModal } from './components/AuthModal.tsx';
import { EditRequirementModal } from './components/EditRequirementModal.tsx';
import { RequestInputModal } from './components/RequestInputModal.tsx';
import { MyRequestsModal } from './components/MyRequestsModal.tsx';
import { FairnessScheduleView } from './components/FairnessScheduleView.tsx';
import { AdminRequestsView } from './components/AdminRequestsView.tsx';
import { TamEvaluationView } from './components/TamEvaluationView.tsx';
import { PortalAssistant } from './components/PortalAssistant.tsx';
import {
  ShieldCheck,
  Search,
  FileText,
  CheckCircle2,
  Clock,
  ArrowRight,
  Info
} from 'lucide-react';
import kaongImg from './assets/images/kaong.png';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [language, setLanguage] = useState<Language>('en');
  const [loading, setLoading] = useState(true);
  const [documentsError, setDocumentsError] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<'documents' | 'fairness' | 'dashboard' | 'admin-requests' | 'evaluation'>('documents');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDocForReqEdit, setSelectedDocForReqEdit] = useState<DocumentItem | null>(null);
  const [requestingDoc, setRequestingDoc] = useState<DocumentItem | null>(null);
  const [myRequestsModalOpen, setMyRequestsModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const isFil = language === 'fil';

  const loadData = async () => {
    try {
      setLoading(true);
      setDocumentsError(null);
      const [userData, docsData] = await Promise.all([
        fetchCurrentUser(),
        fetchDocuments(),
      ]);
      setUser(userData);
      setDocuments(docsData);
      if (userData && userData.role !== 'resident') {
        setActiveSection('dashboard');
      }
    } catch (err) {
      console.error('Error loading initial data:', err);
      setDocumentsError(err instanceof Error ? err.message : 'Failed to load documents.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleLogout = () => {
    removeStoredToken();
    setUser(null);
    setActiveSection('documents');
    showToast(isFil ? 'Matagumpay na naka-logout.' : 'Successfully logged out.');
  };

  const handleAuthSuccess = (authenticatedUser: User) => {
    setUser(authenticatedUser);
    setActiveSection(authenticatedUser.role === 'resident' ? 'documents' : 'dashboard');
    showToast(
      isFil
        ? `Maligayang pagdating, ${authenticatedUser.full_name}!`
        : `Welcome back, ${authenticatedUser.full_name}!`
    );
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 4000);
  };

  const handleDeleteRequirement = async (reqId: number) => {
    if (!window.confirm(isFil ? 'Nais mo bang burahin ang kahingiang ito sa database?' : 'Do you want to delete this requirement from the database?')) {
      return;
    }
    try {
      await deleteRequirement(reqId);
      const updatedDocs = await fetchDocuments();
      setDocuments(updatedDocs);
      showToast(isFil ? 'Nabura ang kahingian.' : 'Requirement removed.');
    } catch (err: any) {
      showToast(err.message || 'Failed to remove requirement.');
    }
  };

  const filteredDocuments = documents.filter(doc => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      doc.name.toLowerCase().includes(q) ||
      doc.tagalog_name.toLowerCase().includes(q) ||
      doc.description.toLowerCase().includes(q)
    );
  });

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans text-slate-800 antialiased selection:bg-emerald-100 selection:text-emerald-900">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 z-50 bg-emerald-950 text-white px-5 py-3 rounded-2xl shadow-xl border border-emerald-700 text-xs sm:text-sm font-semibold flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Primary Header */}
      <Header
        user={user}
        language={language}
        onLanguageToggle={() => setLanguage(language === 'fil' ? 'en' : 'fil')}
        onOpenAuth={() => setAuthModalOpen(true)}
        onOpenMyRequests={() => setMyRequestsModalOpen(true)}
        onLogout={handleLogout}
        activeSection={activeSection}
        onNavigate={(sec) => {
          setActiveSection(sec as typeof activeSection);
          if (sec === 'documents') {
            window.requestAnimationFrame(() => {
              document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            });
          }
        }}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
        {/* HERO SECTION */}
        {activeSection === 'documents' && (
          <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm grid grid-cols-1 lg:grid-cols-12 items-stretch">
            {/* Left Content */}
            <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-between">
              <div>
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold mb-4">
                  <ShieldCheck className="w-4 h-4 text-emerald-700" />
                  <span>
                    {isFil 
                      ? 'Opisyal na Sistema ng Barangay Kaong, Silang' 
                      : 'Barangay Kaong Official Digital Portal'}
                  </span>
                </div>

                <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight">
                  {isFil 
                    ? 'Mag-request ng Dokumento Nang Hindi Paulit-ulit na Bumabalik' 
                    : 'Request Barangay Documents Online With Clear Requirements'}
                </h1>

                <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed max-w-xl">
                  {isFil 
                    ? 'Tingnan ang kumpletong mga kahingian (requirements) bago magtungo sa barangay hall. Pantay na proseso para sa lahat ng residente—walang palakasan, walang mahabang pagtitiis sa pila.'
                    : 'Preview complete requirements before visiting the barangay hall. Fair, first-come first-served processing for every resident with zero connection favoritism.'}
                </p>

                {/* 3 Value Badges for Low Digital Literacy */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-6">
                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80">
                    <span className="text-xs font-bold text-slate-900 block">
                      {isFil ? '1. Tingnan ang Papeles' : '1. Check Checklist'}
                    </span>
                    <span className="text-[11px] text-slate-500 mt-0.5 block">
                      {isFil ? 'Alamin ang dadalhin' : 'Know requirements first'}
                    </span>
                  </div>
                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80">
                    <span className="text-xs font-bold text-slate-900 block">
                      {isFil ? '2. Pantay na Pila' : '2. Fair Queue'}
                    </span>
                    <span className="text-[11px] text-slate-500 mt-0.5 block">
                      {isFil ? 'Ayon sa oras ng sumite' : 'First-come, first-served'}
                    </span>
                  </div>
                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80">
                    <span className="text-xs font-bold text-slate-900 block">
                      {isFil ? '3. May Authorized Pickup' : '3. Pickup Option'}
                    </span>
                    <span className="text-[11px] text-slate-500 mt-0.5 block">
                      {isFil ? 'Maaaring kamag-anak' : 'Representative allowed'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="mt-8 pt-6 border-t border-slate-100 flex flex-wrap items-center gap-3">
                <a
                  href="#catalog"
                  className="px-5 py-3 bg-emerald-800 hover:bg-emerald-900 active:scale-98 text-white font-bold text-xs sm:text-sm rounded-xl shadow-md transition-all flex items-center gap-2"
                >
                  <span>{isFil ? 'Tingnan ang mga Dokumento' : 'Browse Document Catalog'}</span>
                  <ArrowRight className="w-4 h-4" />
                </a>

                {user ? (
                  <button
                    onClick={() => setMyRequestsModalOpen(true)}
                    className="px-5 py-3 border border-emerald-600 bg-white text-emerald-700 hover:bg-emerald-50 active:scale-98 font-bold text-xs sm:text-sm rounded-xl shadow-sm transition-all flex items-center gap-2"
                  >
                    <FileText className="w-4 h-4" />
                    <span>{isFil ? 'Subaybayan ang Aking mga Kahilingan' : 'Track My Requests'}</span>
                  </button>
                ) : (
                  <button
                    onClick={() => setAuthModalOpen(true)}
                    className="px-5 py-3 border border-emerald-600 bg-white text-emerald-700 hover:bg-emerald-50 active:scale-98 font-bold text-xs sm:text-sm rounded-xl shadow-sm transition-all"
                  >
                    {isFil ? 'Mag-login / Magrehistro' : 'Sign In as Resident'}
                  </button>
                )}
              </div>
            </div>

            {/* Right Photo */}
            <div className="lg:col-span-5 relative min-h-[260px] lg:min-h-full bg-emerald-950">
              <img
                src={kaongImg}
                alt="Barangay Kaong, Silang Cavite"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent lg:hidden"></div>
              <div className="absolute bottom-4 left-4 right-4 text-white text-xs lg:hidden">
                <span className="font-bold">Barangay Kaong · Silang, Cavite</span>
              </div>
            </div>
          </div>
        )}

        {/* SECTION 1: DOCUMENTS CATALOG */}
        {activeSection === 'documents' && (
          <section id="catalog" className="scroll-mt-40 space-y-6">
            {/* Catalog Control Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
                  {isFil ? 'Katalogo ng mga Dokumento at Kahingian' : 'Document Catalog & Requirements'}
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 mt-1">
                  {isFil 
                    ? 'Pumili ng dokumento upang ihanda ang iyong mga detalye at mag-input ng kahilingan.' 
                    : 'Select a document to inspect requirements and submit your online request.'}
                </p>
              </div>

              {/* Search Bar */}
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={isFil ? 'Maghanap ng dokumento...' : 'Search document or clearance...'}
                  className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs sm:text-sm focus:border-emerald-600 focus:outline-none shadow-sm"
                />
              </div>
            </div>

            {/* Staff Guidance Banner */}
            {(user?.role === 'staff' || user?.role === 'admin') && (
              <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200 flex items-start justify-between gap-4 text-xs text-blue-900">
                <div className="flex items-start gap-3">
                  <Info className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold block">
                      {isFil ? 'Mode ng Kawani (Staff Control Active):' : 'Staff Control Mode Active:'}
                    </span>
                    <span>
                      {isFil 
                        ? 'Maaari mong gamitin ang "+ Magdagdag" o icon ng basurahan sa bawat dokumento upang magdagdag o magbura ng mga kahingian sa SQLite database.'
                        : 'You can use "+ Add" or the trash icon on any card to update or remove requirement checklist items in the live database.'}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Documents Grid */}
            {loading ? (
              <div className="py-16 text-center text-sm text-slate-500">
                <Clock className="w-6 h-6 mx-auto animate-spin text-emerald-700 mb-2" />
                <span>{isFil ? 'Ikinakarga ang mga dokumento...' : 'Loading document catalog...'}</span>
              </div>
            ) : documentsError ? (
              <div role="alert" className="py-8 text-center bg-amber-50 rounded-2xl border border-amber-200 p-6">
                <Info className="w-6 h-6 mx-auto text-amber-700 mb-2" />
                <p className="text-sm font-semibold text-amber-950">
                  {isFil ? 'Hindi maikarga ang katalogo ng dokumento.' : 'The document catalog could not be loaded.'}
                </p>
                <p className="text-xs text-amber-900 mt-2">{documentsError}</p>
                <button
                  type="button"
                  onClick={loadData}
                  className="mt-4 px-4 py-2 rounded-lg bg-emerald-800 text-white text-xs font-semibold hover:bg-emerald-900"
                >
                  {isFil ? 'Subukang muli' : 'Try again'}
                </button>
              </div>
            ) : filteredDocuments.length === 0 ? (
              <div className="py-12 text-center bg-white rounded-2xl border border-slate-200 p-8">
                <FileText className="w-8 h-8 mx-auto text-slate-300 mb-2" />
                <p className="text-sm font-semibold text-slate-700">
                  {isFil ? 'Walang natagpuang dokumento.' : 'No matching documents found.'}
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  {isFil ? 'Subukan ang ibang salita sa paghahanap.' : 'Try a different search term.'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {filteredDocuments.map(doc => (
                  <DocumentCard
                    key={doc.id}
                    document={doc}
                    language={language}
                    currentUser={user}
                    onManageRequirements={(targetDoc) => setSelectedDocForReqEdit(targetDoc)}
                    onDeleteRequirement={handleDeleteRequirement}
                    onRequestClick={(targetDoc) => {
                      if (!user) {
                        setAuthModalOpen(true);
                      } else {
                        setRequestingDoc(targetDoc);
                      }
                    }}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {/* SECTION 2: FAIRNESS & SCHEDULE */}
        {activeSection === 'fairness' && (
          <FairnessScheduleView language={language} />
        )}

        {/* SECTION 3: STAFF/ADMIN REQUEST MANAGEMENT */}
        {activeSection === 'dashboard' && user && user.role !== 'resident' && (
          <AdminRequestsView language={language} showDashboard />
        )}

        {activeSection === 'admin-requests' && user && user.role !== 'resident' && (
          <AdminRequestsView language={language} />
        )}

        {activeSection === 'evaluation' && user && (
          <TamEvaluationView user={user} language={language} />
        )}
      </main>

      {/* Interactive Request Input Modal (Where residents put their user inputs) */}
      {requestingDoc && user && (
        <RequestInputModal
          document={requestingDoc}
          user={user}
          language={language}
          onClose={() => setRequestingDoc(null)}
          onSuccess={() => {
            showToast(isFil ? 'Matagumpay na naitala ang iyong kahilingan!' : 'Document request successfully submitted!');
          }}
        />
      )}

      {/* My Requests Tracker Modal */}
      <MyRequestsModal
        isOpen={myRequestsModalOpen}
        onClose={() => setMyRequestsModalOpen(false)}
        language={language}
      />

      {/* Staff Edit Requirement Modal */}
      <EditRequirementModal
        document={selectedDocForReqEdit}
        language={language}
        onClose={() => setSelectedDocForReqEdit(null)}
        onRequirementAdded={async () => {
          const updated = await fetchDocuments();
          setDocuments(updated);
          showToast(isFil ? 'Matagumpay na naidagdag ang kahingian.' : 'Requirement successfully saved.');
        }}
      />

      {/* Auth Modal (Only real user inputs: Sign In & Register) */}
      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        language={language}
        onAuthSuccess={handleAuthSuccess}
      />

      <PortalAssistant
        key={user ? 'account-assistant' : 'guest-assistant'}
        language={language}
        isAuthOpen={!user && authModalOpen}
      />

      {/* Civic Footer */}
      <footer className="bg-white border-t border-slate-200 py-8 px-4 sm:px-6 mt-12 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div>
            <div className="font-bold text-slate-900 text-sm">
              Barangay Kaong, Silang, Cavite
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              Republic of the Philippines · Province of Cavite · Municipality of Silang
            </div>
          </div>

          <div className="text-center md:text-right text-[11px] text-slate-500 space-y-1">
            <div>
              Developmental Research (BSIT Capstone) · Agile Development Lifecycle
            </div>
            <div>
              Theoretical Framework: Technology Acceptance Model (TAM) · Data Privacy Act of 2012 (RA 10173)
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
