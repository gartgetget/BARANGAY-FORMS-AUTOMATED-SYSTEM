import React, { useEffect, useState } from 'react';
import { RequestItem, Language } from '../types.ts';
import { deleteRequest, deleteRequests, fetchMyRequests } from '../api.ts';
import { 
  X, 
  FileText, 
  Clock, 
  CheckCircle2, 
  AlertCircle, 
  UserCheck, 
  RefreshCw,
  Search,
  Printer,
  BadgeCheck,
  Trash2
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
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [filterQuery, setFilterQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  const loadRequests = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const data = await fetchMyRequests();
      setRequests(data);
      setSelectedIds(prev => prev.filter(id => data.some(req => req.id === id)));
      setRefreshError(null);
    } catch (err) {
      setRefreshError(err instanceof Error ? err.message : 'Unable to refresh your requests.');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  const toggleRequestSelection = (id: number) => {
    setSelectedIds(prev => prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]);
  };

  const handleDeleteSingle = async (id: number) => {
    const request = requests.find(item => item.id === id);
    if (!request) return;

    const confirmed = window.confirm(
      isFil
        ? `Tanggalin ang kahilingang ${request.tracking_number}?`
        : `Delete request ${request.tracking_number}?`
    );
    if (!confirmed) return;

    try {
      await deleteRequest(id);
      setRequests(prev => prev.filter(item => item.id !== id));
      setSelectedIds(prev => prev.filter(item => item !== id));
    } catch (err: any) {
      alert(err.message || (isFil ? 'Hindi natanggal ang kahilingan.' : 'Unable to delete request.'));
    }
  };

  const handleDeleteSelected = async () => {
    if (selectedIds.length === 0) return;

    const confirmed = window.confirm(
      isFil
        ? `Tanggalin ang ${selectedIds.length} napiling kahilingan?`
        : `Delete the ${selectedIds.length} selected request(s)?`
    );
    if (!confirmed) return;

    try {
      await deleteRequests(selectedIds);
      setRequests(prev => prev.filter(item => !selectedIds.includes(item.id)));
      setSelectedIds([]);
    } catch (err: any) {
      alert(err.message || (isFil ? 'Hindi natanggal ang mga napiling kahilingan.' : 'Unable to delete selected requests.'));
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    void loadRequests();
    const intervalId = window.setInterval(() => void loadRequests(true), 15000);
    return () => window.clearInterval(intervalId);
  }, [isOpen]);

  if (!isOpen) return null;

  const filtered = requests.filter(r => 
    r.tracking_number.toLowerCase().includes(filterQuery.toLowerCase()) ||
    (r.document_name && r.document_name.toLowerCase().includes(filterQuery.toLowerCase())) ||
    r.purpose.toLowerCase().includes(filterQuery.toLowerCase())
  );
  const allVisibleSelected = filtered.length > 0 && filtered.every(req => selectedIds.includes(req.id));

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

  const generateDocument = (request: RequestItem) => {
    const docName = request.document_name || 'Barangay ID';
    const photoUrl =
      request.uploads?.find((upload) => {
        const url = upload.file_url || '';
        const type = upload.file_type || '';
        return Boolean(url) && (type.startsWith('image/') || /\.(png|jpe?g|gif|webp|bmp)$/i.test(url));
      })?.file_url ||
      request.uploads?.find((upload) => Boolean(upload.file_url))?.file_url ||
      '';
    const printableWindow = window.open('', '_blank', 'width=900,height=700');
    if (!printableWindow) return;

    const currentDate = new Date().toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

    printableWindow.document.write(`
      <html>
        <head>
          <title>${docName}</title>
          <style>
            body {
              margin: 0;
              background: linear-gradient(135deg, #ecfeff 0%, #f8fafc 100%);
              font-family: Arial, sans-serif;
              color: #0f172a;
              padding: 40px;
            }
            .card {
              width: 760px;
              max-width: 100%;
              margin: 0 auto;
              border: 4px solid #0f766e;
              border-radius: 26px;
              background: linear-gradient(180deg, #ffffff 0%, #f0fdfa 100%);
              overflow: hidden;
              box-shadow: 0 18px 40px rgba(15, 118, 110, 0.12);
            }
            .topbar {
              background: linear-gradient(90deg, #0f766e 0%, #115e59 100%);
              color: white;
              padding: 18px 22px;
              display: flex;
              justify-content: space-between;
              align-items: center;
            }
            .topbar .brand {
              font-size: 28px;
              font-weight: 700;
              letter-spacing: 1px;
            }
            .topbar .tag {
              font-size: 12px;
              text-transform: uppercase;
              letter-spacing: 2px;
              opacity: 0.9;
            }
            .content {
              display: grid;
              grid-template-columns: 230px 1fr;
              gap: 28px;
              padding: 28px 28px 18px;
            }
            .photo-wrap {
              display: flex;
              align-items: center;
              justify-content: center;
              min-height: 250px;
              background: #ecfeff;
              border: 3px solid #99f6e4;
              border-radius: 18px;
              padding: 10px;
            }
            .photo-wrap img {
              width: 100%;
              height: 100%;
              max-height: 250px;
              object-fit: cover;
              border-radius: 12px;
              display: block;
              background: #d1fae5;
            }
            .placeholder {
              width: 100%;
              height: 100%;
              max-height: 250px;
              display: flex;
              align-items: center;
              justify-content: center;
              border-radius: 12px;
              background: linear-gradient(135deg, #ccfbf1, #ecfeff);
              color: #0f766e;
              font-weight: 700;
              text-align: center;
              font-size: 14px;
              letter-spacing: 0.8px;
            }
            .details {
              padding-top: 6px;
            }
            .title {
              font-size: 34px;
              font-weight: 800;
              margin: 0 0 14px;
              color: #0f172a;
            }
            .subtitle {
              font-size: 14px;
              letter-spacing: 1.5px;
              text-transform: uppercase;
              color: #0f766e;
              font-weight: 700;
              margin-bottom: 14px;
            }
            .info-grid {
              display: grid;
              grid-template-columns: 170px 1fr;
              row-gap: 10px;
              column-gap: 10px;
              font-size: 14px;
            }
            .label {
              color: #475569;
              font-weight: 700;
            }
            .value {
              color: #0f172a;
              font-weight: 600;
            }
            .footer {
              display: flex;
              justify-content: space-between;
              align-items: center;
              border-top: 2px solid #99f6e4;
              padding: 16px 28px 22px;
              font-size: 12px;
              color: #0f766e;
              font-weight: 700;
            }
            .seal {
              border: 2px solid #0f766e;
              color: #0f766e;
              border-radius: 999px;
              padding: 8px 14px;
              font-weight: 800;
              background: rgba(240, 253, 250, 0.8);
            }
            @media print {
              body { padding: 0; }
              .card { border-radius: 0; }
            }
          </style>
        </head>
        <body>
          <div class="card">
            <div class="topbar">
              <div class="brand">Barangay Kaong</div>
              <div class="tag">Official ID</div>
            </div>

            <div class="content">
              <div class="photo-wrap">
                ${photoUrl ? `<img src="${photoUrl}" alt="Resident Photo" />` : `<div class="placeholder">RESIDENT<br/>PHOTO</div>`}
              </div>

              <div class="details">
                <div class="title">${docName}</div>
                <div class="subtitle">Barangay Resident Record</div>

                <div class="info-grid">
                  <div class="label">Tracking No.</div>
                  <div class="value">${request.tracking_number}</div>

                  <div class="label">Purpose</div>
                  <div class="value">${request.purpose}</div>

                  <div class="label">Status</div>
                  <div class="value">${request.status}</div>

                  <div class="label">Issued</div>
                  <div class="value">${currentDate}</div>

                  <div class="label">Office</div>
                  <div class="value">Barangay Kaong, Silang, Cavite</div>
                </div>
              </div>
            </div>

            <div class="footer">
              <div>Resident Document Confirmation</div>
              <div class="seal">APPROVED</div>
            </div>
          </div>
        </body>
      </html>
    `);
    printableWindow.document.close();
    printableWindow.focus();
    setTimeout(() => printableWindow.print(), 500);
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
              onClick={() => void loadRequests()}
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
          <p className="text-[11px] text-slate-500 mt-2">
            {isFil ? 'Awtomatikong ina-update bawat 15 segundo habang bukas ang tracker.' : 'Tracking updates automatically every 15 seconds while this window is open.'}
          </p>
          {refreshError && (
            <p role="alert" className="text-[11px] text-red-700 mt-1">
              {isFil ? 'Hindi na-refresh ang mga update:' : 'Unable to refresh updates:'} {refreshError}
            </p>
          )}

          <div className="mt-4 flex items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-[11px] sm:text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={allVisibleSelected}
                onChange={() => {
                  const visibleIds = filtered.map(req => req.id);
                  setSelectedIds(prev => {
                    const next = new Set(prev);
                    if (visibleIds.every(id => next.has(id))) {
                      visibleIds.forEach(id => next.delete(id));
                    } else {
                      visibleIds.forEach(id => next.add(id));
                    }
                    return [...next];
                  });
                }}
                className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-500"
              />
              {isFil ? 'Piliin lahat' : 'Select all'}
            </label>

            <button
              type="button"
              onClick={handleDeleteSelected}
              disabled={selectedIds.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed text-white text-[11px] sm:text-xs font-bold transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {isFil ? 'Tanggalin ang napili' : 'Delete selected'}
              {selectedIds.length > 0 ? ` (${selectedIds.length})` : ''}
            </button>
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
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(req.id)}
                      onChange={() => toggleRequestSelection(req.id)}
                      className="mt-1 h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-500"
                    />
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
                  </div>

                  <div className="shrink-0 flex items-center gap-2">
                    {getStatusBadge(req.status)}
                    <button
                      type="button"
                      onClick={() => handleDeleteSingle(req.id)}
                      className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 transition-colors"
                      title={isFil ? 'Tanggalin ang kahilingan' : 'Delete request'}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <div className="text-[10px] font-semibold">
                  {req.id_verified ? (
                    <span className="text-emerald-800">{isFil ? 'Balidong ID: Beripikado' : 'Valid ID: verified'}</span>
                  ) : (
                    <span className="text-amber-800">{isFil ? 'Balidong ID: Naghihintay ng pagsusuri' : 'Valid ID: awaiting staff review'}</span>
                  )}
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

                {req.history && req.history.length > 0 && (
                  <div className="border-t border-slate-100 pt-2">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      {isFil ? 'Kasaysayan ng Status' : 'Status history'}
                    </div>
                    <div className="space-y-1">
                      {req.history.slice(-4).map((entry) => (
                        <div key={entry.id} className="text-[10px] text-slate-600 flex flex-wrap items-center gap-x-1.5">
                          <span className="font-semibold text-slate-800">
                            {entry.previous_status
                              ? `${STATUS_LABELS[entry.previous_status] || entry.previous_status} → ${STATUS_LABELS[entry.new_status] || entry.new_status}`
                              : STATUS_LABELS[entry.new_status] || entry.new_status}
                          </span>
                          <span className="text-slate-400">{new Date(entry.created_at).toLocaleString()}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {req.payment_verified ? (
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-2.5 text-xs text-emerald-900">
                    <div className="flex items-center gap-2">
                      <BadgeCheck className="w-4 h-4 text-emerald-700" />
                      <span>{isFil ? 'Na-verify na ang bayad ng residente.' : 'Payment verification approved.'}</span>
                    </div>
                    {(req.status === 'Approved' || req.status === 'Ready for Pickup' || req.status === 'Released') && (
                      <button
                        type="button"
                        onClick={() => generateDocument(req)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white font-bold"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>{isFil ? 'I-print ang Dokumento' : 'Generate Document'}</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
                    <AlertCircle className="w-4 h-4 text-amber-700" />
                    <span>{isFil ? 'Hihintayin ang approval ng admin bago mailabas ang document preview.' : 'Waiting for admin payment approval before the printable document is enabled.'}</span>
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
