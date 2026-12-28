import { ApiClientError } from '@/api/client';
import type { ApiErrorPayload, AuthUser, PaginationMeta } from '@/types';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

async function adminReq<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    headers: {
      Accept: 'application/json',
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
    ...init,
  });
  const payload = (await response.json().catch(() => null)) as (T & ApiErrorPayload) | null;
  if (!response.ok) {
    throw new ApiClientError(
      response.status,
      payload?.error?.code ?? `HTTP_${response.status}`,
      payload?.error?.message ?? 'Admin request failed.'
    );
  }
  return payload as T;
}

export interface AdminOverview {
  totalJobs: number;
  activeJobs: number;
  expiredJobs: number;
  pendingReviewJobs: number;
  totalAdmitCards: number;
  totalResults: number;
  totalAnswerKeys: number;
  totalExamEvents: number;
  totalAnnouncements: number;
  totalUsers: number;
  suspendedUsers: number;
}

export interface AdminJobRow {
  id: string;
  slug: string;
  title: string;
  notificationNumber: string | null;
  organizationId: number;
  organizationShort: string;
  organizationName: string;
  categoryId: number;
  categoryName: string;
  state: string;
  employmentType: string;
  totalVacancies: number | null;
  vacancyLabel: string | null;
  qualificationSummary: string;
  qualificationIds: number[];
  ageLimitSummary: string | null;
  ageRelaxationDetails: string | null;
  applicationFeeSummary: string | null;
  selectionProcess: string | null;
  salaryPayScale: string | null;
  applicationProcedure: string | null;
  requiredDocuments: string | null;
  advertisementDate: string | null;
  applicationStartDate: string | null;
  applicationEndDate: string | null;
  applicationEndDateFormatted: string | null;
  examDateText: string | null;
  officialNotificationUrl: string | null;
  officialApplicationUrl: string | null;
  sourceUrl: string;
  verificationStatus: string;
  lastVerifiedFormatted: string | null;
  status: string;
  isPublished: boolean;
  isFeatured: boolean;
  isSampleData: boolean;
}

export interface AdminUserRow {
  id: string;
  fullName: string;
  email: string;
  status: 'active' | 'suspended';
  preferredState: string | null;
  savedJobsCount: number;
  savedExamsCount: number;
  createdAtFormatted: string | null;
  lastLoginFormatted: string | null;
}

export async function loginAdmin(email: string, password: string): Promise<AuthUser> {
  const res = await adminReq<{ user: AuthUser }>('/admin/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  return res.user;
}

export async function fetchAdminOverview(): Promise<AdminOverview> {
  return (await adminReq<{ data: AdminOverview }>('/admin/overview')).data;
}

export async function fetchAdminJobs(q = '', page = 1): Promise<{ data: AdminJobRow[]; pagination: PaginationMeta }> {
  const sp = new URLSearchParams({ page: String(page), limit: '25' });
  if (q.trim()) sp.set('q', q.trim());
  return adminReq(`/admin/jobs?${sp.toString()}`);
}

export async function createAdminJob(body: Record<string, unknown>) {
  return adminReq('/admin/jobs', { method: 'POST', body: JSON.stringify(body) });
}

export async function updateAdminJob(id: string, body: Record<string, unknown>) {
  return adminReq(`/admin/jobs/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
}

export async function deleteAdminJob(id: string) {
  return adminReq(`/admin/jobs/${id}`, { method: 'DELETE' });
}

export async function fetchAdminResource<T>(resource: string): Promise<T[]> {
  return (await adminReq<{ data: T[] }>(`/admin/${resource}`)).data;
}

export async function createAdminResource(resource: string, body: Record<string, unknown>) {
  return adminReq(`/admin/${resource}`, { method: 'POST', body: JSON.stringify(body) });
}

export async function updateAdminResource(resource: string, id: string, body: Record<string, unknown>) {
  return adminReq(`/admin/${resource}/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
}

export async function deleteAdminResource(resource: string, id: string) {
  return adminReq(`/admin/${resource}/${id}`, { method: 'DELETE' });
}

export async function fetchAdminUsers(q = '', page = 1): Promise<{ data: AdminUserRow[]; pagination: PaginationMeta }> {
  const sp = new URLSearchParams({ page: String(page), limit: '25' });
  if (q.trim()) sp.set('q', q.trim());
  return adminReq(`/admin/users?${sp.toString()}`);
}

export async function updateAdminUserStatus(id: string, status: 'active' | 'suspended') {
  return adminReq(`/admin/users/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
}

export interface AdminStorageStats {
  totalBytes: number;
  totalPretty: string;
  budgetMb: number;
  usagePercent: number;
  autoCleanupEnabled: boolean;
  intervalHours: number;
  retention: {
    expiredJobsDays: number;
    updatesDays: number;
    eventsDays: number;
    announcementsDays: number;
    ingestionLogsDays: number;
  };
  pendingCleanup: {
    expiredSessions: number;
    staleResetTokens: number;
  };
  tables: Array<{ tableName: string; rowCount: number; sizePretty: string }>;
  lastCleanup: { ranAt: string; totalDeleted: number } | null;
}

export async function fetchAdminStorageStats(): Promise<AdminStorageStats> {
  return (await adminReq<{ data: AdminStorageStats }>('/admin/storage')).data;
}

export async function runAdminStorageCleanup(): Promise<{
  cleanup: { ranAt: string; totalDeleted: number };
  stats: AdminStorageStats;
}> {
  return (await adminReq<{ data: { cleanup: { ranAt: string; totalDeleted: number }; stats: AdminStorageStats } }>('/admin/storage/cleanup', { method: 'POST' })).data;
}
