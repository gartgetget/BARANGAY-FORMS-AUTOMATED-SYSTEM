import React, { useEffect, useState } from 'react';
import { SystemOverview, Language } from '../types.ts';
import { fetchSystemOverview } from '../api.ts';
import { 
  Database, 
  GitBranch, 
  BarChart3, 
  Shield, 
  CheckCircle, 
  ArrowRight,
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
              {isFil ? 'BSIT na Pananaliksik na Capstone' : 'BSIT Developmental Research Capstone'}
            </span>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mt-2">
              {isFil 
                ? 'Web-Based na Sistema ng Kahilingan at Pagproseso ng Dokumento para sa mga Residente ng Kaong'
                : 'Web-Based Document Request and Processing System for the Residents of Kaong'}
            </h2>
            <p className="text-sm text-emerald-800 font-medium">
              Barangay Kaong, Silang, Cavite, Philippines
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-emerald-800 bg-emerald-100 px-3 py-1.5 rounded-xl border border-emerald-200 flex items-center gap-1.5">
            <CheckCircle className="w-3.5 h-3.5" />
            <span>{isFil ? 'Nakumpleto: Siklo 1–4' : 'Completed: Cycles 1–4'}</span>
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
              <span>{isFil ? 'Agile Development Model' : 'Agile Development Model'}</span>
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
                  {isFil ? 'SIKLO 1 · NAKATAKDA' : 'CYCLE 1 · READY'}
                </span>
                <CheckCircle className="w-4 h-4 text-emerald-600" />
              </div>
              <h4 className="font-bold text-sm text-slate-900 mb-2">
                {isFil ? 'Pundasyon, Auth & Database' : 'Foundations, Auth & Requirements'}
              </h4>
              <ul className="text-xs text-slate-600 space-y-1.5">
                <li>✓ {isFil ? 'MongoDB na may 9 na koleksyon' : 'MongoDB with 9 collections'}</li>
                <li>✓ {isFil ? 'Bcrypt na passwords at JWT' : 'Bcrypt hashed passwords & JWT'}</li>
                <li>✓ {isFil ? 'Access para sa Residente & Kawani' : 'Resident & Staff role access'}</li>
                <li>✓ {isFil ? '4 Pangunahing Dokumento & Kahingian' : '4 Core Documents & Requirements'}</li>
                <li>✓ {isFil ? 'Editor ng kahingian para sa kawani' : 'Staff requirement editor'}</li>
                <li>✓ {isFil ? 'Opsyonal na demo accounts' : 'Optional seeded demo accounts'}</li>
              </ul>
            </div>
            <div className="mt-4 pt-3 border-t border-emerald-200 text-[11px] font-semibold text-emerald-800 flex items-center justify-between">
              <span>{isFil ? 'Naitayo at Gumagana' : 'Delivered & Working'}</span>
              <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
            </div>
          </div>

          {/* Cycle 2 */}
          <div className="p-5 rounded-2xl bg-emerald-50/70 border-2 border-emerald-500 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold text-emerald-800 bg-emerald-200/70 px-2 py-0.5 rounded">
                  {isFil ? 'SIKLO 2 · KUMPLETO' : 'CYCLE 2 · COMPLETE'}
                </span>
                <CheckCircle className="w-4 h-4 text-emerald-600" />
              </div>
              <h4 className="font-bold text-sm text-slate-900 mb-2">
                {isFil ? 'Pagsusumite & Upload ng ID' : 'Online Form & Uploads'}
              </h4>
              <ul className="text-xs text-slate-600 space-y-1.5">
                <li>• {isFil ? 'Maramihang hakbang na online form' : 'Multi-step online request form'}</li>
                <li>• {isFil ? 'Pagtukoy ng layunin ng dokumento' : 'Purpose specification'}</li>
                <li>• {isFil ? 'Upload ng mga kahingian at Valid ID' : 'Upload requirements & Valid ID'}</li>
                <li>• {isFil ? 'Manwal na beripikasyon ng ID ng kawani' : 'Manual staff ID verification'}</li>
                <li>• {isFil ? 'Tagagawa ng tracking number' : 'Tracking number generator'}</li>
              </ul>
            </div>
            <div className="mt-4 pt-3 border-t border-emerald-200 text-[11px] font-semibold text-emerald-800">
              {isFil ? 'Naipatupad at gumagana' : 'Implemented & Working'}
            </div>
          </div>

          {/* Cycle 3 */}
          <div className="p-5 rounded-2xl bg-emerald-50/70 border-2 border-emerald-500 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold text-emerald-800 bg-emerald-200/70 px-2 py-0.5 rounded">
                  {isFil ? 'SIKLO 3 · KUMPLETO' : 'CYCLE 3 · COMPLETE'}
                </span>
                <CheckCircle className="w-4 h-4 text-emerald-600" />
              </div>
              <h4 className="font-bold text-sm text-slate-900 mb-2">
                {isFil ? 'Staff Dashboard & Queue' : 'Staff Queue & Tracking'}
              </h4>
              <ul className="text-xs text-slate-600 space-y-1.5">
                <li>• {isFil ? 'FIFO na Pila (Pantay na Serbisyo)' : 'FIFO Queue (Fairness focus)'}</li>
                <li>• {isFil ? '7 transisyon ng status' : '7 status transitions'}</li>
                <li>• {isFil ? 'Apruba / Kailangan ng Saklang' : 'Approve / Needs Correction'}</li>
                <li>• {isFil ? 'Itinalagang kinatawan sa pickup' : 'Authorized pickup designee'}</li>
                <li>• {isFil ? 'Real-time subaybayan ng residente' : 'Resident real-time tracking'}</li>
              </ul>
            </div>
            <div className="mt-4 pt-3 border-t border-emerald-200 text-[11px] font-semibold text-emerald-800">
              {isFil ? 'Naipatupad at gumagana' : 'Implemented & Working'}
            </div>
          </div>

          {/* Cycle 4 */}
          <div className="p-5 rounded-2xl bg-emerald-50/70 border-2 border-emerald-500 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold text-emerald-800 bg-emerald-200/70 px-2 py-0.5 rounded">
                  {isFil ? 'SIKLO 4 · KUMPLETO' : 'CYCLE 4 · COMPLETE'}
                </span>
                <CheckCircle className="w-4 h-4 text-emerald-600" />
              </div>
              <h4 className="font-bold text-sm text-slate-900 mb-2">
                {isFil ? 'SMS Gateway & TAM Module' : 'SMS Gateway & TAM Eval'}
              </h4>
              <ul className="text-xs text-slate-600 space-y-1.5">
                <li>• {isFil ? 'Pluggable SMS (Mock at Semaphore)' : 'Pluggable SMS (Mock & Semaphore)'}</li>
                <li>• {isFil ? 'Alerto kapag Handa nang I-claim' : 'Ready for Pickup alert'}</li>
                <li>• {isFil ? '5-point Likert na TAM Survey' : '5-point Likert TAM Survey'}</li>
                <li>• {isFil ? 'Mean score + interpretasyon' : 'Mean score + verbal interpretation'}</li>
                <li>• {isFil ? 'Panghuling paghahanda ng capstone' : 'Final capstone polish'}</li>
              </ul>
            </div>
            <div className="mt-4 pt-3 border-t border-emerald-200 text-[11px] font-semibold text-emerald-800">
              {isFil ? 'Naipatupad at gumagana' : 'Implemented & Working'}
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
                {isFil ? 'MongoDB Database (9 na Koleksyon)' : 'MongoDB Database Architecture (9 Collections)'}
              </h3>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              {isFil 
                ? 'Pinapatakbo gamit ang MongoDB. Ang mga koleksyon ay nag-iimbak ng datos ng residente, kahilingan, dokumento, SMS at pagsusuri.'
                : 'Powered by MongoDB. Collections store resident, request, document, SMS, and evaluation data.'}
            </p>
          </div>

          <div className="text-right">
            <span className="text-xs font-semibold text-slate-500 block">
            {isFil ? 'Database:' : 'Database Name:'}
            </span>
            <code className="text-xs font-mono bg-slate-100 text-emerald-900 px-2 py-1 rounded">
            kaong_system
            </code>
          </div>
        </div>

        {/* 9 Tables Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mt-4">
          {[
            { name: 'users', desc: 'Residents, Staff, Admin credentials & Purok address', descFil: 'Kredensyal ng residente, kawani, admin at Purok', count: overview?.counts.users || 3, status: 'Active & Seeded', statusFil: 'Aktibo at may laman' },
            { name: 'documents', desc: 'Barangay Clearance, ID, Indigency, Cedula definitions', descFil: 'Kahulugan ng Clearance, ID, Indigency, Cedula', count: overview?.counts.documents || 4, status: 'Active & Seeded', statusFil: 'Aktibo at may laman' },
            { name: 'requirements', desc: 'Dynamic requirement checklists per document', descFil: 'Dinamikong checklist ng kahingian bawat dokumento', count: overview?.counts.requirements || 11, status: 'Active & Configurable', statusFil: 'Aktibo at nababago' },
            { name: 'requests', desc: 'Tracking number, purpose, FIFO queue position, status', descFil: 'Tracking number, layunin, posisyon sa FIFO pila, status', count: overview?.counts.requests || 0, status: 'Cycle 2 Implemented', statusFil: 'Naipatupad sa Siklo 2' },
            { name: 'uploads', desc: 'Uploaded requirement files, valid IDs, file metadata', descFil: 'Upload na file, valid ID at metadata nito', count: overview?.counts.uploads || 0, status: 'Cycle 2 Implemented', statusFil: 'Naipatupad sa Siklo 2' },
            { name: 'status_history', desc: 'Audit trail of all 7 workflow state transitions', descFil: 'Audit trail ng mga transisyon ng workflow', count: overview?.counts.status_history || 0, status: 'Cycle 3 Implemented', statusFil: 'Naipatupad sa Siklo 3' },
            { name: 'authorized_pickups', desc: 'Designated representative name, relationship & ID details', descFil: 'Pangalan, relasyon at detalye ng ID ng kinatawan', count: overview?.counts.authorized_pickups || 0, status: 'Cycle 3 Implemented', statusFil: 'Naipatupad sa Siklo 3' },
            { name: 'sms_logs', desc: 'Pickup notification delivery records (Mock or Semaphore)', descFil: 'Tala ng pagpapadala ng alerto (Mock o Semaphore)', count: overview?.counts.sms_logs || 0, status: 'Cycle 4 Implemented', statusFil: 'Naipatupad sa Siklo 4' },
            { name: 'evaluations', desc: 'TAM 5-point Likert questionnaire responses (PU, PEOU, BI)', descFil: 'TAM 5-point Likert na tugon (PU, PEOU, BI)', count: overview?.counts.evaluations || 0, status: 'Cycle 4 Implemented', statusFil: 'Naipatupad sa Siklo 4' },
          ].map((table) => (
            <div key={table.name} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="font-mono text-xs font-bold text-emerald-950 truncate">
                    {table.name}
                  </span>
                  <span className="text-[10px] font-semibold text-slate-500 tabular-nums shrink-0">
                    {table.count} {isFil ? 'rekord' : 'records'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 leading-snug">
                  {isFil ? table.descFil : table.desc}
                </p>
              </div>
              <div className="mt-2 text-[10px] font-semibold text-emerald-800 flex items-center gap-1">
                <CheckCircle className="w-3 h-3 text-emerald-600 shrink-0" />
                <span>{isFil ? table.statusFil : table.status}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Why MongoDB? */}
        <div className="mt-6 p-4 rounded-2xl bg-amber-50/70 border border-amber-200/80">
          <h4 className="text-xs font-bold uppercase tracking-wider text-amber-900 mb-1">
            {isFil ? 'Bakit ito ang pinakasimpleng stack para sa laptop ng estudyante?' : 'Why is this the simplest stack for a student laptop?'}
          </h4>
          <p className="text-xs text-amber-950 leading-relaxed">
            {isFil 
              ? 'Ang paggamit ng Node.js Express kasama ang MongoDB ay nagbibigay ng isang flexible at scalable NoSQL database solution para sa pag-iimbak at pamamahala ng data nang hindi nangangailangan ng hiwalay na relational database tulad ng PostgreSQL o MySQL. Sa pamamagitan ng MongoDB, madaling mapamahalaan ang mga dokumento at koleksyon ng data. Isang utos lang (npm run dev) ay bubuksan na ang backend API at responsive frontend, kasama ang koneksyon sa MongoDB database.'
              : 'Using Node.js Express with MongoDB provides a flexible and easy-to-manage NoSQL database solution for storing and managing data. It eliminates the need for traditional relational databases such as PostgreSQL or MySQL. With MongoDB, data can be easily stored, retrieved, and organized. A single command (npm run dev) is all that is needed to run the system, including the database connection, backend API, and responsive frontend.'}
          </p>
        </div>
      </div>
    </div>
  );
};
