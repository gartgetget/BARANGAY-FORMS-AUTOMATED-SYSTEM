import React, { useState } from 'react';
import { Language, User } from '../types.ts';
import { login, register } from '../api.ts';
import { X, Lock, Phone, MapPin, User as UserIcon, Shield, AlertCircle } from 'lucide-react';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: Language;
  onAuthSuccess: (user: User) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  language,
  onAuthSuccess,
}) => {
  const isFil = language === 'fil';
  const [activeTab, setActiveTab] = useState<'login' | 'register'>('login');
  const [loginRole, setLoginRole] = useState<'resident' | 'staff-admin'>('resident');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Login form state
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register form state
  const [regFullName, setRegFullName] = useState('');
  const [regFullNameNotice, setRegFullNameNotice] = useState(false);
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regContact, setRegContact] = useState('');
  const [regContactNotice, setRegContactNotice] = useState(false);
  const [regPurok, setRegPurok] = useState('HANOPOL');
  const [regCivilStatus, setRegCivilStatus] = useState('Single');

  if (!isOpen) return null;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const data = await login(loginIdentifier, loginPassword, loginRole);
      onAuthSuccess(data.user);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const data = await register({
        full_name: regFullName,
        username: regUsername,
        password: regPassword,
        contact_number: regContact,
        address_purok: `${regPurok}, Barangay Kaong`,
        civil_status: regCivilStatus,
      });
      onAuthSuccess(data.user);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto">
      <div className="auth-modal bg-white rounded-3xl max-w-lg w-full p-5 sm:p-8 shadow-2xl border border-slate-200 relative my-6 sm:my-8">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          aria-label="Close"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-800 mb-3">
            <Shield className="w-6 h-6" />
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
            {isFil ? 'Tanggapan ng Barangay Kaong' : 'Barangay Kaong Portal'}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            {isFil 
              ? 'Ligtas at opisyal na portal para sa mga residente ng Kaong, Silang, Cavite'
              : 'Secure municipal portal for residents of Kaong, Silang, Cavite'}
          </p>
        </div>

        {/* Segmented Tab Bar */}
        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl mb-6">
          <button
            type="button"
            onClick={() => { setActiveTab('login'); setError(null); }}
            className={`py-2 text-xs sm:text-sm font-semibold rounded-lg transition-all ${
              activeTab === 'login' ? 'bg-white text-emerald-950 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {isFil ? 'Mag-sign In' : 'Sign In'}
          </button>
          <button
            type="button"
            onClick={() => { setActiveTab('register'); setError(null); }}
            className={`py-2 text-xs sm:text-sm font-semibold rounded-lg transition-all ${
              activeTab === 'register' ? 'bg-white text-emerald-950 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {isFil ? 'Rehistro ng Residente' : 'Register as Resident'}
          </button>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2.5 text-xs text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
            <span>{error}</span>
          </div>
        )}

        {/* Tab 1: Login */}
        {activeTab === 'login' && (
          <div>
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <p className="mb-2 text-xs font-bold text-slate-700">
                  {isFil ? 'Pumili ng uri ng account' : 'Choose your account type'}
                </p>
                <div className="grid grid-cols-2 gap-2" role="group" aria-label={isFil ? 'Uri ng account' : 'Account type'}>
                  <button
                    type="button"
                    aria-pressed={loginRole === 'resident'}
                    onClick={() => { setLoginRole('resident'); setError(null); }}
                    className={`rounded-xl border px-3 py-2.5 text-xs sm:text-sm font-semibold transition-colors ${
                      loginRole === 'resident'
                        ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {isFil ? 'Residente' : 'Resident'}
                  </button>
                  <button
                    type="button"
                    aria-pressed={loginRole === 'staff-admin'}
                    onClick={() => { setLoginRole('staff-admin'); setError(null); }}
                    className={`rounded-xl border px-3 py-2.5 text-xs sm:text-sm font-semibold transition-colors ${
                      loginRole === 'staff-admin'
                        ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {isFil ? 'Staff / Admin' : 'Staff / Admin'}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {isFil ? 'Username o Email' : 'Username or Email'}
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={loginIdentifier}
                    onChange={(e) => setLoginIdentifier(e.target.value)}
                    placeholder="admin or admin@kaong.gov.ph"
                    className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:border-emerald-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {isFil ? 'Password' : 'Password'}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                  <input
                    type="password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:border-emerald-600 focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-emerald-800 hover:bg-emerald-900 active:scale-98 text-white font-bold text-sm rounded-xl shadow-md transition-all flex items-center justify-center gap-2"
              >
                {loading ? (isFil ? 'Sumusuri...' : 'Logging in...') : (isFil ? 'Pumasok sa Portal' : 'Sign In to Portal')}
              </button>

              <div className="text-center pt-2">
                <span className="text-xs text-slate-500">
                  {isFil ? 'Wala pang account? ' : "Don't have an account? "}
                </span>
                <button
                  type="button"
                  onClick={() => { setActiveTab('register'); setError(null); }}
                  className="text-xs font-bold text-emerald-800 hover:underline"
                >
                  {isFil ? 'Magrehistro rito' : 'Register here'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Tab 2: Register as Resident */}
        {activeTab === 'register' && (
          <form onSubmit={handleRegister} className="space-y-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isFil ? 'Buong Pangalan (Full Name)' : 'Full Legal Name'}
              </label>
              <div className="relative">
                <UserIcon className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                <input
                  type="text"
                  required
                  value={regFullName}
                  onChange={(e) => {
                    setRegFullNameNotice(/[0-9]/.test(e.target.value));
                    setRegFullName(e.target.value.replace(/[0-9]/g, ''));
                  }}
                  placeholder="hal. Alex Sample"
                  className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:border-emerald-600 focus:outline-none"
                />
              </div>
              {regFullNameNotice && (
                <p className="mt-1 text-xs text-amber-700" role="status" aria-live="polite">
                  {isFil ? 'Hindi puwedeng gumamit ng numero sa legal na pangalan.' : 'Numbers are not allowed in the legal name.'}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {isFil ? 'Username' : 'Username'}
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={30}
                    pattern="[A-Za-z0-9._\-]+"
                    value={regUsername}
                    onChange={(e) => setRegUsername(e.target.value)}
                    placeholder="halimbawa: maria.santos"
                    className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:border-emerald-600 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {isFil ? 'Numero ng Telepono' : 'Mobile Number'}
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                  <input
                    type="tel"
                    required
                    inputMode="numeric"
                    maxLength={11}
                    pattern="[0-9]{1,11}"
                    value={regContact}
                    onKeyDown={(e) => {
                      if (e.key.length === 1 && !/^[0-9]$/.test(e.key)) {
                        setRegContactNotice(true);
                      }
                    }}
                    onChange={(e) => {
                      setRegContactNotice(/[^0-9]/.test(e.target.value));
                      setRegContact(e.target.value.replace(/[^0-9]/g, '').slice(0, 11));
                    }}
                    placeholder="0917XXXXXXX"
                    className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:border-emerald-600 focus:outline-none"
                  />
                </div>
                {regContactNotice && (
                  <p className="mt-1 text-xs text-amber-700" role="status" aria-live="polite">
                    {isFil ? 'Mga numero lamang ang puwedeng ilagay sa mobile number.' : 'Mobile number accepts digits only.'}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {isFil ? 'Purok (Barangay Kaong)' : 'Purok in Kaong'}
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                  <select
                    value={regPurok}
                    onChange={(e) => setRegPurok(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:border-emerald-600 focus:outline-none"
                  >
                    <option value="HANOPOL">HANOPOL</option>
                    <option value="BAYUNGAN">BAYUNGAN</option>
                    <option value="POOK NA MUNTI">POOK NA MUNTI</option>
                    <option value="SILANGAN">SILANGAN</option>
                    <option value="KANLURAN">KANLURAN</option>
                    <option value="IBAYONG ILOG">IBAYONG ILOG</option>
                    <option value="IBAYONG ILAT">IBAYONG ILAT</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {isFil ? 'Katayuang Sibil' : 'Civil Status'}
                </label>
                <select
                  value={regCivilStatus}
                  onChange={(e) => setRegCivilStatus(e.target.value)}
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:border-emerald-600 focus:outline-none"
                >
                  <option value="Single">{isFil ? 'Walang Asawa (Single)' : 'Single'}</option>
                  <option value="Married">{isFil ? 'May Asawa (Married)' : 'Married'}</option>
                  <option value="Widowed">{isFil ? 'Biyudo / Biyuda' : 'Widowed'}</option>
                  <option value="Separated">{isFil ? 'Hiwalay' : 'Separated'}</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:border-emerald-600 focus:outline-none"
                />
              </div>
            </div>

            {/* Data Privacy Act Notice */}
            <p className="text-[11px] text-slate-500 bg-emerald-50/70 border border-emerald-100 p-2.5 rounded-lg leading-relaxed">
              <Shield className="w-3.5 h-3.5 text-emerald-700 inline mr-1" />
              {isFil 
                ? 'Ang iyong impormasyon ay protektado alinsunod sa Data Privacy Act of 2012 (RA 10173). Para lamang ito sa lehitimong transaksyon sa barangay.'
                : 'Protected under the Data Privacy Act of 2012 (RA 10173). Information is exclusively used for authorized barangay transactions.'}
            </p>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-emerald-800 hover:bg-emerald-900 active:scale-98 text-white font-bold text-sm rounded-xl shadow-md transition-all flex items-center justify-center gap-2"
            >
              {loading ? (isFil ? 'Inirerehistro...' : 'Registering...') : (isFil ? 'Kumpletuhin ang Pagpaparehistro' : 'Complete Registration')}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
