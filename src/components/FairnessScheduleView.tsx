import React from 'react';
import { Language } from '../types.ts';
import { Clock, ShieldCheck, Scale, AlertTriangle, CheckCircle2, MapPin, Phone, Users } from 'lucide-react';

interface FairnessScheduleViewProps {
  language: Language;
}

export const FairnessScheduleView: React.FC<FairnessScheduleViewProps> = ({ language }) => {
  const isFil = language === 'fil';

  return (
    <div className="space-y-6">
      {/* Banner on Fairness and Anti-Palakasan Policy */}
      <div className="bg-emerald-950 text-white rounded-3xl p-6 sm:p-8 relative overflow-hidden">
        <div className="relative z-10 max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-800 text-emerald-200 text-xs font-bold mb-4">
            <Scale className="w-4 h-4" />
            <span>{isFil ? 'Pantay na Karapatan sa Bawat Residente' : 'Equal Processing For Every Resident'}</span>
          </div>
          <h2 className="text-xl sm:text-3xl font-bold tracking-tight">
            {isFil 
              ? 'Walang Palakasan: Mahigpit na First-Come, First-Served' 
              : 'Strictly First-Come, First-Served: No Backdoor Favoritism'}
          </h2>
          <p className="text-sm text-emerald-200 mt-3 leading-relaxed">
            {isFil 
              ? 'Isa sa mga pangunahing layunin ng sistemang ito ay ang alisin ang sistema ng personal na koneksyon kung saan may mga residenteng nauuna sa pila. Ang bawat online request ay awtomatikong binibigyan ng opisyal na Queue Number batay sa eksaktong oras ng pagsusumite. Ang kawani ng barangay ay may tungkuling suriin ang mga kahilingan ayon sa pagkakasunod-sunod.'
              : 'One central problem addressed by this capstone system is informal connection favoritism ("palakasan"). The digital queue timestamps every submission to the exact second and issues an immutable Queue Number. Barangay staff review requests in strict sequential order.'}
          </p>
        </div>
      </div>

      {/* 2 Column Comparison: Traditional Walk-in vs Web-based System */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Traditional Problem */}
        <div className="bg-white rounded-3xl p-6 border border-red-100 shadow-sm">
          <div className="flex items-center gap-2 text-red-700 font-bold text-sm mb-3">
            <AlertTriangle className="w-5 h-5 text-red-600" />
            <span>{isFil ? 'Dating Suliranin sa Walk-In' : 'Traditional Walk-in Inefficiencies'}</span>
          </div>
          <ul className="space-y-3 text-xs sm:text-sm text-slate-600">
            <li className="flex items-start gap-2.5">
              <span className="text-red-500 font-bold shrink-0 mt-0.5">✗</span>
              <span>
                {isFil 
                  ? 'Paulit-ulit na pagbalik dahil sa kulang na ID o patunay ng paninirahan.' 
                  : 'Repeated trips back home due to missing requirements or forgotten photocopies.'}
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="text-red-500 font-bold shrink-0 mt-0.5">✗</span>
              <span>
                {isFil 
                  ? 'Mahabang oras ng paghihintay at pagpila sa initan sa tanggapan.' 
                  : 'Lengthy in-person waiting times under heat and crowded barangay hall benches.'}
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="text-red-500 font-bold shrink-0 mt-0.5">✗</span>
              <span>
                {isFil 
                  ? 'Limitadong oras: Sarado kung Sabado-Linggo at kalahating araw lamang tuwing Biyernes.' 
                  : 'Restricted hours: Half-day on Fridays (12:00 PM cut-off) and completely closed on weekends.'}
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="text-red-500 font-bold shrink-0 mt-0.5">✗</span>
              <span>
                {isFil 
                  ? 'Kawalan ng patas na pagkakataon kapag may kakilala sa loob ang ibang humihiling.' 
                  : 'Unequal access when personal acquaintances bypass ordinary waiting queues.'}
              </span>
            </li>
          </ul>
        </div>

        {/* Digital Solution */}
        <div className="bg-white rounded-3xl p-6 border border-emerald-100 shadow-sm">
          <div className="flex items-center gap-2 text-emerald-800 font-bold text-sm mb-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            <span>{isFil ? 'Solusyon ng Web-Based System' : 'Digital System Improvements'}</span>
          </div>
          <ul className="space-y-3 text-xs sm:text-sm text-slate-600">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>
                {isFil 
                  ? 'Malinaw na checklist ng kahingian BAGO magtungo sa barangay.' 
                  : 'Complete requirement preview before leaving home; no unexpected missing documents.'}
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>
                {isFil 
                  ? 'Pagsusumite anumang oras 24/7 kahit gabi o katapusan ng linggo.' 
                  : '24/7 online submission access anytime, anywhere from any smartphone.'}
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>
                {isFil 
                  ? 'Opisyal na pagsusuri ng kawani bago ipatawag ang residente para sa pickup.' 
                  : 'Staff pre-review and verify credentials before the resident travels for pickup.'}
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>
                {isFil 
                  ? 'Pahintulot sa Authorized Representative kung may trabaho o hindi makapunta.' 
                  : 'Authorized representative option for residents unable to claim in person due to work.'}
              </span>
            </li>
          </ul>
        </div>
      </div>

      {/* Operating Schedule & Contact Details */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm">
        <div className="flex items-center gap-2 mb-4">
          <Clock className="w-5 h-5 text-emerald-700" />
          <h3 className="text-lg font-bold text-slate-900">
            {isFil ? 'Opisyal na Oras ng Tanggapan ng Barangay Kaong' : 'Barangay Kaong Official Office Hours'}
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200/80">
            <span className="text-xs font-bold text-emerald-800 uppercase block mb-1">
              {isFil ? 'Lunes hanggang Huwebes' : 'Monday to Thursday'}
            </span>
            <div className="text-lg font-bold text-slate-900 tabular-nums">
              8:00 AM – 5:00 PM
            </div>
            <p className="text-xs text-slate-600 mt-1">
              {isFil ? 'Buong araw na pagproseso at pickup' : 'Full processing & document release'}
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200/80">
            <span className="text-xs font-bold text-amber-800 uppercase block mb-1">
              {isFil ? 'Biyernes (Kalahating Araw)' : 'Friday (Half-Day)'}
            </span>
            <div className="text-lg font-bold text-slate-900 tabular-nums">
              8:00 AM – 12:00 PM
            </div>
            <p className="text-xs text-amber-900 mt-1">
              {isFil ? 'Cut-off sa tanghali para sa admin work' : 'Midday cut-off for weekly barangay filing'}
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
            <span className="text-xs font-bold text-slate-600 uppercase block mb-1">
              {isFil ? 'Sabado at Linggo' : 'Saturday & Sunday'}
            </span>
            <div className="text-lg font-bold text-slate-700">
              {isFil ? 'SARADO' : 'CLOSED'}
            </div>
            <p className="text-xs text-slate-500 mt-1">
              {isFil ? 'Maaari pa ring magsumite online' : 'Online filing remains open 24/7'}
            </p>
          </div>
        </div>

        <div className="mt-6 pt-6 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-emerald-700" />
            <span>Barangay Kaong Hall, Kaong, Silang, Cavite 4118</span>
          </div>
          <div className="flex items-center gap-2">
            <Phone className="w-4 h-4 text-emerald-700" />
            <span>Contact Desk: (046) 414-XXXX / 0918-987-6543</span>
          </div>
        </div>
      </div>
    </div>
  );
};
