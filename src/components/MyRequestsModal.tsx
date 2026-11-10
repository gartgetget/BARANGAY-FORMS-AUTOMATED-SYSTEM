import React, { useEffect, useRef, useState } from 'react';
import { RequestItem, Language, User } from '../types.ts';
import { deleteRequest, deleteRequests, fetchCurrentUser, fetchMyRequests } from '../api.ts';
import barangayLogo from '../assets/images/logo.png';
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
  const [residentProfile, setResidentProfile] = useState<User | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [filterQuery, setFilterQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const profileRequest = useRef<Promise<User | null> | null>(null);

  const loadRequests = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      if (!profileRequest.current) profileRequest.current = fetchCurrentUser();
      const [data, profile] = await Promise.all([fetchMyRequests(), profileRequest.current]);
      setRequests(data);
      setResidentProfile(profile);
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
    return () => {
      window.clearInterval(intervalId);
      profileRequest.current = null;
    };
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
        return <span className="text-[11px] font-bold text-green-800 bg-green-100 px-2 py-0.5 rounded">{STATUS_LABELS[status]}</span>;
      case 'Ready for Pickup':
        return <span className="text-[11px] font-bold text-purple-800 bg-purple-100 px-2 py-0.5 rounded">{STATUS_LABELS[status]}</span>;
      case 'Released':
        return <span className="text-[11px] font-bold text-green-900 bg-green-50 px-2 py-0.5 rounded">{STATUS_LABELS[status]}</span>;
      case 'Rejected':
        return <span className="text-[11px] font-bold text-red-800 bg-red-100 px-2 py-0.5 rounded">{STATUS_LABELS[status]}</span>;
      default:
        return <span className="text-[11px] font-medium text-slate-700 bg-slate-100 px-2 py-0.5 rounded">{status}</span>;
    }
  };

  const generateDocument = (request: RequestItem) => {
    const escapeHtml = (value: string) =>
      value.replace(/[&<>"']/g, (character) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[character] || character);
    const docName = escapeHtml(request.document_name || 'Barangay Certificate');
    const requesterBirthdate = request.requester_birthdate || residentProfile?.birthdate;
    const residentName = escapeHtml(request.requester_name?.trim() || residentProfile?.full_name?.trim() || '________________________________');
    const residentAddress = escapeHtml(request.requester_address?.trim() || residentProfile?.address_purok?.trim() || '________________________________');
    const civilStatus = escapeHtml(request.requester_civil_status?.trim() || residentProfile?.civil_status?.trim() || '________________');
    const contactNumber = escapeHtml(request.notification_contact?.trim() || residentProfile?.contact_number?.trim() || '________________');
    const purpose = escapeHtml(request.purpose || '________________________________');
    const controlNumber = escapeHtml(request.tracking_number);
    const printableWindow = window.open('', '_blank', 'width=900,height=700');
    if (!printableWindow) return;

    const today = new Date();
    const currentDate = today.toLocaleDateString('en-PH', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
    const age = requesterBirthdate
      ? (() => {
          const birthdate = new Date(requesterBirthdate);
          let years = today.getFullYear() - birthdate.getFullYear();
          const birthdayHasPassed =
            today.getMonth() > birthdate.getMonth() ||
            (today.getMonth() === birthdate.getMonth() && today.getDate() >= birthdate.getDate());
          if (!birthdayHasPassed) years -= 1;
          return Number.isFinite(years) && years >= 0 ? String(years) : '_____';
        })()
      : '_____';

    if (request.document_name?.trim().toLowerCase() === 'barangay id card') {
      const isPortraitImage = (upload: NonNullable<RequestItem['uploads']>[number]) =>
        ['image/jpeg', 'image/png', 'image/webp'].includes(upload.file_type || '') &&
        upload.file_url.startsWith(`data:${upload.file_type};base64,`);
      const portraitUpload = request.uploads?.find(
        (upload) => upload.upload_type === 'valid_id' && isPortraitImage(upload)
      ) || request.uploads?.find(isPortraitImage);
      const portrait = portraitUpload
        ? `<img class="portrait" src="${escapeHtml(portraitUpload.file_url)}" alt="Resident photo" />`
        : `<div class="portrait-placeholder">PHOTO</div>`;
      const birthdate = requesterBirthdate
        ? escapeHtml(new Date(requesterBirthdate).toLocaleDateString('en-PH'))
        : '________________';

      printableWindow.document.title = `${docName} - Barangay Kaong`;
      printableWindow.document.write(`
        <!doctype html>
        <html lang="en">
          <head>
            <meta charset="utf-8" />
            <meta name="viewport" content="width=device-width, initial-scale=1" />
            <title>${docName} - Barangay Kaong</title>
            <style>
              @page { size: A4 portrait; margin: 0; }
              * { box-sizing: border-box; }
              html, body { margin: 0; width: 210mm; min-height: 297mm; }
              body { display: grid; place-items: center; color: #17251d; font-family: Arial, sans-serif; }
              .id-card { width: 85.6mm; height: 54mm; overflow: hidden; border: .6mm solid #1d5b3b; border-radius: 2.5mm; background: #fff; display: flex; flex-direction: column; }
              .card-header { height: 13mm; flex: 0 0 13mm; display: flex; align-items: center; gap: 2mm; padding: 1.5mm 2mm; color: #fff; background: #17613e; }
              .logo { width: 9mm; height: 9mm; object-fit: contain; background: #fff; border-radius: 50%; }
              .heading { flex: 1; text-align: center; line-height: 1.25; }
              .republic { font-size: 5pt; }
              .barangay { margin-top: .5mm; font-size: 8pt; font-weight: 800; }
              .card-title { font-size: 5.5pt; font-weight: 700; letter-spacing: .3px; }
              .card-body { flex: 1; display: flex; gap: 2mm; padding: 2mm; min-height: 0; }
              .portrait, .portrait-placeholder { width: 19mm; height: 26mm; flex: 0 0 19mm; border: .3mm solid #9aab9e; object-fit: cover; background: #edf2ee; }
              .portrait-placeholder { display: grid; place-items: center; color: #647568; font-size: 6pt; }
              .details { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 1.1mm; }
              .field-label { color: #617267; font-size: 4.5pt; font-weight: 700; text-transform: uppercase; }
              .field-value { margin-top: .3mm; overflow-wrap: anywhere; font-size: 6.5pt; font-weight: 700; line-height: 1.15; }
              .name { font-size: 8pt; text-transform: uppercase; }
              .secondary { display: grid; grid-template-columns: 1fr 1fr; gap: 1mm; }
              .contact { margin-top: -.3mm; }
              .card-footer { min-height: 7mm; display: flex; justify-content: space-between; align-items: center; gap: 1mm; padding: 1mm 2mm; border-top: .3mm solid #d5dfd8; }
              .control { font-size: 5pt; font-weight: 700; }
              .validity { color: #9f2828; text-align: right; font-size: 4.2pt; font-weight: 800; }
              @media print { body { print-color-adjust: exact; -webkit-print-color-adjust: exact; } }
            </style>
          </head>
          <body>
            <main class="id-card" aria-label="Barangay resident ID card preview">
              <header class="card-header">
                <img class="logo" src="${barangayLogo}" alt="Barangay Kaong seal" />
                <div class="heading">
                  <div class="republic">REPUBLIC OF THE PHILIPPINES | MUNICIPALITY OF SILANG</div>
                  <div class="barangay">BARANGAY KAONG</div>
                  <div class="card-title">RESIDENT IDENTIFICATION CARD</div>
                </div>
              </header>
              <section class="card-body">
                ${portrait}
                <div class="details">
                  <div><div class="field-label">Full name</div><div class="field-value name">${residentName}</div></div>
                  <div><div class="field-label">Address</div><div class="field-value">${residentAddress}</div></div>
                  <div class="secondary">
                    <div><div class="field-label">Date of birth</div><div class="field-value">${birthdate}</div></div>
                    <div><div class="field-label">Age / status</div><div class="field-value">${age} / ${civilStatus}</div></div>
                  </div>
                  <div class="contact"><div class="field-label">Contact</div><div class="field-value">${contactNumber}</div></div>
                </div>
              </section>
              <footer class="card-footer">
                <div class="control">ID No. ${controlNumber}</div>
                <div class="validity">PREVIEW - NOT VALID UNTIL SIGNED AND SEALED</div>
              </footer>
            </main>
          </body>
        </html>
      `);
      printableWindow.document.close();
      printableWindow.focus();
      setTimeout(() => {
        if (!printableWindow.closed) printableWindow.print();
      }, 750);
      return;
    }

    const purposeOptions = [
      'LOCAL EMPLOYMENT',
      'SENIOR CITIZEN REQUIREMENT',
      'SCHOOL REQUIREMENT',
      'LOAN REQUIREMENT',
      'POLICE CLEARANCE REQUIREMENT',
      'OTHERS',
    ];
    const normalizedPurpose = request.purpose.toLowerCase();
    const purposeChecklist = purposeOptions.map((option) => {
      const selected = option === 'OTHERS'
        ? !purposeOptions.slice(0, -1).some((item) => normalizedPurpose.includes(item.toLowerCase().replace(' requirement', '')))
        : normalizedPurpose.includes(option.toLowerCase().replace(' requirement', ''));
      return `<div class="check-option"><span class="checkbox">${selected ? '&#10003;' : ''}</span><span>${option}${option === 'OTHERS' && selected ? `: ${purpose}` : ''}</span></div>`;
    }).join('');

    printableWindow.document.title = `${docName} - Barangay Kaong`;
    printableWindow.document.write(`
      <!doctype html>
      <html lang="en">
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <title>${docName} - Barangay Kaong</title>
          <style>
            @page { size: A4 portrait; margin: 12mm 15mm; }
            * { box-sizing: border-box; }
            body { margin: 0; color: #171717; font-family: "Times New Roman", serif; font-size: 12pt; }
            .certificate { position: relative; min-height: 252mm; padding: 0 4mm; overflow: hidden; }
            .watermark { position: absolute; width: 130mm; height: 130mm; object-fit: contain; opacity: .075; top: 50%; left: 50%; transform: translate(-50%, -50%); z-index: 0; }
            .content { position: relative; z-index: 1; }
            .letterhead { display: grid; grid-template-columns: 28mm 1fr 28mm; align-items: center; min-height: 31mm; padding: 1mm 0 3mm; border-bottom: 2px solid #202020; }
            .logo { width: 25mm; height: 25mm; object-fit: contain; }
            .heading { text-align: center; line-height: 1.25; }
            .heading .republic { font-size: 10pt; font-weight: bold; }
            .heading .barangay { font-size: 12pt; font-weight: bold; letter-spacing: 1.2px; margin-top: 2mm; }
            .heading .office { font-size: 10pt; font-weight: bold; letter-spacing: .5px; margin-top: 1mm; }
            .header-space { width: 25mm; }
            h1 { font-size: 20pt; letter-spacing: 4px; text-align: center; margin: 10mm 0 11mm; text-transform: uppercase; }
            .salutation { margin-bottom: 8mm; }
            .body-copy { line-height: 1.9; text-align: justify; text-indent: 12mm; margin: 0 5mm 6mm; }
            .line-value { display: inline-block; min-width: 45mm; max-width: 100%; text-align: center; font-weight: bold; overflow-wrap: anywhere; }
            .purpose-list { margin: 5mm 0 5mm 10mm; line-height: 1.55; }
            .check-option { display: flex; align-items: center; min-height: 6mm; gap: 3mm; }
            .checkbox { display: inline-flex; width: 5mm; height: 5mm; border: 1px solid #111; align-items: center; justify-content: center; font-family: Arial, sans-serif; font-size: 10pt; }
            .signing-area { display: grid; grid-template-columns: 1fr 1fr; gap: 10mm; align-items: end; margin-top: 7mm; }
            .thumbs { display: flex; justify-content: center; gap: 2mm; margin-bottom: 2mm; }
            .thumb-box { width: 18mm; height: 21mm; border: 1px solid #111; }
            .thumb-label { text-align: center; font-size: 9pt; font-style: italic; margin-bottom: 8mm; }
            .signature-line { border-top: 1px solid #222; text-align: center; padding-top: 1.5mm; min-height: 12mm; }
            .signatory-name { font-weight: bold; }
            .signatory-title { font-style: italic; font-size: 10pt; }
            .control { margin-top: 8mm; font-size: 10pt; }
            .validity { margin-top: 4mm; font-size: 10pt; font-style: italic; line-height: 1.35; }
            .seal-box { position: absolute; right: 7mm; bottom: 4mm; width: 25mm; height: 25mm; border: 1px solid #777; display: flex; align-items: center; justify-content: center; text-align: center; font-size: 8pt; color: #555; }
            .notice { position: relative; z-index: 1; margin: 5mm 0 0; padding-top: 2mm; border-top: 1px solid #aaa; text-align: center; color: #555; font: 8pt Arial, sans-serif; }
            @media print {
              body { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
              .certificate { min-height: 252mm; }
              .notice { position: fixed; bottom: 0; left: 0; right: 0; }
            }
          </style>
        </head>
        <body>
          <main class="certificate">
            <img class="watermark" src="${barangayLogo}" alt="" />
            <div class="content">
              <header class="letterhead">
                <img class="logo" src="${barangayLogo}" alt="Barangay Kaong seal" />
                <div class="heading">
                  <div class="republic">Republic of the Philippines<br />Province of Cavite<br />Municipality of Silang</div>
                  <div class="barangay">BARANGAY KAONG</div>
                  <div class="office">OFFICE OF THE SANGGUNIANG BARANGAY</div>
                </div>
                <div class="header-space" aria-hidden="true"></div>
              </header>
              <h1>${docName}</h1>
              <div class="salutation">To Whom It May Concern:</div>
              <p class="body-copy">
                This is to certify that <span class="line-value">${residentName}</span>,
                <span class="line-value">${age}</span> years of age, ${civilStatus},
                Filipino, resident of Sitio <span class="line-value">${residentAddress}</span>,
                Barangay Kaong, Silang, Cavite, is a law-abiding citizen and is issued this
                certification upon request for <span class="line-value">${purpose}</span>.
              </p>
              <p class="body-copy">
                Issued this <span class="line-value">${today.getDate()}</span> day of
                <span class="line-value">${today.toLocaleDateString('en-PH', { month: 'long', year: 'numeric' })}</span> at the Office of the Sangguniang
                Barangay, Kaong, Silang, Cavite.
              </p>
              <section class="purpose-list" aria-label="Purpose">
                ${purposeChecklist}
              </section>
              <section class="signing-area">
                <div>
                  <div class="thumbs"><div class="thumb-box"></div><div class="thumb-box"></div></div>
                  <div class="thumb-label">THUMB MARKS</div>
                  <div class="signature-line">Signature over Printed Name</div>
                </div>
                <div>
                  <div class="signature-line"><span class="signatory-name">________________________</span><br /><span class="signatory-title">Barangay Secretary</span></div>
                  <div class="signature-line" style="margin-top: 12mm"><span class="signatory-name">________________________</span><br /><span class="signatory-title">Punong Barangay</span></div>
                </div>
              </section>
              <div class="control"><strong>Control No.:</strong> ${controlNumber}</div>
              <div class="validity">
                <p>Note: Any mark, erasure or alteration of any entry may invalidate this certification.</p>
                <p>This certification expires six (6) months after the date of issue.</p>
                <strong>NOT valid without the official seal and authorized signatures.</strong>
              </div>
              <div class="seal-box">OFFICIAL<br />SEAL</div>
            </div>
          </main>
          <p class="notice">Generated ${currentDate} from the Barangay Kaong Portal. This preview requires review, official seal, and authorized signatures before use.</p>
        </body>
      </html>
    `);
    printableWindow.document.close();
    printableWindow.focus();
    setTimeout(() => {
      if (!printableWindow.closed) printableWindow.print();
    }, 750);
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
