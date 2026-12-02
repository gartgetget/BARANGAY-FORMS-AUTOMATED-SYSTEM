import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AdminRequestItem, Language } from '../types.ts';
import { deleteRequests, fetchAllRequests, fetchRequestDetails, updateRequestStatus } from '../api.ts';
import logoUrl from '../assets/images/logo.png';
import {
  MonitorPlay,
  Search,
  RefreshCw,
  FileText,
  UserCheck,
  AlertCircle,
  CheckCircle2,
  Clock,
  Inbox,
  X,
  Printer,
  Loader2,
  ClipboardList,
  Trash2,
  ShieldCheck,
  CalendarDays,
  FileSpreadsheet,
  FileDown,
  Download,
  ChevronDown,
  MoreHorizontal,
} from 'lucide-react';

interface AdminRequestsViewProps {
  language: Language;
  showDashboard?: boolean;
}

const ALL_STATUSES = ['Submitted', 'Under Review', 'Needs Correction', 'Approved', 'Ready for Pickup', 'Released', 'Rejected'] as const;
const NEXT_STATUSES: Record<string, string[]> = {
  Submitted: ['Under Review'],
  'Under Review': ['Needs Correction', 'Approved', 'Rejected'],
  'Needs Correction': ['Under Review'],
  Approved: ['Ready for Pickup'],
  'Ready for Pickup': ['Released'],
  Released: [],
  Rejected: [],
};

const statusLabel = (status: string, lang: Language): string => {
  const isFil = lang === 'fil';
  switch (status) {
    case 'Submitted': return isFil ? 'Naisumite na' : 'Submitted';
    case 'Under Review': return isFil ? 'Susuri ng Kawani' : 'Under Review';
    case 'Needs Correction': return isFil ? 'May Kulang / Iwasto' : 'Needs Correction';
    case 'Approved': return isFil ? 'Aprubado' : 'Approved';
    case 'Ready for Pickup': return isFil ? 'Handa nang I-claim' : 'Ready for Pickup';
    case 'Released': return isFil ? 'Nabigay na' : 'Released';
    case 'Rejected': return isFil ? 'Tinanggihan' : 'Rejected';
    default: return status;
  }
};

const toDateKey = (value?: string | null): string => {
  if (!value) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
};

