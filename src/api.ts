import {
  User,
  DocumentItem,
  Requirement,
  AdminRequestItem,
  RequestItem,
  SystemOverview,
  TamEvaluationSubmission,
  TamEvaluationSummary,
} from './types.ts';

const TOKEN_KEY = 'kaong_auth_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

export function removeStoredToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}

export interface AssistantChatMessage {
  role: 'user' | 'assistant';
  text: string;
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> || {}),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(endpoint, {
    ...options,
    headers,
  });

  let data: unknown;
  try {
    data = await response.json();
  } catch {
    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      throw new Error(
        `The API returned a web page instead of JSON (HTTP ${response.status}). Deploy the app with its Node/Express server so /api routes are available.`
      );
    }
    throw new Error(`The API returned invalid JSON (HTTP ${response.status}).`);
  }

  if (!response.ok) {
    const message =
      typeof data === 'object' &&
      data !== null &&
      'error' in data &&
      typeof data.error === 'string'
        ? data.error
        : 'Server error occurred. Please try again.';
    throw new Error(message);
  }

  return data as T;
}

export async function sendAssistantMessage(messages: AssistantChatMessage[]): Promise<string> {
  const data = await request<{ reply: string }>('/api/assistant', {
    method: 'POST',
    body: JSON.stringify({ messages }),
  });
  return data.reply;
}

export async function streamAssistantSpeech(
  text: string,
  language: 'fil-PH' | 'en-US',
  signal: AbortSignal,
  onAudioChunk: (chunk: Uint8Array) => void,
): Promise<void> {
  const token = getStoredToken();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch('/api/assistant/speech', {
    method: 'POST',
    headers,
    body: JSON.stringify({ text, language }),
    signal,
  });

  if (!response.ok) {
    let message = 'Could not generate assistant audio. Please try again.';
    try {
      const data: unknown = await response.json();
      if (typeof data === 'object' && data !== null && 'error' in data && typeof data.error === 'string') {
        message = data.error;
      }
    } catch {
      message = `Audio service returned an error (HTTP ${response.status}).`;
    }
    throw new Error(message);
  }

  if (!response.body) {
    throw new Error('This browser cannot stream assistant audio.');
  }

  const reader = response.body.getReader();
  let receivedAudio = false;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value.length > 0) {
        receivedAudio = true;
        onAudioChunk(value);
      }
    }
  } finally {
    reader.releaseLock();
  }

  if (!receivedAudio) {
    throw new Error('The speech service returned no audio. Please try again.');
  }
}

export async function login(
  identifier: string,
  password: string,
  expectedRole?: 'resident' | 'staff-admin',
): Promise<{ user: User; token: string }> {
  const normalized = identifier.trim();
  const payload = normalized.includes('@')
    ? { email: normalized, password, expected_role: expectedRole }
    : { username: normalized, password, expected_role: expectedRole };

  const data = await request<{ user: User; token: string }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  setStoredToken(data.token);
  return data;
}

export async function register(payload: {
  full_name: string;
  username: string;
  email?: string;
  password: string;
  contact_number: string;
  address_purok: string;
  birthdate?: string;
  civil_status?: string;
}): Promise<{ user: User; token: string }> {
  const data = await request<{ user: User; token: string }>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  setStoredToken(data.token);
  return data;
}

export async function fetchCurrentUser(): Promise<User | null> {
  const token = getStoredToken();
  if (!token) return null;

  try {
    const data = await request<{ user: User }>('/api/auth/me');
    return data.user;
  } catch (err) {
    removeStoredToken();
    return null;
  }
}

export async function fetchDocuments(): Promise<DocumentItem[]> {
  const data = await request<{ documents: DocumentItem[] }>('/api/documents');
  return data.documents;
}

export async function addRequirement(documentId: number, payload: {
  title: string;
  tagalog_title: string;
  description?: string;
  is_mandatory: boolean;
}): Promise<Requirement> {
  const data = await request<{ requirement: Requirement }>(`/api/documents/${documentId}/requirements`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data.requirement;
}

export async function deleteRequirement(requirementId: number): Promise<void> {
  await request(`/api/requirements/${requirementId}`, {
    method: 'DELETE',
  });
}

export async function fetchSystemOverview(): Promise<SystemOverview> {
  return await request<SystemOverview>('/api/system/overview');
}

export async function submitRequest(payload: {
  document_id: number;
  purpose: string;
  contact_number: string;
  requester: {
    full_name: string;
    address_purok: string;
    birthdate?: string;
    civil_status?: string;
  };
  specific_details?: string;
  authorized_pickup?: {
    authorized_name: string;
    relationship: string;
    valid_id_type: string;
    valid_id_number: string;
    contact_number: string;
  };
  uploads?: Array<{
    requirement_id?: number;
    upload_type?: 'requirement' | 'valid_id' | 'payment_proof' | 'other';
    file_name: string;
    file_url: string;
    file_type?: string;
    file_size?: number;
  }>;
}): Promise<{ message: string; request: RequestItem }> {
  return await request<{ message: string; request: RequestItem }>('/api/requests', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchMyRequests(): Promise<RequestItem[]> {
  const data = await request<{ requests: RequestItem[] }>('/api/requests/my');
  return data.requests;
}

export async function trackRequest(trackingNumber: string): Promise<RequestItem> {
  const data = await request<{ request: RequestItem }>(`/api/requests/track/${encodeURIComponent(trackingNumber)}`);
  return data.request;
}

export async function fetchAllRequests(): Promise<AdminRequestItem[]> {
  const data = await request<{ requests: AdminRequestItem[] }>('/api/requests/all');
  return data.requests;
}

export async function deleteRequest(requestId: number): Promise<void> {
  await request(`/api/requests/${requestId}`, { method: 'DELETE' });
}

export async function deleteRequests(requestIds: number[]): Promise<void> {
  await request('/api/requests/bulk-delete', {
    method: 'DELETE',
    body: JSON.stringify({ ids: requestIds }),
  });
}

export async function fetchRequestDetails(requestId: number): Promise<any> {
  const data = await request<{ request: any }>(`/api/requests/${requestId}/details`);
  return data.request;
}

export async function updateRequestStatus(
  requestId: number,
  status: string,
  remarks?: string,
  paymentVerified?: boolean,
  idVerified?: boolean,
  idVerificationRemarks?: string,
  releasedAt?: string
): Promise<{ request: RequestItem; message: string; sms_notification?: { status: 'sent' | 'mocked' | 'failed' | 'skipped'; error?: string } }> {
  const data = await request<{ message: string; request: RequestItem; sms_notification?: { status: 'sent' | 'mocked' | 'failed' | 'skipped'; error?: string } }>(`/api/requests/${requestId}/status`, {
    method: 'PUT',
    body: JSON.stringify({
      status,
      remarks,
      payment_verified: paymentVerified,
      id_verified: idVerified,
      id_verification_remarks: idVerificationRemarks,
      released_at: releasedAt,
    }),
  });
  return data;
}

export async function submitTamEvaluation(
  answers: TamEvaluationSubmission
): Promise<{ message: string }> {
  return request<{ message: string }>('/api/evaluations', {
    method: 'POST',
    body: JSON.stringify(answers),
  });
}

export async function fetchTamEvaluationSummary(): Promise<TamEvaluationSummary> {
  return request<TamEvaluationSummary>('/api/evaluations/summary');
}

export async function fetchMyTamEvaluation(): Promise<{ submitted: boolean; submitted_at: string | null }> {
  return request<{ submitted: boolean; submitted_at: string | null }>('/api/evaluations/mine');
}
