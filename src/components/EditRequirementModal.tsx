import React, { useState } from 'react';
import { DocumentItem, Language } from '../types.ts';
import { addRequirement } from '../api.ts';
import { X, Plus, AlertCircle, CheckCircle } from 'lucide-react';

interface EditRequirementModalProps {
  document: DocumentItem | null;
  language: Language;
  onClose: () => void;
  onRequirementAdded: () => void;
}

export const EditRequirementModal: React.FC<EditRequirementModalProps> = ({
  document,
  language,
  onClose,
  onRequirementAdded,
}) => {
  const isFil = language === 'fil';
  const [title, setTitle] = useState('');
  const [tagalogTitle, setTagalogTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isMandatory, setIsMandatory] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!document) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError(isFil ? 'Mangyaring ilagay ang pamagat ng kahingian.' : 'Requirement title is required.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      await addRequirement(document.id, {
        title: title.trim(),
        tagalog_title: tagalogTitle.trim() || title.trim(),
        description: description.trim() || undefined,
        is_mandatory: isMandatory,
      });
      onRequirementAdded();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to add requirement.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-lg w-full p-5 sm:p-8 shadow-2xl border border-slate-200 relative my-6 sm:my-8">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          aria-label="Close"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="mb-6">
          <span className="text-xs font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded">
            {isFil ? 'GAMPANIN NG KAWANI' : 'STAFF CONTROL'}
          </span>
          <h3 className="text-xl font-bold text-slate-900 mt-2">
            {isFil ? `Magdagdag ng Kahingian para sa ${document.name}` : `Add Requirement for ${document.name}`}
          </h3>
          <p className="text-xs text-slate-600 mt-1">
            {isFil 
              ? 'Maaaring baguhin ng kawani ang listahan upang laging tama ang dinadala ng mga residente bago pumunta sa barangay.'
              : 'Staff can dynamically configure requirements so residents always prepare the correct documents.'}
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2.5 text-xs text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {isFil ? 'Pamagat ng Dokumento / Requirement (English)' : 'Requirement Title (English)'}
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Valid Government ID"
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {isFil ? 'Pamagat sa Filipino (Tagalog)' : 'Title in Filipino (Tagalog)'}
            </label>
            <input
              type="text"
              value={tagalogTitle}
              onChange={(e) => setTagalogTitle(e.target.value)}
              placeholder="hal. Balidong ID mula sa Pamahalaan"
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {isFil ? 'Paliwanag o Halimbawa (Opsyonal)' : 'Description or Examples (Optional)'}
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={isFil ? 'hal. UMID, PhilSys, Driver License, o Passport' : 'e.g. PhilSys ID, Driver License, Postal ID, or Student ID'}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:border-emerald-600 focus:outline-none resize-none"
            />
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="isMandatory"
              checked={isMandatory}
              onChange={(e) => setIsMandatory(e.target.checked)}
              className="w-4 h-4 rounded text-emerald-700 focus:ring-emerald-500"
            />
            <label htmlFor="isMandatory" className="text-xs font-semibold text-slate-800 cursor-pointer">
              {isFil ? 'Kailangan (Mandatory requirement bago i-proseso)' : 'Mandatory requirement (Must be submitted before processing)'}
            </label>
          </div>

          <div className="flex items-center gap-3 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs sm:text-sm rounded-xl transition-colors"
            >
              {isFil ? 'Kanselahin' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 py-2.5 bg-emerald-800 hover:bg-emerald-900 active:scale-98 text-white font-bold text-xs sm:text-sm rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>{loading ? (isFil ? 'Inililigtas...' : 'Saving...') : (isFil ? 'I-save ang Kahingian' : 'Save Requirement')}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
