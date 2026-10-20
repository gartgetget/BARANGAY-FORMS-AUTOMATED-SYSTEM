import React, { useEffect, useState } from 'react';
import { SystemOverview, Language } from '../types.ts';
import { fetchSystemOverview } from '../api.ts';
import { 
  Database, 
  GitBranch, 
  BarChart3, 
  Shield, 
  CheckCircle, 
  Clock, 
  ArrowRight,
  Server,
  Lock,
  FileText
} from 'lucide-react';

interface AgileArchitectureViewProps {
  language: Language;
}

export const AgileArchitectureView: React.FC<AgileArchitectureViewProps> = ({ language }) => {
  const isFil = language === 'fil';
  const [overview, setOverview] = useState<SystemOverview | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSystemOverview()
      .then(data => setOverview(data))
      .catch(err => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-8">
      {/* Research Anchor Card */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div>
            <span className="text-xs font-bold text-emerald-800 bg-emerald-100 px-2.5 py-1 rounded-full uppercase tracking-wider">
              {isFil ? 'BSIT Developmental Research Capstone' : 'BSIT Developmental Research Capstone'}
            </span>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mt-2">
              Web-Based Document Request and Processing System for the Residents of Kaong
            </h2>
            <p className="text-sm text-emerald-800 font-medium">
              Barangay Kaong, Silang, Cavite, Philippines
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-amber-800 bg-amber-100 px-3 py-1.5 rounded-xl border border-amber-200 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span>
              <span>{isFil ? 'Kasalukuyang Yugto: Siklo 1' : 'Current Phase: Cycle 1 Active'}</span>
            </span>
          </div>
        </div>

        <p className="text-sm text-slate-600 leading-relaxed max-w-4xl">
          {isFil 
            ? 'Ang proyektong ito ay tumutugon sa suliranin ng mga residente ng Kaong: mahabang pila, paulit-ulit na pagbalik dahil sa nakalimutang requirements, limitadong oras ng opisina (half-day Biyernes, sarado Sabado-Linggo), at kawalan ng pantay na proseso (palakasan). Ginagamit ng pananaliksik ang Agile Development Model at sinusuri gamit ang Technology Acceptance Model (TAM).'
            : 'This developmental research addresses recurring civic challenges in Barangay Kaong: long walk-in queues, repeated return trips due to forgotten requirements, restricted operating hours (half-day Friday, closed weekends), and personal connection favoritism. The system establishes a fair First-Come, First-Served queue while empowering barangay staff with digital oversight.'}
        </p>

        {/* 3 Core Pillars */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6 pt-6 border-t border-slate-100">
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70">
            <div className="flex items-center gap-2 text-emerald-800 font-bold text-sm mb-1.5">
              <GitBranch className="w-4 h-4" />
              <span>Agile Development Model</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              {isFil 
                ? 'Binuo sa 4 na tuluy-tuloy na siklo na may pagsusuri at feedback ng komunidad sa bawat yugto.'
                : 'Constructed through 4 iterative Agile cycles with evaluation checkpoints after each cycle.'}
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70">
            <div className="flex items-center gap-2 text-blue-800 font-bold text-sm mb-1.5">
              <BarChart3 className="w-4 h-4" />
              <span>Technology Acceptance Model (TAM)</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              {isFil 
                ? 'Sinusukat ang Perceived Usefulness (PU), Perceived Ease of Use (PEOU), at Behavioral Intention (BI).'
                : 'Anchored on Davis (1989) TAM evaluating PU, PEOU, and Behavioral Intention to Use across users.'}
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70">
            <div className="flex items-center gap-2 text-amber-800 font-bold text-sm mb-1.5">
              <Shield className="w-4 h-4" />
              <span>Data Privacy Act of 2012</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              {isFil 
                ? 'Mahigpit na proteksyon sa sensitibong datos ng ID at personal na impormasyon alinsunod sa RA 10173.'
                : 'Full role-based protection restricting ID cards and personal documents to staff inspection only.'}
            </p>
          </div>
        </div>
      </div>

      {/* Agile Cycles Progress Board */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm">
        <div className="flex items-center gap-2 mb-2">
          <GitBranch className="w-5 h-5 text-emerald-700" />
          <h3 className="text-lg font-bold text-slate-900">
            {isFil ? 'Plano ng mga Siklo (Agile Roadmap)' : 'Agile Development Cycles & Roadmap'}
          </h3>
        </div>
        <p className="text-xs text-slate-500 mb-6">
          {isFil 
            ? 'Bawat siklo ay may gumaganang bahagi na susuriin bago magpatuloy sa kasunod.'
            : 'Each cycle delivers working, verifiable software modules aligned with the capstone specifications.'}
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Cycle 1 (ACTIVE / DELIVERED) */}
          <div className="p-5 rounded-2xl bg-emerald-50/70 border-2 border-emerald-500 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold text-emerald-800 bg-emerald-200/70 px-2 py-0.5 rounded">
                  CYCLE 1 · READY
                </span>
                <CheckCircle className="w-4 h-4 text-emerald-600" />
              </div>
              <h4 className="font-bold text-sm text-slate-900 mb-2">
                {isFil ? 'Pundasyon, Auth & Database' : 'Foundations, Auth & Requirements'}
              </h4>
              <ul className="text-xs text-slate-600 space-y-1.5">
                <li>✓ Relational SQLite (9 tables)</li>
                <li>✓ Bcrypt hashed passwords & JWT</li>
                <li>✓ Resident & Staff role access</li>
                <li>✓ 4 Core Documents & Requirements</li>
                <li>✓ Staff requirement editor</li>
                <li>✓ Pre-seeded demo credentials</li>
              </ul>
            </div>
            <div className="mt-4 pt-3 border-t border-emerald-200 text-[11px] font-semibold text-emerald-800 flex items-center justify-between">
              <span>{isFil ? 'Naitayo at Gumagana' : 'Delivered & Working'}</span>
              <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
            </div>
          </div>

          {/* Cycle 2 (NEXT) */}
          <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold text-slate-700 bg-slate-200 px-2 py-0.5 rounded">
                  CYCLE 2 · NEXT
                </span>
                <Clock className="w-4 h-4 text-slate-400" />
              </div>
              <h4 className="font-bold text-sm text-slate-900 mb-2">
                {isFil ? 'Pagsusumite & Upload ng ID' : 'Online Form & Uploads'}
              </h4>
              <ul className="text-xs text-slate-600 space-y-1.5">
                <li>• Multi-step online request form</li>
                <li>• Purpose specification</li>
                <li>• Upload requirements & Valid ID</li>
                <li>• Manual staff ID verification</li>
                <li>• Tracking number generator</li>
              </ul>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-200 text-[11px] font-semibold text-slate-500">
              {isFil ? 'Nakahanda para sa feedback' : 'Awaiting feedback to start'}
            </div>
          </div>

          {/* Cycle 3 */}
          <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold text-slate-700 bg-slate-200 px-2 py-0.5 rounded">
                  CYCLE 3
                </span>
                <Clock className="w-4 h-4 text-slate-400" />
              </div>
              <h4 className="font-bold text-sm text-slate-900 mb-2">
                {isFil ? 'Staff Dashboard & Queue' : 'Staff Queue & Tracking'}
              </h4>
              <ul className="text-xs text-slate-600 space-y-1.5">
                <li>• FIFO Queue (Fairness focus)</li>
                <li>• 7 status transitions</li>
                <li>• Approve / Needs Correction</li>
                <li>• Authorized pickup designee</li>
                <li>• Resident real-time tracking</li>
              </ul>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-200 text-[11px] font-semibold text-slate-500">
              {isFil ? 'Kasunod na siklo' : 'Upcoming Sprint'}
            </div>
          </div>

          {/* Cycle 4 */}
          <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold text-slate-700 bg-slate-200 px-2 py-0.5 rounded">
                  CYCLE 4
                </span>
                <Clock className="w-4 h-4 text-slate-400" />
              </div>
              <h4 className="font-bold text-sm text-slate-900 mb-2">
                {isFil ? 'SMS Gateway & TAM Module' : 'SMS Gateway & TAM Eval'}
              </h4>
              <ul className="text-xs text-slate-600 space-y-1.5">
                <li>• Pluggable SMS (Mock & Semaphore)</li>
                <li>• Ready for Pickup alert</li>
                <li>• 5-point Likert TAM Survey</li>
                <li>• Mean score + verbal interpretation</li>
                <li>• Final capstone polish</li>
              </ul>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-200 text-[11px] font-semibold text-slate-500">
              {isFil ? 'Huling siklo' : 'Final Sprint'}
            </div>
          </div>
        </div>
      </div>

      {/* Database Schema & Technical Rationale */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div>
            <div className="flex items-center gap-2">
              <Database className="w-5 h-5 text-emerald-700" />
              <h3 className="text-lg font-bold text-slate-900">
                {isFil ? 'Relasyonal na Database (9 na Talahanayan)' : 'Relational Database Architecture (9 Tables)'}
              </h3>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              {isFil 
                ? 'Pinapatakbo gamit ang SQLite WebAssembly (sql.js). Isang utos lamang ang kailangan sa laptop ng estudyante nang walang hiwalay na pag-install ng database server.'
                : 'Powered by SQLite (WebAssembly / sql.js). Zero external DBMS dependency; runs instantly on any student laptop with one command.'}
            </p>
          </div>

          <div className="text-right">
            <span className="text-xs font-semibold text-slate-500 block">
              {isFil ? 'Lokasyon ng File:' : 'Database File:'}
            </span>
            <code className="text-xs font-mono bg-slate-100 text-emerald-900 px-2 py-1 rounded">
              /data/kaong_system.sqlite
            </code>
          </div>
        </div>

        {/* 9 Tables Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mt-4">
          {[
            { name: 'users', desc: 'Residents, Staff, Admin credentials & Purok address', count: overview?.counts.users || 3, status: 'Active & Seeded' },
            { name: 'documents', desc: 'Barangay Clearance, ID, Indigency, Cedula definitions', count: overview?.counts.documents || 4, status: 'Active & Seeded' },
            { name: 'requirements', desc: 'Dynamic requirement checklists per document', count: overview?.counts.requirements || 11, status: 'Active & Configurable' },
            { name: 'requests', desc: 'Tracking number, purpose, FIFO queue position, status', count: overview?.counts.requests || 0, status: 'Cycle 2 Ready' },
            { name: 'uploads', desc: 'Uploaded requirement files, valid IDs, file metadata', count: 0, status: 'Cycle 2 Ready' },
            { name: 'status_history', desc: 'Audit trail of all 7 workflow state transitions', count: 0, status: 'Cycle 3 Ready' },
            { name: 'authorized_pickups', desc: 'Designated representative name, relationship & ID details', count: 0, status: 'Cycle 3 Ready' },
            { name: 'sms_logs', desc: 'Dispatched SMS alerts (Mock DB log & Semaphore gateway)', count: 0, status: 'Cycle 4 Ready' },
            { name: 'evaluations', desc: 'TAM 5-point Likert questionnaire responses (PU, PEOU, BI)', count: overview?.counts.evaluations || 0, status: 'Cycle 4 Ready' },
          ].map((table) => (
            <div key={table.name} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="font-mono text-xs font-bold text-emerald-950">
                    {table.name}
                  </span>
                  <span className="text-[10px] font-semibold text-slate-500 tabular-nums">
                    {table.count} {isFil ? 'rekord' : 'records'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 leading-snug">
                  {table.desc}
                </p>
              </div>
              <div className="mt-2 text-[10px] font-semibold text-emerald-800 flex items-center gap-1">
                <CheckCircle className="w-3 h-3 text-emerald-600" />
                <span>{table.status}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Why SQLite Relational Engine? */}
        <div className="mt-6 p-4 rounded-2xl bg-amber-50/70 border border-amber-200/80">
          <h4 className="text-xs font-bold uppercase tracking-wider text-amber-900 mb-1">
            {isFil ? 'Bakit ito ang pinakasimpleng stack para sa laptop ng estudyante?' : 'Why is this the simplest stack for a student laptop?'}
          </h4>
          <p className="text-xs text-amber-950 leading-relaxed">
            {isFil 
              ? 'Ang paggamit ng Node.js Express kasama ang SQLite (via sql.js) ay nagbibigay ng tunay na Relational Database Management System (RDBMS) na may ACID transactions at foreign keys nang hindi nangangailangan ng hiwalay na pag-install ng PostgreSQL, MySQL, o Docker. Isang utos lang (npm run dev) ay bubuksan na ang buong database, backend API, at responsive frontend.'
              : 'Using Node.js + Express + SQLite (sql.js) delivers genuine relational tables with foreign keys and ACID transactions without needing PostgreSQL/MySQL servers or Docker daemon setups. A single command (`npm run dev`) bootstraps both the relational backend and modern frontend, guaranteed to run smoothly on any student PC without memory or configuration bottlenecks.'}
          </p>
        </div>
      </div>
    </div>
  );
};