const formatReportDate = (value?: string | null): string => {
  if (!value) return '—';
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00` : value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString();
};

const getTodayDateKey = (): string => {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
};

const statusBadgeClass = (status: string): string => {
  switch (status) {
    case 'Submitted': return 'text-amber-800 bg-amber-100 border-amber-200';
    case 'Under Review': return 'text-blue-800 bg-blue-100 border-blue-200';
    case 'Needs Correction': return 'text-orange-800 bg-orange-100 border-orange-200';
    case 'Approved': return 'text-green-800 bg-green-100 border-green-200';
    case 'Ready for Pickup': return 'text-purple-800 bg-purple-100 border-purple-200';
    case 'Released': return 'text-green-900 bg-green-50 border-green-200';
    case 'Rejected': return 'text-red-800 bg-red-100 border-red-200';
    default: return 'text-slate-600 bg-slate-100 border-slate-200';
  }
};

const REQUEST_STATUS_CHART_COLORS: Record<string, string> = {
  Submitted: '#c49a45',
  'Under Review': '#5f8f87',
  'Needs Correction': '#c77a4a',
  Approved: '#75a889',
  'Ready for Pickup': '#398875',
  Released: '#176b53',
  Rejected: '#b86b68',
};

export const StatusBadge: React.FC<{ status: string; language: Language }> = ({ status, language }) => (
  <span className={`text-[11px] font-bold px-2 py-0.5 rounded border whitespace-nowrap ${statusBadgeClass(status)}`}>
    {statusLabel(status, language)}
  </span>
);

interface RequestActionsMenuProps {
  isOpen: boolean;
  isFil: boolean;
  canEditReleaseDate: boolean;
  onToggle: () => void;
  onHandle: () => void;
  onEditReleaseDate: () => void;
}

const RequestActionsMenu: React.FC<RequestActionsMenuProps> = ({
  isOpen,
  isFil,
  canEditReleaseDate,
  onToggle,
  onHandle,
  onEditReleaseDate,
}) => (
  <div className="flex flex-col items-end gap-1">
    <button
      type="button"
      onClick={onToggle}
      aria-label={isFil ? 'Mga aksyon sa kahilingan' : 'Request actions'}
      aria-haspopup="menu"
      aria-expanded={isOpen}
      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50"
    >
      <MoreHorizontal className="h-5 w-5" />
    </button>
    {isOpen && (
      <div role="menu" className="flex w-36 flex-col gap-1 rounded-lg border border-slate-200 bg-white p-1 shadow-lg">
        {canEditReleaseDate && (
          <button
            type="button"
            role="menuitem"
            onClick={onEditReleaseDate}
            className="w-full rounded-md px-2 py-2 text-left text-xs font-semibold text-slate-700 transition-colors hover:bg-emerald-50 hover:text-emerald-800"
          >
            {isFil ? 'I-edit ang Petsa ng Pag-release' : 'Edit Release Date'}
          </button>
        )}
        <button
          type="button"
          role="menuitem"
          onClick={onHandle}
          className="w-full rounded-md px-2 py-2 text-left text-xs font-semibold text-slate-700 transition-colors hover:bg-emerald-50 hover:text-emerald-800"
        >
          {isFil ? 'I-handle' : 'Handle'}
        </button>
      </div>
    )}
  </div>
);

export const AdminRequestsView: React.FC<AdminRequestsViewProps> = ({ language, showDashboard = false }) => {
  const isFil = language === 'fil';
  const [requests, setRequests] = useState<AdminRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [handlingRequest, setHandlingRequest] = useState<AdminRequestItem | null>(null);
  const [openActionMenuId, setOpenActionMenuId] = useState<number | null>(null);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [smsNotice, setSmsNotice] = useState<string | null>(null);
  const [dateField, setDateField] = useState<'created_at' | 'released_at'>('created_at');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [exporting, setExporting] = useState<'excel' | 'pdf' | null>(null);
  const [reportMenuOpen, setReportMenuOpen] = useState(false);
  const reportMenuRef = useRef<HTMLDivElement>(null);

  const loadRequests = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAllRequests();
      setRequests(data);
      setSmsNotice(null);
    } catch (err: any) {
      setError(err.message || 'Failed to load requests.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRequests();
  }, []);

  useEffect(() => {
    if (!reportMenuOpen) return;
    const closeMenu = (event: MouseEvent) => {
      if (reportMenuRef.current && !reportMenuRef.current.contains(event.target as Node)) {
        setReportMenuOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setReportMenuOpen(false);
    };
    document.addEventListener('mousedown', closeMenu);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('mousedown', closeMenu);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [reportMenuOpen]);

  const counts = useMemo(() => {
    const byStatus: Record<string, number> = {};
    for (const r of requests) {
      byStatus[r.status] = (byStatus[r.status] || 0) + 1;
    }
    return byStatus;
  }, [requests]);

  const dashboardYear = new Date().getFullYear();
  const monthlyRequestData = useMemo(() => {
    const months = Array.from({ length: 12 }, () => ({ previousYear: 0, currentYear: 0 }));
    for (const request of requests) {
      const date = new Date(request.created_at);
      if (Number.isNaN(date.getTime())) continue;
      const bucket = months[date.getMonth()];
      if (date.getFullYear() === dashboardYear) bucket.currentYear += 1;
      if (date.getFullYear() === dashboardYear - 1) bucket.previousYear += 1;
    }

    return months.map((month, index) => ({
      ...month,
      label: new Intl.DateTimeFormat(isFil ? 'fil-PH' : 'en-US', { month: 'short' })
        .format(new Date(dashboardYear, index, 1)),
    }));
  }, [requests, dashboardYear, isFil]);

  const topRequestedDocuments = useMemo(() => {
    const grouped = new Map<string, { name: string; count: number; statuses: Record<string, number> }>();
    for (const request of requests) {
      const name = request.document_name || (isFil ? 'Hindi tinukoy' : 'Unspecified document');
      const key = `${request.document_id}:${name}`;
      const item = grouped.get(key) || { name, count: 0, statuses: {} };
      item.count += 1;
      item.statuses[request.status] = (item.statuses[request.status] || 0) + 1;
      grouped.set(key, item);
    }

    return Array.from(grouped.values())
      .map((item) => ({
        ...item,
        commonStatus: Object.entries(item.statuses).sort((a, b) => b[1] - a[1])[0]?.[0] || '',
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [requests, isFil]);

  const statusBreakdown = useMemo(() => ALL_STATUSES
    .map((status) => ({
      status,
      count: counts[status] || 0,
      color: REQUEST_STATUS_CHART_COLORS[status],
    }))
    .filter((item) => item.count > 0), [counts]);

  const todayRequestCount = requests.filter((request) => toDateKey(request.created_at) === getTodayDateKey()).length;
  const currentMonthKey = getTodayDateKey().slice(0, 7);
  const releasedThisMonthCount = requests.filter((request) =>
    request.status === 'Released' && toDateKey(request.released_at).slice(0, 7) === currentMonthKey
  ).length;
  const maxMonthlyRequests = Math.max(
    1,
    ...monthlyRequestData.flatMap((month) => [month.previousYear, month.currentYear])
  );
  const donutCircumference = 2 * Math.PI * 42;
  let donutOffset = 0;
  const statusDonutSegments = statusBreakdown.map((item) => {
    const length = (item.count / Math.max(requests.length, 1)) * donutCircumference;
    const segment = { ...item, length, offset: donutOffset };
    donutOffset += length;
    return segment;
  });

  const handleDeleteSelected = async () => {
    if (selectedIds.length === 0) return;

    const confirmed = window.confirm(
      isFil
        ? `Tanggalin ang ${selectedIds.length} napiling kahilingan?`
        : `Delete the ${selectedIds.length} selected application(s)?`
    );
    if (!confirmed) return;

    try {
      await deleteRequests(selectedIds);
      setRequests(prev => prev.filter(item => !selectedIds.includes(item.id)));
      setSelectedIds([]);
    } catch (err: any) {
      alert(err.message || (isFil ? 'Hindi natanggal ang mga napiling aplikasyon.' : 'Unable to delete selected applications.'));
    }
  };

  const filtered = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return requests.filter(r => {
      const matchesStatus = statusFilter === 'All' || r.status === statusFilter;
      if (!matchesStatus) return false;

      if (dateFrom || dateTo) {
        const dateValue = dateField === 'released_at' ? r.released_at : r.created_at;
        const key = toDateKey(dateValue);
        if (!key) return false;
        if (dateFrom && key < dateFrom) return false;
        if (dateTo && key > dateTo) return false;
      }

      if (!q) return true;
      return (
        r.tracking_number.toLowerCase().includes(q) ||
        (r.resident_name || '').toLowerCase().includes(q) ||
        (r.document_name || '').toLowerCase().includes(q) ||
        r.purpose.toLowerCase().includes(q)
      );
    });
  }, [requests, searchQuery, statusFilter, dateFrom, dateTo, dateField]);

  const allVisibleSelected = filtered.length > 0 && filtered.every(req => selectedIds.includes(req.id));

  const reportRows = () => filtered.map((r, index) => ({
    'No.': index + 1,
    'Tracking No.': r.tracking_number,
    'Queue No.': r.queue_number,
    'Resident': r.resident_name || '',
    'Username': r.resident_username || '',
    'Contact': r.resident_contact || '',
    'Purok': r.resident_purok || '',
    'Document': r.document_name || '',
    'Purpose': r.purpose,
    'Status': statusLabel(r.status, language),
    'Request Date': formatReportDate(r.created_at),
    'Release Date': formatReportDate(r.released_at),
  }));

  const exportExcel = async () => {
    if (filtered.length === 0) return;
    setExporting('excel');
    try {
      const ExcelJS = await import('exceljs');
      const rows = reportRows();
      const columns = Object.keys(rows[0]);
      const workbook = new ExcelJS.Workbook();
      workbook.creator = 'Barangay Kaong';
      workbook.created = new Date();

      const worksheet = workbook.addWorksheet('Requests Report');
      worksheet.columns = columns.map((key, index) => ({
        key,
        width: [6, 18, 10, 24, 16, 16, 20, 24, 30, 16, 14, 14][index] ?? 16,
      }));

      const titleRow = 1;
      const subtitleRow = 2;
      const filterRow = 4;
      const headerRow = 6;
      worksheet.mergeCells(titleRow, 2, titleRow, columns.length);
      worksheet.mergeCells(subtitleRow, 2, subtitleRow, columns.length);
      worksheet.mergeCells(filterRow, 1, filterRow, columns.length);
      worksheet.getCell('B1').value = 'Barangay Kaong - Document Requests Report';
      worksheet.getCell('B1').font = { name: 'Arial', size: 16, bold: true, color: { argb: 'FF1565D8' } };
      worksheet.getCell('B1').alignment = { vertical: 'middle' };
      worksheet.getCell('B2').value = `Generated: ${new Date().toLocaleString()}`;
      worksheet.getCell('B2').font = { name: 'Arial', size: 9, color: { argb: 'FF475569' } };
      worksheet.getCell('B2').alignment = { vertical: 'middle' };
      worksheet.getRow(titleRow).height = 34;
      worksheet.getRow(subtitleRow).height = 20;

      const filterParts = [
        `Status: ${statusFilter === 'All' ? 'All' : statusLabel(statusFilter, language)}`,
        dateFrom || dateTo
          ? `${dateField === 'released_at' ? 'Release date' : 'Request date'}: ${dateFrom || 'start'} to ${dateTo || 'today'}`
          : 'Date range: All',
        `Records: ${filtered.length}`,
      ];
      worksheet.getCell(filterRow, 1).value = filterParts.join('  |  ');
      worksheet.getCell(filterRow, 1).font = { name: 'Arial', size: 9, color: { argb: 'FF1E293B' } };
      worksheet.getRow(filterRow).height = 20;

      const headers = worksheet.getRow(headerRow);
      headers.values = [undefined, ...columns];
      headers.height = 24;
      headers.eachCell((cell) => {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1565D8' } };
        cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
        cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
      });

      rows.forEach((row) => {
        worksheet.addRow(Object.values(row));
      });
      worksheet.autoFilter = {
        from: { row: headerRow, column: 1 },
        to: { row: headerRow + rows.length, column: columns.length },
      };
      worksheet.views = [{ state: 'frozen', ySplit: headerRow }];
      worksheet.pageSetup = {
        orientation: 'landscape',
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 0,
      };

      const logoResponse = await fetch(logoUrl);
      if (!logoResponse.ok) {
        throw new Error('Could not load the Barangay Kaong logo for the Excel report.');
      }
      const logoBlob = await logoResponse.blob();
      const logoDataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') resolve(reader.result);
          else reject(new Error('Could not prepare the Barangay Kaong logo for the Excel report.'));
        };
        reader.onerror = () => reject(reader.error || new Error('Could not read the Barangay Kaong logo.'));
        reader.readAsDataURL(logoBlob);
      });
      const logoImageId = workbook.addImage({
        base64: logoDataUrl,
        extension: 'png',
      });
      worksheet.addImage(logoImageId, {
        tl: { col: 0, row: 0 },
        ext: { width: 40, height: 40 },
      });

      const buffer = await workbook.xlsx.writeBuffer();
      const downloadUrl = URL.createObjectURL(new Blob([new Uint8Array(buffer)], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }));
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = `barangay-kaong-requests-${new Date().toISOString().slice(0, 10)}.xlsx`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 0);
    } catch (err: any) {
      alert(err?.message || 'Failed to export Excel report.');
    } finally {
      setExporting(null);
    }
  };

  const exportPdf = async () => {
    if (filtered.length === 0) return;
    setExporting('pdf');
    try {
      const [{ jsPDF }, autoTableModule] = await Promise.all([
        import('jspdf'),
        import('jspdf-autotable'),
      ]);
      const autoTable = autoTableModule.default;
      const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });

      const logoResponse = await fetch(logoUrl);
      if (!logoResponse.ok) {
        throw new Error('Could not load the Barangay Kaong logo for the PDF report.');
      }
      const logoBlob = await logoResponse.blob();
      const logoDataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') resolve(reader.result);
          else reject(new Error('Could not prepare the Barangay Kaong logo for the PDF report.'));
        };
        reader.onerror = () => reject(reader.error || new Error('Could not read the Barangay Kaong logo.'));
        reader.readAsDataURL(logoBlob);
      });

      doc.addImage(logoDataUrl, 'PNG', 30, 18, 42, 42);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(21, 101, 216);
      doc.setFontSize(16);
      doc.text('Barangay Kaong - Document Requests Report', 82, 35);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(71, 85, 105);
      doc.setFontSize(9);
      doc.text(`Generated: ${new Date().toLocaleString()}`, 82, 52);
      const filterParts = [
        `Status: ${statusFilter === 'All' ? 'All' : statusLabel(statusFilter, language)}`,
        dateFrom || dateTo
          ? `${dateField === 'released_at' ? 'Release date' : 'Request date'}: ${dateFrom || 'start'} to ${dateTo || 'today'}`
          : 'Date range: All',
        `Records: ${filtered.length}`,
      ];
      doc.setTextColor(30, 41, 59);
      doc.text(filterParts.join('  |  '), 30, 74);

      autoTable(doc, {
        startY: 86,
        head: [['No.', 'Tracking No.', 'Resident', 'Document', 'Status', 'Request Date', 'Release Date']],
        body: filtered.map((r, index) => [
          String(index + 1),
          r.tracking_number,
          r.resident_name || '—',
          r.document_name || '—',
          statusLabel(r.status, language),
          formatReportDate(r.created_at),
          formatReportDate(r.released_at),
        ]),
        styles: { fontSize: 8, cellPadding: 4 },
        headStyles: { fillColor: [21, 101, 216], textColor: 255, fontStyle: 'bold' },
        alternateRowStyles: { fillColor: [240, 253, 244] },
        margin: { left: 30, right: 30 },
      });

      doc.save(`barangay-kaong-requests-${new Date().toISOString().slice(0, 10)}.pdf`);
    } catch (err: any) {
      alert(err?.message || 'Failed to export PDF report.');
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="space-y-6">
      {showDashboard && (
        <>
      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700">
          {error}
        </div>
      )}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="min-w-0">
          <div className="mb-1 inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700">
            <MonitorPlay className="h-3.5 w-3.5" />
            {isFil ? 'Pamamahala ng Kahilingan' : 'Staff & Admin Overview'}
          </div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            {isFil ? 'Dashboard ng mga Kahilingan' : 'Request Dashboard'}
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            {isFil ? 'Buod ng mga kahilingan, dokumento, at kasalukuyang status.' : 'Overview of resident requests, requested documents, and current status.'}
          </p>
        </div>
        <button
          onClick={loadRequests}
          className="inline-flex shrink-0 items-center justify-center gap-2 self-start rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 sm:self-center"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{isFil ? 'I-refresh' : 'Refresh'}</span>
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-start justify-between gap-2">
            <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{isFil ? 'Mga Kahilingan Ngayon' : "Today's Requests"}</div>
            <CalendarDays className="h-4 w-4 shrink-0 text-emerald-700" />
          </div>
          <div className="mt-2 text-2xl font-extrabold tabular-nums text-slate-900">{todayRequestCount}</div>
          <div className="mt-1 text-[10px] text-slate-400">{new Date().toLocaleDateString()}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-start justify-between gap-2">
            <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{isFil ? 'Kabuuang Kahilingan' : 'Total Requests'}</div>
            <Inbox className="h-4 w-4 shrink-0 text-teal-700" />
          </div>
          <div className="mt-2 text-2xl font-extrabold tabular-nums text-slate-900">{requests.length}</div>
          <div className="mt-1 text-[10px] text-slate-400">{isFil ? 'Lahat ng status' : 'All statuses'}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-start justify-between gap-2">
            <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{isFil ? 'Naghihintay ng Review' : 'Waiting for Review'}</div>
            <Clock className="h-4 w-4 shrink-0 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold tabular-nums text-slate-900">
            {(counts.Submitted || 0) + (counts['Under Review'] || 0)}
          </div>
          <div className="mt-1 text-[10px] text-slate-400">{isFil ? 'Submitted o sinusuri' : 'Submitted or under review'}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-start justify-between gap-2">
            <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{isFil ? 'Na-release Ngayong Buwan' : 'Released This Month'}</div>
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold tabular-nums text-slate-900">{releasedThisMonthCount}</div>
          <div className="mt-1 text-[10px] text-slate-400">{isFil ? 'Batay sa petsa ng release' : 'Based on release date'}</div>
        </div>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">{isFil ? 'Mga Kahilingan Bawat Buwan' : 'Monthly Requests'}</h3>
            <p className="mt-1 text-[10px] text-slate-400">{dashboardYear - 1} {isFil ? 'kumpara sa' : 'compared with'} {dashboardYear}</p>
          </div>
          <div className="flex items-center gap-3 text-[10px] font-semibold text-slate-500">
            <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-emerald-200" />{dashboardYear - 1}</span>
            <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-emerald-700" />{dashboardYear}</span>
          </div>
        </div>
        <div className="grid grid-cols-12 gap-1 sm:gap-2">
          {monthlyRequestData.map((month) => (
            <div key={month.label} className="flex min-w-0 flex-col items-center">
              <div className="flex h-36 w-full items-end justify-center gap-0.5 border-b border-slate-200 sm:gap-1">
                <div
                  title={`${dashboardYear - 1}: ${month.previousYear}`}
                  className="w-2 rounded-t bg-emerald-200 transition-all sm:w-3"
                  style={{ height: month.previousYear ? `${Math.max(5, (month.previousYear / maxMonthlyRequests) * 100)}%` : '0%' }}
                />
                <div
                  title={`${dashboardYear}: ${month.currentYear}`}
                  className="w-2 rounded-t bg-emerald-700 transition-all sm:w-3"
                  style={{ height: month.currentYear ? `${Math.max(5, (month.currentYear / maxMonthlyRequests) * 100)}%` : '0%' }}
                />
              </div>
              <span className="mt-1 text-[8px] text-slate-400 sm:text-[10px]">{month.label}</span>
            </div>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 xl:col-span-3">
          <div className="mb-4">
            <h3 className="text-sm font-bold text-slate-900">{isFil ? 'Pinakamaraming Hinihinging Dokumento' : 'Top Requested Documents'}</h3>
            <p className="mt-1 text-[10px] text-slate-400">{isFil ? 'Batay sa kabuuang kahilingan' : 'Ranked by total requests'}</p>
          </div>
          {topRequestedDocuments.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">{isFil ? 'Wala pang datos ng kahilingan.' : 'No request data yet.'}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[430px] text-left text-[10px]">
                <thead className="text-slate-400">
                  <tr className="border-b border-slate-100">
                    <th className="py-2 pr-3 font-semibold">{isFil ? 'Dokumento' : 'Document'}</th>
                    <th className="px-2 py-2 font-semibold">{isFil ? 'Karaniwang Status' : 'Common Status'}</th>
                    <th className="px-2 py-2 text-right font-semibold">{isFil ? 'Bilang' : 'Requests'}</th>
                    <th className="py-2 pl-2 text-right font-semibold">{isFil ? 'Bahagi' : 'Share'}</th>
                  </tr>
                </thead>
                <tbody>
                  {topRequestedDocuments.map((document) => {
                    const share = requests.length ? Math.round((document.count / requests.length) * 100) : 0;
                    return (
                      <tr key={document.name} className="border-b border-slate-50 last:border-0">
                        <td className="max-w-[150px] truncate py-2.5 pr-3 font-semibold text-slate-800">{document.name}</td>
                        <td className="px-2 py-2.5 text-slate-500">{statusLabel(document.commonStatus, language)}</td>
                        <td className="px-2 py-2.5 text-right font-semibold tabular-nums text-slate-700">{document.count}</td>
                        <td className="py-2.5 pl-2 text-right tabular-nums text-slate-500">{share}%</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 xl:col-span-2">
          <div className="mb-4">
            <h3 className="text-sm font-bold text-slate-900">{isFil ? 'Paghahati ng Status' : 'Request Status Breakdown'}</h3>
            <p className="mt-1 text-[10px] text-slate-400">{isFil ? 'Lahat ng kasalukuyang kahilingan' : 'All current requests'}</p>
          </div>
          <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
            <div className="relative h-36 w-36 shrink-0" role="img" aria-label={isFil ? 'Tsart ng status ng kahilingan' : 'Request status chart'}>
              <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
                <circle cx="60" cy="60" r="42" fill="none" stroke="#e2e8f0" strokeWidth="16" />
                {statusDonutSegments.map((segment) => (
                  <circle
                    key={segment.status}
                    cx="60"
                    cy="60"
                    r="42"
                    fill="none"
                    stroke={segment.color}
                    strokeWidth="16"
                    strokeDasharray={`${segment.length} ${donutCircumference - segment.length}`}
                    strokeDashoffset={-segment.offset}
                  />
                ))}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-xl font-extrabold tabular-nums text-slate-900">{requests.length}</span>
                <span className="text-[9px] text-slate-400">{isFil ? 'Kahilingan' : 'Requests'}</span>
              </div>
            </div>
            <div className="grid w-full grid-cols-1 gap-x-3 gap-y-2 sm:max-w-[190px]">
              {statusBreakdown.length === 0 ? (
                <p className="text-center text-xs text-slate-400">{isFil ? 'Wala pang datos.' : 'No data yet.'}</p>
              ) : statusBreakdown.map((item) => (
                <div key={item.status} className="flex items-center justify-between gap-2 text-[10px]">
                  <span className="flex min-w-0 items-center gap-1.5 text-slate-600">
                    <span className="h-2 w-2 shrink-0 rounded-sm" style={{ backgroundColor: item.color }} />
                    <span className="truncate">{statusLabel(item.status, language)}</span>
                  </span>
                  <span className="font-bold tabular-nums text-slate-800">{item.count}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
        </>
      )}

      {!showDashboard && (
        <>
      {/* Filters */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative w-full sm:max-w-sm">
            <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isFil ? 'Maghanap: tracking no., residente, dokumento...' : 'Search: tracking no., resident, document...'}
              className="w-full pl-9 pr-3 py-2.5 bg-white border border-slate-200 rounded-xl text-xs sm:text-sm focus:border-emerald-600 focus:outline-none shadow-sm"
            />
          </div>
          <div className="flex items-center gap-2">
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
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-red-600 hover:bg-red-700 disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed text-white text-[11px] sm:text-xs font-bold transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {isFil ? 'Tanggalin ang napili' : 'Delete selected'}
              {selectedIds.length > 0 ? ` (${selectedIds.length})` : ''}
            </button>
          </div>
        </div>

        {/* Status Filter Dropdown */}
        <div className="flex items-center gap-2">
          <label htmlFor="admin-status-filter" className="text-[10px] font-bold uppercase tracking-wider text-slate-500 shrink-0">
            {isFil ? 'Status' : 'Status'}
          </label>
          <select
            id="admin-status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs sm:text-sm font-semibold text-slate-700 focus:border-emerald-600 focus:outline-none shadow-sm min-w-[180px]"
          >
            <option value="All">{isFil ? 'Lahat ng Status' : 'All Statuses'}</option>
            {ALL_STATUSES.map((s) => (
              <option key={s} value={s}>
                {statusLabel(s, language)}
              </option>
            ))}
          </select>
        </div>

        {/* Date Filter & Report Export */}
        <div className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-4 shadow-sm">
          <div className="flex flex-col xl:flex-row xl:items-end xl:justify-between gap-3">
            <div className="flex flex-wrap items-end gap-2.5">
              <div className="flex items-center gap-2 self-center text-xs font-bold text-slate-700">
                <CalendarDays className="w-4 h-4 text-emerald-700" />
                {isFil ? 'Filter ng Petsa' : 'Date Filter'}
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  {isFil ? 'Uri ng Petsa' : 'Date Type'}
                </label>
                <select
                  value={dateField}
                  onChange={(e) => setDateField(e.target.value as 'created_at' | 'released_at')}
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:border-emerald-600 focus:outline-none"
                >
                  <option value="created_at">{isFil ? 'Petsa ng Kahilingan' : 'Request Date'}</option>
                  <option value="released_at">{isFil ? 'Petsa ng Pag-release' : 'Release Date'}</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  {isFil ? 'Mula' : 'From'}
                </label>
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:border-emerald-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  {isFil ? 'Hanggang' : 'To'}
                </label>
                <input
                  type="date"
                  value={dateTo}
                  min={dateFrom || undefined}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:border-emerald-600 focus:outline-none"
                />
              </div>
              {(dateFrom || dateTo) && (
                <button
                  type="button"
                  onClick={() => { setDateFrom(''); setDateTo(''); }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                  {isFil ? 'I-clear' : 'Clear'}
                </button>
              )}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <span className="text-[11px] text-slate-500 font-medium">
                {isFil
                  ? `${filtered.length} sa ${requests.length} kahilingan`
                  : `${filtered.length} of ${requests.length} requests`}
              </span>
              <div className="relative" ref={reportMenuRef}>
                <button
                  type="button"
                  onClick={() => setReportMenuOpen(open => !open)}
                  disabled={exporting !== null || filtered.length === 0}
                  aria-haspopup="menu"
                  aria-expanded={reportMenuOpen}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed text-white text-xs font-bold transition-colors"
                >
                  <Download className="w-4 h-4" />
                  {exporting !== null
                    ? (isFil ? 'Ginagawa...' : 'Generating...')
                    : (isFil ? 'Gumawa ng Report' : 'Generate Reports')}
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${reportMenuOpen ? 'rotate-180' : ''}`} />
                </button>

                {reportMenuOpen && (
                  <div role="menu" className="absolute right-0 top-full mt-2 z-20 w-52 rounded-xl border border-slate-200 bg-white p-1 shadow-xl">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => { setReportMenuOpen(false); void exportExcel(); }}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-xs font-semibold text-slate-700 hover:bg-emerald-50 hover:text-emerald-900 transition-colors"
                    >
                      <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
                      {isFil ? 'Excel (.xlsx)' : 'Excel (.xlsx)'}
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => { setReportMenuOpen(false); void exportPdf(); }}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-xs font-semibold text-slate-700 hover:bg-red-50 hover:text-red-800 transition-colors"
                    >
                      <FileDown className="w-4 h-4 text-red-700" />
                      {isFil ? 'PDF (.pdf)' : 'PDF (.pdf)'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-2xl flex items-start gap-2.5 text-xs text-red-700">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
          <span>{error}</span>
        </div>
      )}
      {smsNotice && (
        <div role="status" className="p-4 bg-amber-50 border border-amber-200 rounded-2xl text-xs text-amber-900">
          {smsNotice}
        </div>
      )}

      {loading ? (
        <div className="py-16 text-center text-sm text-slate-500">
          <Loader2 className="w-6 h-6 mx-auto animate-spin text-emerald-700 mb-2" />
          <span>{isFil ? 'Ikinakarga ang mga kahilingan...' : 'Loading document requests...'}</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-12 text-center bg-white rounded-2xl border border-slate-200 p-8">
          <ClipboardList className="w-8 h-8 mx-auto text-slate-300 mb-2" />
          <p className="text-sm font-semibold text-slate-700">
            {isFil ? 'Walang tugma na kahilingan sa kasalukuyang filter.' : 'No matching document requests found.'}
          </p>
          <p className="text-xs text-slate-400 mt-1">
            {isFil ? 'Iwasto ang paghahanap o filter ng status.' : 'Adjust your search or status filter.'}
          </p>
        </div>
      ) : (
        <>
          {/* Desktop: Table */}
          <div className="hidden md:block bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-left">
                  <tr className="text-[11px] uppercase tracking-wider text-slate-500">
                    <th className="px-4 py-3 font-bold"># / Queue</th>
                    <th className="px-4 py-3 font-bold">{isFil ? 'Residente' : 'Resident'}</th>
                    <th className="px-4 py-3 font-bold">{isFil ? 'Dokumento' : 'Document'}</th>
                    <th className="px-4 py-3 font-bold">{isFil ? 'Layunin' : 'Purpose'}</th>
                    <th className="px-4 py-3 font-bold">{isFil ? 'Papeles' : 'Uploads'}</th>
                    <th className="px-4 py-3 font-bold">{isFil ? 'Petsa ng Kahilingan' : 'Request Date'}</th>
                    <th className="px-4 py-3 font-bold">{isFil ? 'Petsa ng Release' : 'Release Date'}</th>
                    <th className="px-4 py-3 font-bold">{isFil ? 'Status' : 'Status'}</th>
                    <th className="px-4 py-3 font-bold text-right">{isFil ? 'Aksyon' : 'Action'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map(req => (
                    <tr key={req.id} className="hover:bg-emerald-50/40 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(req.id)}
                            onChange={() => setSelectedIds(prev => prev.includes(req.id) ? prev.filter(id => id !== req.id) : [...prev, req.id])}
                            className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-500"
                          />
                          <div>
                            <div className="font-mono font-extrabold text-emerald-950 text-[11px]">{req.tracking_number}</div>
                            <div className="text-[10px] text-slate-400">#{req.queue_number} {isFil ? 'sa pila' : 'in line'}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900 truncate max-w-[160px]">{req.resident_name}</div>
                        <div className="text-[10px] text-slate-400 truncate max-w-[160px]">{req.resident_contact}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-800 truncate max-w-[140px]">{req.document_name}</div>
                        <div className="text-[10px] text-emerald-700 truncate max-w-[140px]">{req.document_tagalog_name}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-slate-700 truncate max-w-[180px]" title={req.purpose}>{req.purpose}</div>
                        {req.specific_details && <div className="text-[10px] text-slate-400 truncate max-w-[180px]">{req.specific_details}</div>}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1 text-slate-600 font-semibold tabular-nums">
                          <FileText className="w-3.5 h-3.5 text-slate-400" />
                          {req.upload_count ?? 0}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                        {formatReportDate(req.created_at)}
                      </td>
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                        {formatReportDate(req.released_at)}
                      </td>
                      <td className="px-4 py-3"><StatusBadge status={req.status} language={language} /></td>
                      <td className="px-4 py-3 text-right">
                        <RequestActionsMenu
                          isOpen={openActionMenuId === req.id}
                          isFil={isFil}
                          canEditReleaseDate={req.status === 'Released'}
                          onToggle={() => setOpenActionMenuId(openActionMenuId === req.id ? null : req.id)}
                          onHandle={() => {
                            setOpenActionMenuId(null);
                            setHandlingRequest(req);
                          }}
                          onEditReleaseDate={() => {
                            setOpenActionMenuId(null);
                            setHandlingRequest(req);
                          }}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile: Cards */}
          <div className="md:hidden space-y-3">
            {filtered.map(req => (
              <div key={req.id} className="p-4 bg-white border border-slate-200 rounded-2xl shadow-sm space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2 min-w-0 flex-1">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(req.id)}
                      onChange={() => setSelectedIds(prev => prev.includes(req.id) ? prev.filter(id => id !== req.id) : [...prev, req.id])}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-500"
                    />
                    <div className="min-w-0">
                      <div className="font-mono text-xs font-extrabold text-emerald-950">{req.tracking_number}</div>
                      <div className="text-[10px] text-slate-400">#{req.queue_number} {isFil ? 'sa pila' : 'in line'} · {isFil ? 'Hiningi' : 'Requested'} {formatReportDate(req.created_at)}</div>
                    </div>
                  </div>
                  <StatusBadge status={req.status} language={language} />
                </div>

                <div className="bg-slate-50/80 rounded-xl p-3 text-xs space-y-1.5">
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400 shrink-0">{isFil ? 'Residente:' : 'Resident:'}</span>
                    <span className="font-semibold text-slate-900 text-right truncate">{req.resident_name}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400 shrink-0">{isFil ? 'Dokumento:' : 'Document:'}</span>
                    <span className="font-semibold text-slate-800 text-right truncate">{req.document_name}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400 shrink-0">{isFil ? 'Papeles:' : 'Uploads:'}</span>
                    <span className="text-slate-700 tabular-nums">{req.upload_count ?? 0}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400 shrink-0">{isFil ? 'Na-release:' : 'Released:'}</span>
                    <span className="text-slate-700">{formatReportDate(req.released_at)}</span>
                  </div>
                </div>

                <div className="flex justify-end">
                  <RequestActionsMenu
                    isOpen={openActionMenuId === req.id}
                    isFil={isFil}
                    canEditReleaseDate={req.status === 'Released'}
                    onToggle={() => setOpenActionMenuId(openActionMenuId === req.id ? null : req.id)}
                    onHandle={() => {
                      setOpenActionMenuId(null);
                      setHandlingRequest(req);
                    }}
                    onEditReleaseDate={() => {
                      setOpenActionMenuId(null);
                      setHandlingRequest(req);
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Handle Request Modal */}
      {handlingRequest && (
        <AdminHandleModal
          request={handlingRequest}
          language={language}
          onClose={() => setHandlingRequest(null)}
          onUpdated={(updated) => {
            setRequests(prev => prev.map(r => (r.id === updated.id ? { ...r, ...updated } : r)));
            if (updated.sms_notification?.status === 'mocked') {
              setSmsNotice(isFil
                ? 'Nai-log ang mock SMS; walang totoong text message na ipinadala.'
                : 'Mock SMS logged; no real text message was sent.');
            } else if (updated.sms_notification?.status === 'skipped') {
              setSmsNotice(isFil
                ? `Na-update ang status ngunit hindi naipadala ang SMS: ${updated.sms_notification.error || 'walang contact number'}.`
                : `Request status updated, but SMS was skipped: ${updated.sms_notification.error || 'no contact number is available.'}`);
            } else if (updated.sms_notification?.status === 'failed') {
              setError(
                isFil
                  ? `Na-update ang status ngunit nabigo ang SMS: ${updated.sms_notification.error || 'hindi alam na dahilan'}`
                  : `Request status updated, but SMS delivery failed: ${updated.sms_notification.error || 'unknown error'}`
              );
            }
            setHandlingRequest(null);
          }}
        />
      )}
        </>
      )}
    </div>
  );
};

interface AdminHandleModalProps {
  request: AdminRequestItem;
  language: Language;
  onClose: () => void;
  onUpdated: (updatedRequest: AdminRequestItem & {
    sms_notification?: { status: 'sent' | 'mocked' | 'failed' | 'skipped'; error?: string };
  }) => void;
}

const AdminHandleModal: React.FC<AdminHandleModalProps> = ({ request, language, onClose, onUpdated }) => {
  const isFil = language === 'fil';
  const [details, setDetails] = useState<any | null>(null);
  const [preview, setPreview] = useState<{ fileName: string; fileType: string; url: string } | null>(null);
  const [thumbnailUrls, setThumbnailUrls] = useState<Record<number, string>>({});
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(true);
  const [nextStatus, setNextStatus] = useState<string>(request.status);
  const [remarks, setRemarks] = useState(request.staff_remarks || '');
  const [paymentVerified, setPaymentVerified] = useState<boolean>(Boolean(request.payment_verified));
  const [idVerified, setIdVerified] = useState<boolean>(Boolean(request.id_verified));
  const [idVerificationRemarks, setIdVerificationRemarks] = useState(request.id_verification_remarks || '');
  const [releaseDate, setReleaseDate] = useState(toDateKey(request.released_at) || getTodayDateKey());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isFinalized = request.status === 'Released' || request.status === 'Rejected';

  useEffect(() => {
    const images = (details?.uploads || []).filter((upload: any) =>
      Number.isInteger(upload.id) &&
      String(upload.file_type || '').startsWith('image/') &&
      typeof upload.file_url === 'string'
    );
    setThumbnailUrls(Object.fromEntries(images.map((upload: any) => [upload.id, upload.file_url])));
  }, [details?.uploads]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await fetchRequestDetails(request.id);
        if (!cancelled) setDetails(data);
      } catch (err: any) {
        if (!cancelled) setError(err.message || 'Failed to load details.');
      } finally {
        if (!cancelled) setLoadingDetails(false);
      }
    })();
    return () => { cancelled = true; };
  }, [request.id]);

  const handleUploadPreview = (upload: { file_name: string; file_type?: string; file_url?: string }) => {
    if (!upload.file_url) {
      setPreviewError(isFil ? 'Hindi available ang preview para sa file na ito.' : 'Preview is unavailable for this file.');
      return;
    }

    setPreviewError(null);
    setPreview({
      fileName: upload.file_name,
      fileType: upload.file_type || '',
      url: upload.file_url,
    });
  };

  const handleSave = async () => {
    setError(null);
    if (nextStatus === 'Released' && !releaseDate) {
      setError(isFil ? 'Ilagay ang petsa ng pag-release.' : 'Enter a release date.');
      return;
    }
    if ((nextStatus === 'Needs Correction' || nextStatus === 'Rejected') && !remarks.trim()) {
      setError(isFil ? 'Kailangan ng puna kapag "May Kulang" o "Tinanggihan".' : 'Remarks are required for Needs Correction or Rejected.');
      return;
    }

    setSaving(true);
    try {
      const result = await updateRequestStatus(
        request.id,
        nextStatus,
        remarks.trim(),
        paymentVerified,
        idVerified,
        idVerificationRemarks.trim(),
        nextStatus === 'Released' ? releaseDate : undefined
      );
      onUpdated({
        ...request,
        ...result.request,
        payment_verified: paymentVerified,
        id_verified: idVerified,
        sms_notification: result.sms_notification,
      });
    } catch (err: any) {
      setError(err.message || 'Failed to update request.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-2xl w-full p-5 sm:p-8 shadow-2xl border border-slate-200 relative my-6 sm:my-8 max-h-[93vh] sm:max-h-[92vh] overflow-y-auto flex flex-col justify-between">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          aria-label="Close"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="border-b border-slate-100 pb-4 mb-5">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="text-xs font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded uppercase tracking-wider">
              {isFil ? 'Kahilingan ng Residente' : 'Resident Request'}
            </span>
            <StatusBadge status={request.status} language={language} />
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 font-mono">
            {request.tracking_number}
          </h2>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 mt-1">
            <span className="font-semibold text-emerald-800">{request.document_name}</span>
            <span>·</span>
            <span>#{request.queue_number} {isFil ? 'sa pila' : 'in line'}</span>
            <span>·</span>
            <span>{new Date(request.created_at).toLocaleString()}</span>
          </div>
        </div>

        <div className="space-y-5 flex-1">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2.5 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          {/* Resident & Request Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1.5">
              <div><span className="text-slate-400">{isFil ? 'Residente:' : 'Resident:'}</span> <strong className="text-slate-900">{request.resident_name}</strong></div>
              <div><span className="text-slate-400">{isFil ? 'Username:' : 'Username:'}</span> <span className="text-slate-700">{request.resident_username}</span></div>
              <div><span className="text-slate-400">{isFil ? 'Telepono:' : 'Contact:'}</span> <span className="text-slate-700">{request.resident_contact}</span></div>
              <div><span className="text-slate-400">{isFil ? 'Purok:' : 'Purok:'}</span> <span className="text-slate-700">{request.resident_purok}</span></div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1.5">
              <div>
                <span className="text-slate-400 block">{isFil ? 'Layunin ng Dokumento:' : 'Purpose of Request:'}</span>
                <span className="text-slate-900 font-semibold">{request.purpose}</span>
              </div>
              {request.specific_details && (
                <div>
                  <span className="text-slate-400 block">{isFil ? 'Partikular na Detalye:' : 'Specific Details:'}</span>
                  <span className="text-slate-700">{request.specific_details}</span>
                </div>
              )}
              <div>
                <span className="text-slate-400 block">{isFil ? 'Bayad sa Pagproseso:' : 'Processing Fee:'}</span>
                <span className="text-slate-700 font-semibold">
                  {request.processing_fee === 0 ? (isFil ? 'LIBRE' : 'FREE') : `₱${request.processing_fee?.toFixed(2)}`}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">{isFil ? 'Aasahan na Araw:' : 'Expected Turnaround:'}</span>
                <span className="text-slate-700">{request.processing_days} {isFil ? 'araw' : (request.processing_days === 1 ? 'day' : 'days')}</span>
              </div>
            </div>
          </div>

          {/* Authorized Pickup */}
          {details?.authorized_pickup && (
            <div className="text-xs text-emerald-900 bg-emerald-50/70 border border-emerald-100 p-3 rounded-xl flex items-start gap-2">
              <UserCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold block">{isFil ? 'Itinalagang Kinatawan:' : 'Authorized Representative:'}</span>
                <span>{details.authorized_pickup.authorized_name} ({details.authorized_pickup.relationship}) — {details.authorized_pickup.valid_id_type}</span>
              </div>
            </div>
          )}

          {/* Uploaded Files */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2 flex items-center gap-2">
              <FileText className="w-4 h-4 text-emerald-700" />
              {isFil ? 'Na-upload na mga Papeles / ID' : 'Uploaded Requirements & IDs'}
            </h4>
            {loadingDetails ? (
              <div className="text-xs text-slate-400 py-3">{isFil ? 'Ikinakarga...' : 'Loading...'}</div>
            ) : !details?.uploads?.length ? (
              <div className="text-xs text-slate-500 italic bg-slate-50 border border-slate-200 rounded-xl p-3">
                {isFil ? 'Walang in-upload na file para sa kahilingang ito.' : 'No files uploaded for this request.'}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {details.uploads.map((u: any, idx: number) => (
                  <div key={u.id || idx} className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50">
                    {u.upload_type === 'valid_id' && (
                      <div className={`px-2 py-1 text-[10px] font-bold ${details.id_verified ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'}`}>
                        {details.id_verified
                          ? (isFil ? 'Beripikadong ID' : 'ID verified')
                          : (isFil ? 'Naghihintay ng beripikasyon' : 'ID verification pending')}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => handleUploadPreview(u)}
                      className="flex h-28 w-full flex-col items-center justify-center gap-1.5 text-slate-500 hover:text-emerald-700 disabled:cursor-wait"
                      title={isFil ? 'I-click para tingnan ang file' : 'Click to preview file'}
                    >
                      {thumbnailUrls[u.id] ? (
                        <img src={thumbnailUrls[u.id]} alt={u.file_name} className="h-full w-full object-cover" />
                      ) : (
                        <>
                          <FileText className="w-7 h-7" />
                          <span className="text-[10px] font-bold">{isFil ? 'I-click para tingnan' : 'Click to preview'}</span>
                        </>
                      )}
                    </button>
                    <div className="px-2 py-1.5 text-[10px] text-slate-600 bg-white border-t border-slate-100">
                      <div className="font-bold truncate">{u.file_name}</div>
                      <div className="text-slate-400">{((u.file_size || 0) / 1024).toFixed(0)} KB</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {previewError && (
              <p role="alert" className="mt-2 text-xs text-red-700">{previewError}</p>
            )}
          </div>

          <div className={`rounded-2xl border p-4 space-y-3 ${idVerified ? 'bg-emerald-50/70 border-emerald-200' : 'bg-amber-50/70 border-amber-200'}`}>
            <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
              {isFil ? 'Manwal na Beripikasyon ng Balidong ID' : 'Manual Valid ID Verification'}
            </h4>
            <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={idVerified}
                onChange={(e) => setIdVerified(e.target.checked)}
                disabled={!details?.uploads?.length}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-500"
              />
              <span>
                {isFil
                  ? 'Personal kong sinuri ang ID at kinumpirma ang pagkakakilanlan ng residente.'
                  : 'I manually inspected the uploaded ID and verified the resident’s identity.'}
              </span>
            </label>
            {!details?.uploads?.length && (
              <p className="text-[11px] text-amber-900">
                {isFil ? 'Kailangan munang may i-upload na ID o dokumento bago makapag-verify.' : 'An uploaded ID or document is required before verification.'}
              </p>
            )}
            <label className="block text-xs font-bold text-slate-700">
              {isFil ? 'Puna sa ID (opsyonal)' : 'ID verification remarks (optional)'}
              <textarea
                rows={2}
                value={idVerificationRemarks}
                onChange={(e) => setIdVerificationRemarks(e.target.value)}
                className="mt-1 w-full px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-xs sm:text-sm focus:border-emerald-600 focus:outline-none resize-none"
              />
            </label>
          </div>

          {/* Status History */}
          {details?.history?.length > 0 && (
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                {isFil ? 'Kasaysayan ng Status (Audit Trail)' : 'Status History (Audit Trail)'}
              </h4>
              <div className="space-y-1.5">
                {details.history.map((h: any) => (
                  <div key={h.id} className="text-[11px] text-slate-600 bg-slate-50 border border-slate-200/80 rounded-lg p-2 flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <span className="font-semibold text-slate-800">
                        {h.previous_status ? `${statusLabel(h.previous_status, language)} → ${statusLabel(h.new_status, language)}` : statusLabel(h.new_status, language)}
                      </span>
                      {h.remarks && <span className="block text-slate-500 pl-3.5">“{h.remarks}”</span>}
                      <span className="text-[10px] text-slate-400">
                        {h.changed_by_name || 'System'} · {new Date(h.created_at).toLocaleString()}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Handle: Status Change */}
          <div className={`rounded-2xl border p-4 space-y-3 ${isFinalized ? 'bg-slate-100 border-slate-200' : 'bg-emerald-50/70 border-emerald-200'}`}>
            <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
              <MonitorPlay className="w-4 h-4 text-emerald-700" />
              {isFil ? 'I-handle ang Kahilingan' : 'Handle This Request'}
            </h4>

            <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-white p-3 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={paymentVerified}
                onChange={(e) => setPaymentVerified(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-500"
              />
              <label className="cursor-pointer leading-relaxed">
                {isFil
                  ? 'Na-verify ko na ang residente ay nakapagbayad at handa na ang document generation.'
                  : 'I verified that the resident has paid and the document may be generated for printing.'}
              </label>
            </div>

            {(request.status === 'Released' || nextStatus === 'Released') && (
              <label className="block text-xs font-bold text-slate-700">
                {isFil ? 'Petsa ng Pag-release' : 'Release Date'}
                <input
                  type="date"
                  required
                  value={releaseDate}
                  onChange={(e) => setReleaseDate(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-xs sm:text-sm focus:border-emerald-600 focus:outline-none"
                />
              </label>
            )}

            {isFinalized ? (
              <p className="text-xs text-slate-500 italic">
                {request.status === 'Released'
                  ? (isFil
                    ? 'Pinal na ang kahilingan; maaari lamang itama ang petsa ng pag-release.'
                    : 'This request is finalized; you can still correct its release date.')
                  : (isFil
                    ? 'Pinal na ang kahilingang ito (Tinanggihan) at hindi na maibabago.'
                    : 'This request is finalized (Rejected) and can no longer be changed.')}
              </p>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      {isFil ? 'Bagong Status' : 'New Status'}
                    </label>
                    <select
                      value={nextStatus}
                      onChange={(e) => setNextStatus(e.target.value)}
                      className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-xs sm:text-sm focus:border-emerald-600 focus:outline-none"
                    >
                      {[request.status, ...(NEXT_STATUSES[request.status] || [])]
                        .filter((status, index, values) => values.indexOf(status) === index)
                        .map(s => (
                        <option key={s} value={s}>{statusLabel(s, language)}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      {isFil ? 'Puna ng Kawani / Punong Barangay' : 'Official Remarks'}
                    </label>
                    <textarea
                      rows={2}
                      value={remarks}
                      onChange={(e) => setRemarks(e.target.value)}
                      placeholder={
                        isFil
                          ? 'hal. Kumpleto ang mga papeles; maghihintay ng SMS para sa pickup.'
                          : 'e.g. Complete requirements; wait for SMS pickup alert.'
                      }
                      className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-xs sm:text-sm focus:border-emerald-600 focus:outline-none resize-none"
                    />
                  </div>
                </div>
              </>
            )}

            {(!isFinalized || request.status === 'Released') && (
              <button
                onClick={handleSave}
                disabled={
                  saving ||
                  (
                    nextStatus === request.status &&
                    remarks === (request.staff_remarks || '') &&
                    paymentVerified === Boolean(request.payment_verified) &&
                    idVerified === Boolean(request.id_verified) &&
                    idVerificationRemarks === (request.id_verification_remarks || '') &&
                    (nextStatus !== 'Released' || releaseDate === toDateKey(request.released_at))
                  )
                }
                className="w-full py-3 bg-emerald-800 hover:bg-emerald-900 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-xs sm:text-sm rounded-xl shadow-md transition-all flex items-center justify-center gap-2"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                <span>
                  {saving
                    ? (isFil ? 'Inililigtas...' : 'Saving...')
                    : request.status === 'Released'
                      ? (isFil ? 'I-save ang Petsa ng Pag-release' : 'Save Release Date')
                      : (isFil ? 'I-save ang Katayuan' : 'Save Status Update')}
                </span>
              </button>
            )}
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 flex justify-between items-center mt-5">
          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-xl transition-all flex items-center gap-1.5"
          >
            <Printer className="w-4 h-4" />
            <span>{isFil ? 'I-print' : 'Print'}</span>
          </button>
          <button
            onClick={onClose}
            className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs sm:text-sm rounded-xl transition-colors"
          >
            {isFil ? 'Isara' : 'Close'}
          </button>
        </div>
      </div>
    </div>
    {preview && (
      <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/80 p-3 sm:p-6" role="dialog" aria-modal="true" aria-label={preview.fileName}>
        <div className="flex h-full max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
            <h3 className="truncate text-sm font-bold text-slate-800">{preview.fileName}</h3>
            <button
              type="button"
              onClick={() => setPreview(null)}
              className="shrink-0 rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              aria-label={isFil ? 'Isara ang preview' : 'Close preview'}
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="min-h-0 flex-1 bg-slate-100">
            {preview.fileType.startsWith('image/') ? (
              <img src={preview.url} alt={preview.fileName} className="h-full w-full object-contain" />
            ) : (
              <iframe src={preview.url} title={preview.fileName} className="h-full w-full border-0" />
            )}
          </div>
        </div>
      </div>
    )}
    </>
  );
};
