import React, { useState, useRef } from 'react';
import { DocumentItem, User, Language, UploadItem } from '../types.ts';
import { submitRequest } from '../api.ts';
import { 
  X, 
  FileText, 
  CheckCircle2, 
  Upload, 
  ShieldCheck, 
  UserCheck, 
  AlertCircle, 
  Clock, 
  Trash2, 
  FileImage,
  ArrowRight,
  Printer,
  Copy,
  Check
} from 'lucide-react';

interface RequestInputModalProps {
  document: DocumentItem | null;
  user: User;
  language: Language;
  onClose: () => void;
  onSuccess: (newRequest: any) => void;
}

export const RequestInputModal: React.FC<RequestInputModalProps> = ({
  document,
  user,
  language,
  onClose,
  onSuccess,
}) => {
  const isFil = language === 'fil';
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Form step
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 'receipt'>(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdReceipt, setCreatedReceipt] = useState<any | null>(null);
  const [copiedTracking, setCopiedTracking] = useState(false);

  // User input states
  const [fullName, setFullName] = useState(user.full_name || '');
  const [contactNumber, setContactNumber] = useState(user.contact_number || '');
  const [addressPurok, setAddressPurok] = useState(user.address_purok || 'Purok 1, Barangay Kaong');
  const [civilStatus, setCivilStatus] = useState(user.civil_status || 'Single');
  const [birthdate, setBirthdate] = useState(user.birthdate || '');

  // Purpose input
  const [purposeCategory, setPurposeCategory] = useState('Employment / Paghahanap ng Trabaho');
  const [customPurpose, setCustomPurpose] = useState('');
  const [specificDetails, setSpecificDetails] = useState('');

  // Uploaded files
  const [uploadedFiles, setUploadedFiles] = useState<Array<{
    requirement_id?: number;
    requirement_title?: string;
    upload_type: 'requirement' | 'other';
    file_name: string;
    file_url: string;
    file_type: string;
    file_size: number;
  }>>([]);
  const [validIdUpload, setValidIdUpload] = useState<{
    file_name: string;
    file_url: string;
    file_type: string;
    file_size: number;
  } | null>(null);
  const [paymentProof, setPaymentProof] = useState<{
    requirement_id?: number;
    requirement_title?: string;
    file_name: string;
    file_url: string;
    file_type: string;
    file_size: number;
  } | null>(null);

  // Authorized pickup states
  const [hasAuthorizedPickup, setHasAuthorizedPickup] = useState(false);
  const [pickupName, setPickupName] = useState('');
  const [pickupRelationship, setPickupRelationship] = useState('Asawa / Spouse');
  const [pickupIdType, setPickupIdType] = useState('National ID (PhilSys)');
  const [pickupIdNumber, setPickupIdNumber] = useState('');
  const [pickupContact, setPickupContact] = useState('');

  // Data privacy consent
  const [privacyAgreed, setPrivacyAgreed] = useState(true);

  if (!document) return null;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, reqId?: number, reqTitle?: string) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (!['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(file.type)) {
        setError(isFil ? 'Uri ng file na pinapayagan lamang: JPG, PNG, WebP, o PDF.' : 'Only JPG, PNG, WebP, and PDF files are allowed.');
        continue;
      }
      if (file.size > 5 * 1024 * 1024) {
        setError(isFil ? 'Masyadong malaki ang file (maximum 5MB bawat file).' : 'File size too large (max 5MB per file).');
        continue;
      }

      const reader = new FileReader();
      reader.onload = (event) => {
        const fileUrl = event.target?.result;
        if (typeof fileUrl !== 'string') {
          setError(isFil ? 'Hindi mabasa ang napiling file.' : 'Unable to read the selected file.');
          return;
        }
        setUploadedFiles(prev => [
          ...prev,
          {
            requirement_id: reqId,
            requirement_title: reqTitle || file.name,
            upload_type: reqId ? 'requirement' : 'other',
            file_name: file.name,
            file_url: fileUrl,
            file_type: file.type,
            file_size: file.size,
          }
        ]);
      };
      reader.onerror = () => setError(isFil ? 'Hindi mabasa ang napiling file.' : 'Unable to read the selected file.');
      reader.readAsDataURL(file);
    }
  };

  const removeUploadedFile = (index: number) => {
    setUploadedFiles(prev => prev.filter((_, idx) => idx !== index));
  };

  const handleValidIdUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(file.type)) {
      setError(isFil ? 'Uri ng file na pinapayagan lamang: JPG, PNG, WebP, o PDF.' : 'Only JPG, PNG, WebP, and PDF files are allowed.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError(isFil ? 'Masyadong malaki ang file (maximum 5MB).' : 'File size too large (max 5MB).');
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      const fileUrl = event.target?.result;
      if (typeof fileUrl !== 'string') {
        setError(isFil ? 'Hindi mabasa ang file ng ID.' : 'Unable to read the ID file.');
        return;
      }
      setValidIdUpload({
        file_name: file.name,
        file_url: fileUrl,
        file_type: file.type,
        file_size: file.size,
      });
      setError(null);
    };
    reader.onerror = () => setError(isFil ? 'Hindi mabasa ang file ng ID.' : 'Unable to read the ID file.');
    reader.readAsDataURL(file);
  };

  const handlePaymentProofUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const file = files[0];
    if (!['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(file.type)) {
      setError(isFil ? 'Uri ng file na pinapayagan lamang: JPG, PNG, WebP, o PDF.' : 'Only JPG, PNG, WebP, and PDF files are allowed.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError(isFil ? 'Masyadong malaki ang proof of payment (maximum 5MB).' : 'Payment proof is too large (max 5MB).');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const fileUrl = event.target?.result;
      if (typeof fileUrl !== 'string') {
        setError(isFil ? 'Hindi mabasa ang proof of payment.' : 'Unable to read the payment proof.');
        return;
      }
      setPaymentProof({
        requirement_title: 'Payment Proof',
        file_name: file.name,
        file_url: fileUrl,
        file_type: file.type,
        file_size: file.size,
      });
    };
    reader.onerror = () => setError(isFil ? 'Hindi mabasa ang proof of payment.' : 'Unable to read the payment proof.');
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const isOtherPurpose = purposeCategory === 'Iba pa / Other Purpose';
    const finalPurpose = isOtherPurpose ? customPurpose.trim() : purposeCategory;

    if (!finalPurpose) {
      setError(isFil ? 'Mangyaring ilagay ang layunin ng iyong kahilingan.' : 'Please provide the purpose of your request.');
      return;
    }

    if (!validIdUpload) {
      setError(isFil ? 'Mag-upload ng malinaw na kopya ng iyong balidong ID.' : 'Upload a clear copy of your valid ID.');
      setStep(3);
      return;
    }

    const missingRequirement = document.requirements.find((requirement) =>
      requirement.is_mandatory && !uploadedFiles.some((file) => file.requirement_id === requirement.id)
    );
    if (missingRequirement) {
      setError(isFil
        ? `Kailangan ang dokumentong ito: ${missingRequirement.tagalog_title || missingRequirement.title}.`
        : `This required document is missing: ${missingRequirement.title}.`);
      setStep(3);
      return;
    }

    const totalUploadBytes =
      uploadedFiles.reduce((total, file) => total + file.file_size, 0) +
      validIdUpload.file_size +
      (paymentProof?.file_size || 0);
    if (totalUploadBytes > 7 * 1024 * 1024) {
      setError(isFil
        ? 'Ang kabuuang laki ng mga upload ay dapat hindi hihigit sa 7 MB.'
        : 'Combined upload size must not exceed 7 MB.');
      setStep(3);
      return;
    }

    if (!privacyAgreed) {
      setError(isFil ? 'Kailangan sumang-ayon sa Data Privacy Act.' : 'Please agree to the Data Privacy Act compliance.');
      return;
    }

    setLoading(true);

    try {
      const payload = {
        document_id: document.id,
        purpose: finalPurpose,
        contact_number: contactNumber.trim(),
        requester: {
          full_name: fullName.trim(),
          address_purok: addressPurok.trim(),
          birthdate: birthdate || undefined,
          civil_status: civilStatus,
        },
        specific_details: specificDetails.trim() || undefined,
        authorized_pickup: hasAuthorizedPickup && pickupName.trim() ? {
          authorized_name: pickupName.trim(),
          relationship: pickupRelationship,
          valid_id_type: pickupIdType,
          valid_id_number: pickupIdNumber.trim() || 'To be presented at pickup',
          contact_number: pickupContact.trim() || contactNumber,
        } : undefined,
        uploads: [
          ...uploadedFiles.map(f => ({
            requirement_id: f.requirement_id,
            upload_type: f.upload_type,
            file_name: f.file_name,
            file_url: f.file_url,
            file_type: f.file_type,
            file_size: f.file_size,
          })),
          ...(paymentProof ? [{
            upload_type: 'payment_proof' as const,
            file_name: paymentProof.file_name,
            file_url: paymentProof.file_url,
            file_type: paymentProof.file_type,
            file_size: paymentProof.file_size,
          }] : []),
          {
            upload_type: 'valid_id' as const,
            file_name: validIdUpload.file_name,
            file_url: validIdUpload.file_url,
            file_type: validIdUpload.file_type,
            file_size: validIdUpload.file_size,
          }
        ]
      };

      const res = await submitRequest(payload);
      setCreatedReceipt(res.request);
      setStep('receipt');
      onSuccess(res.request);
    } catch (err: any) {
      setError(err.message || 'Failed to submit document request.');
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text: string) => {
    if (!navigator.clipboard?.writeText) {
      setError(isFil ? 'Hindi sinusuportahan ang pagkopya sa browser na ito.' : 'Clipboard access is unavailable in this browser.');
      return;
    }
    navigator.clipboard.writeText(text)
      .then(() => {
        setCopiedTracking(true);
        setTimeout(() => setCopiedTracking(false), 2000);
      })
      .catch(() => setError(isFil ? 'Hindi makopya ang tracking code.' : 'Unable to copy the tracking code.'));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-2xl w-full p-5 sm:p-8 shadow-2xl border border-slate-200 relative my-6 sm:my-8 max-h-[93vh] sm:max-h-[92vh] overflow-y-auto flex flex-col justify-between">
        {/* Close Button */}
        {step !== 'receipt' && (
          <button
            onClick={onClose}
            className="absolute top-5 right-5 p-2 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        )}

        {/* Modal Header */}
        <div className="border-b border-slate-100 pb-4 mb-5">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded uppercase tracking-wider">
              {isFil ? 'Opisyal na Form ng Kahilingan' : 'Official Document Request Form'}
            </span>
            <span className="text-xs font-semibold text-slate-500">
              · Barangay Kaong, Silang
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 leading-tight">
            {document.name}
          </h2>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 mt-1">
            <span className="font-semibold text-emerald-800">{document.tagalog_name}</span>
            <span>·</span>
            <span>{isFil ? 'Halaga:' : 'Fee:'} <strong className="text-slate-900">{document.processing_fee === 0 ? (isFil ? 'LIBRE' : 'FREE') : `₱${document.processing_fee.toFixed(2)}`}</strong></span>
            <span>·</span>
            <span>{isFil ? 'Pagproseso:' : 'Turnaround:'} <strong className="text-slate-900">{document.processing_days} {isFil ? 'araw' : document.processing_days === 1 ? 'day' : 'days'}</strong></span>
          </div>
        </div>

        {/* Step Indicator (If not in receipt state) */}
        {step !== 'receipt' && (
          <div className="flex items-center justify-between mb-6 px-1">
            {[
              { num: 1, label: isFil ? 'Personal' : 'Personal Info' },
              { num: 2, label: isFil ? 'Layunin' : 'Purpose' },
              { num: 3, label: isFil ? 'Upload' : 'Uploads' },
              { num: 4, label: isFil ? 'Pickup' : 'Pickup' },
            ].map((s) => (
              <div 
                key={s.num} 
                onClick={() => setStep(s.num as any)}
                className={`flex-1 text-center cursor-pointer transition-all ${
                  step === s.num 
                    ? 'border-b-2 border-emerald-700 pb-2 text-emerald-950 font-bold' 
                    : step > s.num 
                      ? 'border-b-2 border-emerald-400 pb-2 text-emerald-700 font-medium' 
                      : 'border-b-2 border-slate-200 pb-2 text-slate-400'
                }`}
              >
                <div className="text-xs">{s.num}. {s.label}</div>
              </div>
            ))}
          </div>
        )}

        {/* Error Alert */}
        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2.5 text-xs text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
            <span>{error}</span>
          </div>
        )}

        {/* FORM CONTENT */}
        <form onSubmit={handleSubmit} className="flex-1 space-y-5">
          {/* STEP 1: PERSONAL INFORMATION */}
          {step === 1 && (
            <div className="space-y-4">
              <div className="bg-emerald-50/70 border border-emerald-100 rounded-2xl p-4 text-xs text-emerald-950 leading-relaxed">
                <ShieldCheck className="w-4 h-4 text-emerald-700 inline mr-1.5" />
                <span>
                  {isFil 
                    ? 'Kumpirmahin ang iyong personal na impormasyon. Ito ang ilalagay sa opisyal na dokumento ng barangay.' 
                    : 'Confirm your personal information as it will appear on your official barangay certification.'}
                </span>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {isFil ? 'Buong Pangalan ng Humihiling' : 'Full Legal Name of Requester'}
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:border-emerald-600 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {isFil ? 'Numero ng Telepono (SMS Updates)' : 'Mobile Number (For SMS Updates)'}
                  </label>
                  <input
                    type="tel"
                    required
                    value={contactNumber}
                    onChange={(e) => setContactNumber(e.target.value)}
                    placeholder="0917XXXXXXX"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:border-emerald-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {isFil ? 'Tirahan (Purok sa Kaong)' : 'Residence Address (Purok in Kaong)'}
                  </label>
                  <select
                    value={addressPurok}
                    onChange={(e) => setAddressPurok(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:border-emerald-600 focus:outline-none"
                  >
                    <option value="Purok 1, Barangay Kaong">Purok 1, Barangay Kaong</option>
                    <option value="Purok 2, Barangay Kaong">Purok 2, Barangay Kaong</option>
                    <option value="Purok 3, Barangay Kaong">Purok 3, Barangay Kaong</option>
                    <option value="Purok 4, Barangay Kaong">Purok 4, Barangay Kaong</option>
                    <option value="Purok 5, Barangay Kaong">Purok 5, Barangay Kaong</option>
                    <option value="Purok 6, Barangay Kaong">Purok 6, Barangay Kaong</option>
                    <option value="Purok 7, Barangay Kaong">Purok 7, Barangay Kaong</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {isFil ? 'Katayuang Sibil' : 'Civil Status'}
                  </label>
                  <select
                    value={civilStatus}
                    onChange={(e) => setCivilStatus(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:border-emerald-600 focus:outline-none"
                  >
                    <option value="Single">{isFil ? 'Walang Asawa (Single)' : 'Single'}</option>
                    <option value="Married">{isFil ? 'May Asawa (Married)' : 'Married'}</option>
                    <option value="Widowed">{isFil ? 'Biyudo / Biyuda' : 'Widowed'}</option>
                    <option value="Separated">{isFil ? 'Hiwalay' : 'Separated'}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {isFil ? 'Petsa ng Kapanganakan (Birthdate)' : 'Birthdate'}
                  </label>
                  <input
                    type="date"
                    value={birthdate}
                    onChange={(e) => setBirthdate(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:border-emerald-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="pt-4 flex justify-end">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="px-6 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs sm:text-sm rounded-xl transition-all flex items-center gap-1.5"
                >
                  <span>{isFil ? 'Kasunod: Layunin' : 'Next: Purpose'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: PURPOSE OF DOCUMENT */}
          {step === 2 && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {isFil ? 'Para saan gagamitin ang dokumento? (Purpose)' : 'Purpose of Request'}
                </label>
                <select
                  value={purposeCategory}
                  onChange={(e) => setPurposeCategory(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:border-emerald-600 focus:outline-none"
                >
                  <option value="Local Job Employment (Panghanapbuhay / Trabaho)">Local Job Employment (Paghahanap ng Trabaho)</option>
                  <option value="Overseas Employment (Abroad / OFW Requirement)">Overseas Employment (OFW / Abroad)</option>
                  <option value="Barangay ID Application / Renewal">Barangay ID Application / Renewal</option>
                  <option value="Educational Scholarship / Enrollment (Paaralan)">Educational Scholarship / School Enrollment</option>
                  <option value="Hospital / Medical Assistance / DSWD Aid">Hospital / Medical Assistance / DSWD Financial Aid</option>
                  <option value="Postal ID / Government ID Application">Postal ID / PhilSys / Government ID Requirement</option>
                  <option value="Bank Account Opening / Loan Transaction">Bank Account Opening / Loan Application</option>
                  <option value="Business Permit Application / Pagbubukas ng Negosyo">Business Permit / Commercial Requirement</option>
                  <option value="Legal Affidavit / Court / Notarization">Legal Affidavit / Court / Notary Requirement</option>
                  <option value="Iba pa / Other Purpose">Iba pa / Other Purpose (Specify below)</option>
                </select>
              </div>

              {purposeCategory === 'Iba pa / Other Purpose' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {isFil ? 'Pakitukoy ang partikular na layunin' : 'Specify Custom Purpose'}
                  </label>
                  <input
                    type="text"
                    required
                    value={customPurpose}
                    onChange={(e) => setCustomPurpose(e.target.value)}
                    placeholder="hal. Para sa kasal, mana, o paglilipat ng lupa"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:border-emerald-600 focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {isFil ? 'Partikular na Detalye o Pangalan ng Ahensya (Opsyonal)' : 'Specific Agency, Employer, or Hospital Details (Optional)'}
                </label>
                <textarea
                  rows={3}
                  value={specificDetails}
                  onChange={(e) => setSpecificDetails(e.target.value)}
                  placeholder={isFil ? 'hal. Ibibigay sa SM Dasmariñas HR o General Emilio Aguinaldo Memorial Hospital' : 'e.g., Company name, university scholarship office, hospital billing'}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:border-emerald-600 focus:outline-none resize-none"
                />
              </div>

              <div className="pt-4 flex justify-between">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs sm:text-sm rounded-xl transition-all"
                >
                  {isFil ? 'Bumalik' : 'Back'}
                </button>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="px-6 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs sm:text-sm rounded-xl transition-all flex items-center gap-1.5"
                >
                  <span>{isFil ? 'Kasunod: Uploads at ID' : 'Next: Upload Requirements'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: REQUIREMENTS CHECKLIST & FILE/ID UPLOAD */}
          {step === 3 && (
            <div className="space-y-4">
              <div className="bg-amber-50 border border-amber-200/80 rounded-2xl p-4 text-xs text-amber-950">
                <span className="font-bold block mb-1">
                  {isFil ? 'Pagsusuri ng ID at mga Dokumento (Staff ID Verification):' : 'Staff Document Verification Notice:'}
                </span>
                <span>
                  {isFil 
                    ? 'Mag-upload ng malinaw na litrato ng iyong Balidong ID at iba pang kahingian. Hanggang 5 MB bawat file at 7 MB ang kabuuan; susuriin ito nang manu-mano ng kawani.'
                    : 'Attach a clear photo of your valid ID and required documents. Files may be up to 5 MB each and 7 MB combined; staff will inspect them manually.'}
                </span>
              </div>

              <div className="p-4 border-2 border-dashed border-emerald-300 bg-emerald-50/50 rounded-2xl">
                <div className="flex items-start gap-3">
                  <ShieldCheck className="w-6 h-6 text-emerald-700 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-slate-900">
                      {isFil ? 'Balidong ID ng Humihiling (Kailangan)' : "Requester’s Valid ID (Required)"}
                    </p>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      {isFil ? 'Mag-upload ng malinaw na litrato o scan. Beripikahin ito nang manu-mano ng kawani.' : 'Upload a clear photo or scan. Barangay staff will manually verify it.'}
                    </p>
                    {validIdUpload ? (
                      <div className="mt-2 flex items-center justify-between gap-2 rounded-xl bg-white border border-emerald-200 px-3 py-2 text-left">
                        <div className="flex items-center gap-2 min-w-0">
                          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                          <span className="text-xs font-semibold text-slate-800 truncate">{validIdUpload.file_name}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setValidIdUpload(null)}
                          className="text-slate-400 hover:text-red-600 p-1 rounded"
                          aria-label={isFil ? 'Tanggalin ang valid ID' : 'Remove valid ID'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <label className="mt-2 inline-flex items-center gap-2 px-3 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{isFil ? 'Piliin ang Valid ID' : 'Choose Valid ID'}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,application/pdf"
                          className="hidden"
                          onChange={handleValidIdUpload}
                        />
                      </label>
                    )}
                  </div>
                </div>
              </div>

              {/* Requirement Upload Slots */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  {isFil ? 'Mga Kahingian para sa ' : 'Requirements for '}{document.name}:
                </h4>

                {document.requirements.map((req) => {
                  const existingUpload = uploadedFiles.find(u => u.requirement_id === req.id);
                  return (
                    <div key={req.id} className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="font-semibold text-xs text-slate-900 flex items-center gap-1.5">
                          <span>{isFil ? req.tagalog_title : req.title}</span>
                          {req.is_mandatory ? (
                            <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-1.5 py-0.2 rounded">
                              {isFil ? 'Kailangan' : 'Mandatory'}
                            </span>
                          ) : (
                            <span className="text-[10px] text-slate-500 bg-slate-200 px-1.5 py-0.2 rounded">
                              {isFil ? 'Opsyonal' : 'Optional'}
                            </span>
                          )}
                        </div>
                        {req.description && (
                          <div className="text-[11px] text-slate-500 mt-0.5">{req.description}</div>
                        )}
                      </div>

                      <div className="shrink-0">
                        {existingUpload ? (
                          <div className="flex items-center gap-2 bg-emerald-50 text-emerald-800 border border-emerald-200 px-3 py-1.5 rounded-xl text-xs font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            <span className="max-w-[120px] truncate">{existingUpload.file_name}</span>
                          </div>
                        ) : (
                          <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 rounded-xl text-xs font-bold shadow-sm transition-colors">
                            <Upload className="w-3.5 h-3.5 text-emerald-700" />
                            <span>{isFil ? 'Piliin ang File' : 'Upload File'}</span>
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp,application/pdf"
                              className="hidden"
                              onChange={(e) => handleFileUpload(e, req.id, req.title)}
                            />
                          </label>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* General ID Upload fallback / additional attachment */}
              <div className="p-4 border-2 border-dashed border-slate-300 hover:border-emerald-600 rounded-2xl text-center bg-white transition-colors">
                <FileImage className="w-8 h-8 mx-auto text-slate-400 mb-1.5" />
                <p className="text-xs font-bold text-slate-800">
                  {isFil ? 'Mag-upload ng Karagdagang Balidong ID o Litrato' : 'Upload Additional ID or Document Photo'}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  JPG, PNG, WebP, o PDF hanggang 5MB bawat file
                </p>
                <label className="mt-2.5 inline-flex items-center gap-2 px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold cursor-pointer shadow-sm">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{isFil ? 'Pumili sa Gallery / Mag-upload' : 'Choose File / Photo'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    multiple
                    className="hidden"
                    onChange={(e) => handleFileUpload(e, undefined, 'Uploaded Attachment')}
                  />
                </label>
              </div>

              {/* Payment Proof Upload */}
              <div className="p-4 border-2 border-dashed border-emerald-300 bg-emerald-50/50 rounded-2xl text-center">
                <FileImage className="w-8 h-8 mx-auto text-emerald-700 mb-1.5" />
                <p className="text-xs font-bold text-slate-800">
                  {isFil ? 'Mag-upload ng Proof of Payment / Screenshot ng Bayad' : 'Upload Proof of Payment / Payment Screenshot'}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {isFil ? 'Litrato ng resibo o screenshot ng payment confirmation' : 'Receipt photo or payment confirmation screenshot'}
                </p>

                {paymentProof ? (
                  <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-white border border-emerald-200 px-3 py-2 text-left">
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="w-4 h-4 text-emerald-700 shrink-0" />
                      <span className="text-xs font-semibold text-slate-800 truncate">{paymentProof.file_name}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPaymentProof(null)}
                      className="text-slate-400 hover:text-red-600 p-1 rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <label className="mt-3 inline-flex items-center gap-2 px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold cursor-pointer shadow-sm">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{isFil ? 'Piliin ang Screenshot / Payment Photo' : 'Choose Payment Photo'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      className="hidden"
                      onChange={handlePaymentProofUpload}
                    />
                  </label>
                )}
              </div>

              {/* Uploaded Files List */}
              {uploadedFiles.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold uppercase text-slate-500">
                    {isFil ? 'Mga Naka-attach na File:' : 'Attached Files:'} ({uploadedFiles.length})
                  </div>
                  {uploadedFiles.map((file, idx) => (
                    <div key={idx} className="flex items-center justify-between p-2.5 bg-slate-100 rounded-xl text-xs">
                      <div className="flex items-center gap-2 max-w-[80%]">
                        <FileText className="w-4 h-4 text-emerald-700 shrink-0" />
                        <span className="font-semibold text-slate-800 truncate">{file.file_name}</span>
                        <span className="text-[10px] text-slate-500">
                          ({(file.file_size / 1024).toFixed(0)} KB)
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeUploadedFile(idx)}
                        className="text-slate-400 hover:text-red-600 p-1 rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="pt-4 flex justify-between">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs sm:text-sm rounded-xl transition-all"
                >
                  {isFil ? 'Bumalik' : 'Back'}
                </button>
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  className="px-6 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs sm:text-sm rounded-xl transition-all flex items-center gap-1.5"
                >
                  <span>{isFil ? 'Kasunod: Authorized Pickup' : 'Next: Authorized Pickup'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 4: AUTHORIZED PICKUP & CONFIRMATION */}
          {step === 4 && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <div className="flex items-center gap-2 mb-2">
                  <UserCheck className="w-4 h-4 text-emerald-700" />
                  <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                    {isFil ? 'Kukuha ng Dokumento (Pickup Representative)' : 'Authorized Pickup Option'}
                  </h4>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed mb-3">
                  {isFil 
                    ? 'Kung ikaw ay may trabaho o hindi makapupunta nang personal, maaari kang magtalaga ng kapamilya o kaibigan na kukuha ng iyong dokumento kapag ito ay Ready for Pickup na.' 
                    : 'If you are working or unable to claim in person, you may designate a relative or friend to claim the released document on your behalf.'}
                </p>

                <div className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    id="authPickupToggle"
                    checked={hasAuthorizedPickup}
                    onChange={(e) => setHasAuthorizedPickup(e.target.checked)}
                    className="w-4 h-4 rounded text-emerald-700 focus:ring-emerald-500"
                  />
                  <label htmlFor="authPickupToggle" className="text-xs font-bold text-slate-900 cursor-pointer">
                    {isFil ? 'May ibang kukuha sa akin (Magtalaga ng Kinatawan)' : 'Someone else will pick this up (Designate Representative)'}
                  </label>
                </div>
              </div>

              {/* If Authorized Pickup enabled */}
              {hasAuthorizedPickup && (
                <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200/80 space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      {isFil ? 'Pangalan ng Awtorisadong Kinatawan' : 'Authorized Representative Full Name'}
                    </label>
                    <input
                      type="text"
                      required={hasAuthorizedPickup}
                      value={pickupName}
                      onChange={(e) => setPickupName(e.target.value)}
                      placeholder="hal. Juanito Santos"
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm focus:border-emerald-600 focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        {isFil ? 'Relasyon sa Humihiling' : 'Relationship to Requester'}
                      </label>
                      <select
                        value={pickupRelationship}
                        onChange={(e) => setPickupRelationship(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs sm:text-sm focus:border-emerald-600 focus:outline-none"
                      >
                        <option value="Asawa / Spouse">{isFil ? 'Asawa (Spouse)' : 'Spouse'}</option>
                        <option value="Magulang / Parent">{isFil ? 'Magulang (Parent)' : 'Parent'}</option>
                        <option value="Anak / Child">{isFil ? 'Anak (Child)' : 'Child'}</option>
                        <option value="Kapatid / Sibling">{isFil ? 'Kapatid (Sibling)' : 'Sibling'}</option>
                        <option value="Kamag-anak / Relative">{isFil ? 'Kamag-anak (Relative)' : 'Relative'}</option>
                        <option value="Kaibigan / Representative">{isFil ? 'Kaibigan / Trusted Representative' : 'Friend / Other'}</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        {isFil ? 'Balidong ID na Dadalhin' : "Representative's Valid ID Type"}
                      </label>
                      <select
                        value={pickupIdType}
                        onChange={(e) => setPickupIdType(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs sm:text-sm focus:border-emerald-600 focus:outline-none"
                      >
                        <option value="National ID (PhilSys)">National ID (PhilSys)</option>
                        <option value="UMID / SSS">UMID / SSS</option>
                        <option value="Driver's License">Driver's License</option>
                        <option value="Postal ID">Postal ID</option>
                        <option value="Voter's ID / Certification">Voter's ID / Certificate</option>
                        <option value="Student ID / Company ID">Student / Company ID</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        {isFil ? 'ID Number ng Kinatawan (Opsyonal)' : 'Representative ID Number (Optional)'}
                      </label>
                      <input
                        type="text"
                        value={pickupIdNumber}
                        onChange={(e) => setPickupIdNumber(e.target.value)}
                        placeholder="hal. 1234-5678-9012"
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs sm:text-sm focus:border-emerald-600 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        {isFil ? 'Numero ng Telepono ng Kinatawan' : "Representative's Contact"}
                      </label>
                      <input
                        type="tel"
                        value={pickupContact}
                        onChange={(e) => setPickupContact(e.target.value)}
                        placeholder="0918XXXXXXX"
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs sm:text-sm focus:border-emerald-600 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Data Privacy Agreement */}
              <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-100 flex items-start gap-2.5">
                <input
                  type="checkbox"
                  id="privacyAgreed"
                  checked={privacyAgreed}
                  onChange={(e) => setPrivacyAgreed(e.target.checked)}
                  className="w-4 h-4 rounded text-emerald-700 focus:ring-emerald-500 shrink-0 mt-0.5"
                />
                <label htmlFor="privacyAgreed" className="text-[11px] text-slate-600 leading-snug cursor-pointer">
                  {isFil 
                    ? 'Sumasang-ayon ako sa Data Privacy Act of 2012 (RA 10173). Nauunawaan ko na ang aking ibinigay na impormasyon at litrato ng ID ay gagamitin lamang para sa opisyal na pagpoproseso ng Barangay Kaong.' 
                    : 'I agree to the Data Privacy Act of 2012 (RA 10173) terms. I understand that my information and uploaded ID will be used exclusively for official verification by Barangay Kaong.'}
                </label>
              </div>

              {/* Action Buttons */}
              <div className="pt-4 flex justify-between">
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs sm:text-sm rounded-xl transition-all"
                >
                  {isFil ? 'Bumalik' : 'Back'}
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-6 py-3 bg-emerald-800 hover:bg-emerald-900 active:scale-98 text-white font-bold text-xs sm:text-sm rounded-xl shadow-md transition-all flex items-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{loading ? (isFil ? 'Ipinapadala...' : 'Submitting Request...') : (isFil ? 'Isumite ang Kahilingan' : 'Submit Document Request')}</span>
                </button>
              </div>
            </div>
          )}

          {/* RECEIPT / ACKNOWLEDGMENT STATE */}
          {step === 'receipt' && createdReceipt && (
            <div className="space-y-5 text-center py-2">
              <div className="w-16 h-16 rounded-3xl bg-emerald-100 text-emerald-800 mx-auto flex items-center justify-center shadow-inner">
                <CheckCircle2 className="w-9 h-9" />
              </div>

              <div>
                <span className="text-xs font-bold text-emerald-800 bg-emerald-100 px-3 py-1 rounded-full uppercase tracking-wider">
                  {isFil ? 'Matagumpay na Naisumite' : 'Request Successfully Queued'}
                </span>
                <h3 className="text-xl sm:text-2xl font-bold text-slate-900 mt-2">
                  {isFil ? 'Opisyal na Katibayan ng Kahilingan' : 'Official Request Acknowledgment'}
                </h3>
                <p className="text-xs text-slate-600 mt-1">
                  Barangay Kaong, Silang, Cavite · First-Come, First-Served Queue
                </p>
              </div>

              {/* Tracking Code Box */}
              <div className="p-4 sm:p-5 bg-slate-50 border border-slate-200 rounded-2xl max-w-md mx-auto text-center space-y-2">
                <div className="text-xs text-slate-500 font-medium">
                  {isFil ? 'Ang Iyong Tracking Code:' : 'Your Tracking Code:'}
                </div>
                <div className="flex items-center justify-center gap-2">
                  <span className="text-xl sm:text-2xl font-mono font-extrabold text-emerald-900 tracking-wider">
                    {createdReceipt.tracking_number}
                  </span>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(createdReceipt.tracking_number)}
                    className="p-1.5 text-slate-400 hover:text-emerald-800 rounded-lg hover:bg-slate-200 transition-colors"
                    title="Kopyahin ang code"
                  >
                    {copiedTracking ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
                <div className="text-[11px] text-emerald-800 font-semibold">
                  {isFil ? `Posisyon sa Pila: #${createdReceipt.queue_number}` : `Queue Position: #${createdReceipt.queue_number} in order`}
                </div>
              </div>

              {/* Summary Details */}
              <div className="text-left bg-slate-50/70 border border-slate-200/80 rounded-2xl p-4 text-xs space-y-2 max-w-md mx-auto">
                <div className="flex justify-between">
                  <span className="text-slate-500">{isFil ? 'Dokumento:' : 'Document:'}</span>
                  <strong className="text-slate-900">{createdReceipt.document_name}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">{isFil ? 'Humihiling:' : 'Requester:'}</span>
                  <span className="font-semibold text-slate-800">{fullName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">{isFil ? 'Katayuan:' : 'Current Status:'}</span>
                  <span className="font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200/80">
                    {createdReceipt.status}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">{isFil ? 'Inaasahang Oras:' : 'Estimated Turnaround:'}</span>
                  <span className="text-slate-800">{document.processing_days} {isFil ? 'araw ng pagproseso' : 'day(s)'}</span>
                </div>
                {createdReceipt.authorized_pickup && (
                  <div className="pt-2 border-t border-slate-200 flex justify-between">
                    <span className="text-slate-500">{isFil ? 'Kukuha (Representative):' : 'Authorized Representative:'}</span>
                    <span className="font-semibold text-slate-800">
                      {createdReceipt.authorized_pickup.authorized_name} ({createdReceipt.authorized_pickup.relationship})
                    </span>
                  </div>
                )}
              </div>

              {/* Office Reminder */}
              <div className="text-[11px] text-slate-500 max-w-md mx-auto leading-relaxed">
                {isFil 
                  ? 'I-save o kuhanan ng screenshot ang iyong tracking number. Makatatanggap ka ng SMS alert kapag Ready for Pickup na ang dokumento sa tanggapan.'
                  : 'Save or screenshot your tracking number. You will receive an SMS notification once your document is Approved and Ready for Pickup.'}
              </div>

              <div className="pt-3 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs sm:text-sm rounded-xl transition-all flex items-center gap-1.5"
                >
                  <Printer className="w-4 h-4" />
                  <span>{isFil ? 'I-print / I-save' : 'Print Receipt'}</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-6 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs sm:text-sm rounded-xl transition-all shadow-md"
                >
                  {isFil ? 'Tapos Na (Isara)' : 'Done (Close)'}
                </button>
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
};
