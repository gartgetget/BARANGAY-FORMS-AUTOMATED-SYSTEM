import React, { useState } from 'react';
import { DocumentItem, Language, User } from '../types.ts';
import { 
  FileBadge, 
  CreditCard, 
  HeartHandshake, 
  Receipt, 
  Clock, 
  CheckCircle2, 
  AlertCircle, 
  Plus, 
  Trash2, 
  ChevronDown, 
  ChevronUp, 
  ArrowRight,
  ShieldCheck
} from 'lucide-react';

interface DocumentCardProps {
  document: DocumentItem;
  language: Language;
  currentUser: User | null;
  onManageRequirements: (doc: DocumentItem) => void;
  onDeleteRequirement?: (reqId: number) => void;
  onRequestClick: (doc: DocumentItem) => void;
}

export const DocumentCard: React.FC<DocumentCardProps> = ({
  document,
  language,
  currentUser,
  onManageRequirements,
  onDeleteRequirement,
  onRequestClick,
}) => {
  const [isExpanded, setIsExpanded] = useState(true);
  const isFil = language === 'fil';
  const isStaffOrAdmin = currentUser?.role === 'staff' || currentUser?.role === 'admin';

  const getIcon = () => {
    switch (document.code) {
      case 'clearance':
        return <FileBadge className="w-6 h-6 text-emerald-700" />;
      case 'brgy_id':
        return <CreditCard className="w-6 h-6 text-blue-700" />;
      case 'indigency':
        return <HeartHandshake className="w-6 h-6 text-amber-700" />;
      case 'cedula':
        return <Receipt className="w-6 h-6 text-purple-700" />;
      default:
        return <FileBadge className="w-6 h-6 text-emerald-700" />;
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow overflow-hidden flex flex-col justify-between">
      {/* Top Header */}
      <div className="p-5 sm:p-6 pb-4">
        <div className="flex items-start justify-between gap-4 mb-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-center shrink-0">
              {getIcon()}
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900 leading-snug">
                {document.name}
              </h3>
              <p className="text-sm font-medium text-emerald-800">
                {document.tagalog_name}
              </p>
            </div>
          </div>

          {/* Fee & Turnaround Badge */}
          <div className="text-right shrink-0">
            <div className="text-lg sm:text-xl font-bold tabular-nums text-slate-900">
              {document.processing_fee === 0 ? (
                <span className="text-emerald-700 font-extrabold">{isFil ? 'LIBRE' : 'FREE'}</span>
              ) : (
                `₱${document.processing_fee.toFixed(2)}`
              )}
            </div>
            <div className="text-xs text-slate-500 flex items-center justify-end gap-1 mt-0.5">
              <Clock className="w-3 h-3 text-slate-400" />
              <span>
                {document.processing_days} {isFil ? (document.processing_days === 1 ? 'araw' : 'araw') : (document.processing_days === 1 ? 'day' : 'days')}
              </span>
            </div>
          </div>
        </div>

        {/* Description */}
        <p className="text-sm text-slate-600 leading-relaxed">
          {document.description}
        </p>
      </div>

      {/* Middle Section: Requirements Checklist */}
      <div className="px-5 sm:px-6 py-4 bg-slate-50/80 border-t border-b border-slate-200/70">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-700" />
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              {isFil ? 'Mga Kinakailangang Dalhin / I-upload' : 'Required Documents & Verification'}
            </h4>
          </div>

          <div className="flex items-center gap-2">
            {isStaffOrAdmin && (
              <button
                onClick={() => onManageRequirements(document)}
                className="text-xs font-semibold text-emerald-800 hover:text-emerald-950 flex items-center gap-1 bg-emerald-100 hover:bg-emerald-200 px-2 py-1 rounded transition-colors"
                title={isFil ? 'Magdagdag ng Kahingian' : 'Add requirement'}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isFil ? 'Magdagdag' : 'Add'}</span>
              </button>
            )}
            <button
              onClick={() => setIsExpanded(!isExpanded)}
              className="text-xs text-slate-500 hover:text-slate-800 p-1 rounded"
              aria-label="Toggle details"
            >
              {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {isExpanded && (
          <ul className="space-y-2.5">
            {document.requirements.length === 0 ? (
              <li className="text-xs text-slate-500 italic py-1">
                {isFil ? 'Walang partikular na kahingian na itinalaga.' : 'No specific requirements configured.'}
              </li>
            ) : (
              document.requirements.map((req, idx) => (
                <li key={req.id} className="text-xs text-slate-700 flex items-start justify-between gap-2 group">
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold text-slate-900">
                        {isFil ? req.tagalog_title : req.title}
                        {req.is_mandatory ? (
                          <span className="ml-1.5 text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200/80 px-1.5 py-0.2 rounded">
                            {isFil ? 'Kailangan' : 'Mandatory'}
                          </span>
                        ) : (
                          <span className="ml-1.5 text-[10px] font-medium text-slate-500 bg-slate-100 px-1.5 py-0.2 rounded">
                            {isFil ? 'Opsyonal' : 'Optional'}
                          </span>
                        )}
                      </div>
                      {req.description && (
                        <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                          {req.description}
                        </p>
                      )}
                    </div>
                  </div>

                  {isStaffOrAdmin && onDeleteRequirement && (
                    <button
                      onClick={() => onDeleteRequirement(req.id)}
                      className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-600 p-1 transition-opacity shrink-0"
                      title={isFil ? 'Burahin ang kahingian' : 'Delete requirement'}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </li>
              ))
            )}
          </ul>
        )}
      </div>

      {/* Bottom Action Footer */}
      <div className="p-4 sm:p-5 bg-white flex items-center justify-between gap-3">
        <div className="text-xs text-slate-500">
          <span>{document.requirements.length} {isFil ? 'kahingian' : 'requirements'}</span>
          <span className="mx-1.5">·</span>
          <span>{isFil ? 'Opisyal na May Tatak' : 'Official Sealed'}</span>
        </div>

        <button
          onClick={() => onRequestClick(document)}
          className="flex items-center gap-2 px-4 py-2.5 bg-emerald-800 hover:bg-emerald-900 active:scale-98 text-white text-xs sm:text-sm font-semibold rounded-xl shadow-sm transition-all whitespace-nowrap"
        >
          <span>{isFil ? 'Simulan ang Kahilingan' : 'Request Document'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
