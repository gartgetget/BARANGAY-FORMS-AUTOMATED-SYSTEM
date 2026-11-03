import { User, DocumentItem, Requirement, AdminRequestItem, SystemOverview } from './types.ts';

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

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || 'Server error occurred. Please try again.');
  }

  return data;
}

export async function login(email: string, password: string): Promise<{ user: User; token: string }> {
  const data = await request<{ user: User; token: string }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  setStoredToken(data.token);
  return data;
}

export async function register(payload: {
  full_name: string;
  email: string;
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
    file_name: string;
    file_url: string;
    file_type?: string;
    file_size?: number;
  }>;
}): Promise<{ message: string; request: any }> {
  return await request<{ message: string; request: any }>('/api/requests', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchMyRequests(): Promise<any[]> {
  const data = await request<{ requests: any[] }>('/api/requests/my');
  return data.requests;
}

export async function trackRequest(trackingNumber: string): Promise<any> {
  const data = await request<{ request: any }>(`/api/requests/track/${encodeURIComponent(trackingNumber)}`);
  return data.request;
}

export async function fetchAllRequests(): Promise<AdminRequestItem[]> {
  const data = await request<{ requests: AdminRequestItem[] }>('/api/requests/all');
  return data.requests;
}

export async function fetchRequestDetails(requestId: number): Promise<any> {
  const data = await request<{ request: any }>(`/api/requests/${requestId}/details`);
  return data.request;
}

export async function updateRequestStatus(requestId: number, status: string, remarks?: string): Promise<any> {
  const data = await request<{ message: string; request: any }>(`/api/requests/${requestId}/status`, {
    method: 'PUT',
    body: JSON.stringify({ status, remarks }),
  });
  return data.request;
}

