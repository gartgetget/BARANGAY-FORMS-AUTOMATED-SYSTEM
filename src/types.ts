export type UserRole = 'resident' | 'staff' | 'admin';

export interface User {
  id: number;
  username: string;
  email?: string;
  full_name: string;
  role: UserRole;
  contact_number: string;
  address_purok: string;
  birthdate?: string;
  civil_status?: string;
  is_verified?: number;
  created_at?: string;
}

export interface Requirement {
  id: number;
  document_id: number;
  title: string;
  tagalog_title: string;
  description?: string;
  is_mandatory: number;
  created_at?: string;
}

export interface DocumentItem {
  id: number;
  code: string;
  name: string;
  tagalog_name: string;
  description: string;
  processing_fee: number;
  processing_days: number;
  is_active: number;
  icon_name: string;
  requirements: Requirement[];
}

export interface UploadItem {
  id?: number;
  request_id?: number;
  requirement_id?: number;
  upload_type?: 'requirement' | 'valid_id' | 'payment_proof' | 'other';
  file_name: string;
  file_url: string;
  file_type?: string;
  file_size?: number;
  uploaded_at?: string;
}

export interface AuthorizedPickup {
  id?: number;
  request_id?: number;
  authorized_name: string;
  relationship: string;
  valid_id_type: string;
  valid_id_number: string;
  contact_number: string;
  created_at?: string;
}

export interface StatusHistoryItem {
  id: number;
  request_id: number;
  changed_by_user_id?: number;
  previous_status?: string;
  new_status: string;
  remarks?: string;
  created_at: string;
}

export interface RequestItem {
  id: number;
  tracking_number: string;
  user_id: number;
  document_id: number;
  purpose: string;
  requester_name?: string;
  requester_address?: string;
  requester_birthdate?: string;
  requester_civil_status?: string;
  notification_contact?: string;
  specific_details?: string;
  status: 'Submitted' | 'Under Review' | 'Needs Correction' | 'Approved' | 'Ready for Pickup' | 'Released' | 'Rejected';
  staff_remarks?: string;
  payment_verified?: boolean;
  id_verified?: boolean;
  id_verification_remarks?: string;
  document_generated?: boolean;
  queue_number: number;
  created_at: string;
  updated_at: string;
  released_at?: string | null;
  document_name?: string;
  document_tagalog_name?: string;
  processing_fee?: number;
  processing_days?: number;
  uploads?: UploadItem[];
  authorized_pickup?: AuthorizedPickup | null;
  history?: StatusHistoryItem[];
}

export interface AdminRequestItem extends RequestItem {
  document_name?: string;
  document_tagalog_name?: string;
  purpose: string;
  specific_details?: string;
  resident_name?: string;
  resident_username?: string;
  resident_email?: string;
  resident_contact?: string;
  resident_purok?: string;
  upload_count?: number;
  has_pickup?: number;
}

export interface SystemOverview {
  project: {
    title: string;
    barangay: string;
    municipality: string;
    province: string;
    country: string;
    methodology: string;
    theoretical_framework: string;
    current_cycle: string;
    next_cycle: string;
  };
  database: {
    engine: string;
    storage_mode: string;
    tables: string[];
  };
  counts: {
    users: number;
    documents: number;
    requirements: number;
    requests: number;
    uploads: number;
    status_history: number;
    authorized_pickups: number;
    sms_logs: number;
    evaluations: number;
  };
  office_hours: {
    schedule: string;
    fairness_policy: string;
  };
}

export type Language = 'en' | 'fil';

export interface TamEvaluationSubmission {
  perceived_usefulness: [number, number];
  perceived_ease_of_use: [number, number];
  behavioral_intention: [number, number];
}

export interface TamEvaluationSummary {
  total_responses: number;
  overall_mean: number | null;
  overall_interpretation: string | null;
  constructs: {
    perceived_usefulness: { mean: number | null; interpretation: string | null };
    perceived_ease_of_use: { mean: number | null; interpretation: string | null };
    behavioral_intention: { mean: number | null; interpretation: string | null };
  };
}
