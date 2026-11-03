import React, { useEffect, useState } from 'react';
import { RequestItem, Language } from '../types.ts';
import { fetchMyRequests } from '../api.ts';
import { 
  X, 
  FileText, 
  Clock, 
  CheckCircle2, 
  AlertCircle, 
  UserCheck, 
  RefreshCw,
  Search
} from 'lucide-react';

interface MyRequestsModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: Language;
}

export const MyRequestsModal: React.FC<MyRequestsModalProps> = ({
  isOpen,
  onClose,
  language,
}) => {
  const isFil = language === 'fil';
  const [requests, setRequests] = useState<RequestItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [filterQuery, setFilterQuery] = useState('');

  const loadRequests = async () => {
    setLoading(true);
    try {
      const data = await fetchMyRequests();
      setRequests(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadRequests();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const filtered = requests.filter(r => 
    r.tracking_number.toLowerCase().includes(filterQuery.toLowerCase()) ||
    (r.document_name && r.document_name.toLowerCase().includes(filterQuery.toLowerCase())) ||
    r.purpose.toLowerCase().includes(filterQuery.toLowerCase())
  );

  const STATUS_LABELS: Record<string, string> = {
    'Submitted': isFil ? 'Naisumite na' : 'Submitted',
    'Under Review': isFil ? 'Susuri ng Kawani' : 'Under Review',
    'Needs Correction': isFil ? 'May Kulang / Kailangan Iwasto' : 'Needs Correction',
    'Approved': isFil ? 'Aprubado' : 'Approved',
    'Ready for Pickup': isFil ? 'Handa nang I-claim' : 'Ready for Pickup',
    'Released': isFil ? 'Nabigay na' : 'Released',
    'Rejected': isFil ? 'Tinanggihan' : 'Rejected',
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'Submitted':
        return <span className="text-[11px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded">{STATUS_LABELS[status]}</span>;
      case 'Under Review':
        return <span className="text-[11px] font-bold text-blue-800 bg-blue-100 px-2 py-0.5 rounded">{STATUS_LABELS[status]}</span>;
      case 'Needs Correction':
        return <span className="text-[11px] font-bold text-orange-800 bg-orange-100 px-2 py-0.5 rounded">{STATUS_LABELS[status]}</span>;
      case 'Approved':
        return <span className="text-[11px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded">{STATUS_LABELS[status]}</span>;
      case 'Ready for Pickup':
        return <span className="text-[11px] font-bold text-purple-800 bg-purple-100 px-2 py-0.5 rounded">{STATUS_LABELS[status]}</span>;
      case 'Released':
        return <span className="text-[11px] font-bold text-slate-800 bg-slate-200 px-2 py-0.5 rounded">{STATUS_LABELS[status]}</span>;
      case 'Rejected':
        return <span className="text-[11px] font-bold text-red-800 bg-red-100 px-2 py-0.5 rounded">{STATUS_LABELS[status]}</span>;
      default:
        return <span className="text-[11px] font-medium text-slate-700 bg-slate-100 px-2 py-0.5 rounded">{status}</span>;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-3xl w-full p-5 sm:p-8 shadow-2xl border border-slate-200 relative my-6 sm:my-8 max-h-[92vh] sm:max-h-[90vh] overflow-y-auto flex flex-col justify-between">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          aria-label="Close"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="border-b border-slate-100 pb-4 mb-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <span className="text-xs font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded uppercase tracking-wider">
                {isFil ? 'Katayuan ng mga Kahilingan' : 'Document Status Tracker'}
              </span>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mt-1">
                {isFil ? 'Aking mga Isinumiteng Kahilingan' : 'My Document Requests'}
              </h2>
            </div>
            <button
              onClick={loadRequests}
              className="p-2 text-slate-500 hover:text-emerald-800 hover:bg-slate-100 rounded-xl transition-colors"
              title="Refresh"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-emerald-700' : ''}`} />
            </button>
          </div>

          <div className="relative mt-4">
            <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
            <input
              type="text"
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              placeholder={isFil ? 'Maghanap ayon sa tracking code o dokumento...' : 'Filter by tracking code or document...'}
              className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm focus:bg-white focus:border-emerald-600 focus:outline-none"
            />
          </div>
        </div>

        {/* Requests List */}
        <div className="flex-1 space-y-3.5">
          {loading ? (
            <div className="py-12 text-center text-xs text-slate-500">
              <Clock className="w-6 h-6 mx-auto animate-spin text-emerald-700 mb-2" />
              <span>{isFil ? 'Ikinakarga ang iyong mga rekord...' : 'Loading your requests...'}</span>
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-12 text-center bg-slate-50 rounded-2xl border border-slate-200 p-8">
              <FileText className="w-8 h-8 mx-auto text-slate-300 mb-2" />
              <p className="text-sm font-semibold text-slate-700">
                {isFil ? 'Wala ka pang naisusumiteng kahilingan.' : 'You have not submitted any document requests yet.'}
              </p>
              <p className="text-xs text-slate-400 mt-1">
                {isFil ? 'Pumili ng dokumento sa katalogo upang magsumite.' : 'Select a document from the catalog to submit your request.'}
              </p>
            </div>
          ) : (
            filtered.map((req) => (
              <div 
                key={req.id}
                className="p-4 sm:p-5 bg-white border border-slate-200 rounded-2xl shadow-sm hover:shadow-md transition-shadow space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-extrabold text-emerald-950">
                        {req.tracking_number}
                      </span>
                      <span className="text-[10px] font-semibold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                        #{req.queue_number} {isFil ? 'sa pila' : 'in line'}
                      </span>
                    </div>
                    <h3 className="text-sm sm:text-base font-bold text-slate-900 mt-1">
                      {req.document_name}
                    </h3>
                  </div>

                  <div className="shrink-0">
                    {getStatusBadge(req.status)}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600 bg-slate-50/70 p-3 rounded-xl">
                  <div>
                    <span className="text-slate-400 block">{isFil ? 'Layunin:' : 'Purpose:'}</span>
                    <span className="font-medium text-slate-800">{req.purpose}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">{isFil ? 'Petsa ng Pagsusumite:' : 'Submitted On:'}</span>
                    <span className="text-slate-700">{new Date(req.created_at).toLocaleDateString()}</span>
                  </div>
                </div>

                {req.authorized_pickup && (
                  <div className="text-xs text-emerald-900 bg-emerald-50/70 border border-emerald-100 p-2.5 rounded-xl flex items-center gap-2">
                    <UserCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span>
                      {isFil ? 'Itinalagang Kinatawan: ' : 'Authorized Representative: '}
                      <strong>{req.authorized_pickup.authorized_name}</strong> ({req.authorized_pickup.relationship})
                    </span>
                  </div>
                )}

                {req.staff_remarks && (
                  <div className="text-xs text-blue-900 bg-blue-50 border border-blue-100 p-2.5 rounded-xl flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold">{isFil ? 'Puna ng Kawani (Staff Remarks): ' : 'Staff Remarks: '}</span>
                      <span>{req.staff_remarks}</span>
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        <div className="pt-4 border-t border-slate-100 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs sm:text-sm rounded-xl transition-colors"
          >
            {isFil ? 'Isara' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
};
