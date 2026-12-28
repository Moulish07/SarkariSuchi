import type {
  AdmitCardItem,
  AnswerKeyItem,
  ApiErrorPayload,
  AuthUser,
  CalendarPayload,
  HomepagePayload,
  JobDetail,
  JobSummary,
  PaginationMeta,
  ResultItem,
  TaxonomyCategory,
  TaxonomyOrganization,
  TaxonomyQualification,
  UserDashboardPayload,
} from '@/types';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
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
    const code = payload?.error?.code ?? `HTTP_${response.status}`;
    const message = payload?.error?.message ?? 'Unable to load data from the server.';
    throw new ApiClientError(response.status, code, message);
  }

  if (payload === null) {
    throw new ApiClientError(response.status, 'EMPTY_RESPONSE', 'Server returned an empty response.');
  }

  return payload;
}

function buildQuery(params: Record<string, string | number | undefined | null>): string {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      sp.set(key, String(value));
    }
  });
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

export async function fetchHomepageData(): Promise<HomepagePayload> {
  const res = await requestJson<{ data: HomepagePayload }>('/home');
  return res.data;
}

export interface JobsQueryParams {
  q?: string;
  category?: string;
  organization?: string;
  qualification?: string;
  state?: string;
  employmentType?: string;
  status?: 'open' | 'upcoming' | 'closed' | 'all';
  deadline?: 'all' | 'due_3' | 'due_7' | 'due_15' | 'open_only' | 'expired';
  sort?: 'latest' | 'deadline' | 'vacancies';
  page?: number;
  limit?: number;
}

export async function fetchJobs(
  params: JobsQueryParams
): Promise<{ data: JobSummary[]; pagination: PaginationMeta }> {
  return requestJson(`/jobs${buildQuery({ ...params })}`);
}

export async function fetchJobDetail(slug: string): Promise<JobDetail> {
  const res = await requestJson<{ data: JobDetail }>(`/jobs/${encodeURIComponent(slug)}`);
  return res.data;
}

export async function fetchTaxonomyCategories(): Promise<TaxonomyCategory[]> {
  const res = await requestJson<{ data: TaxonomyCategory[] }>('/taxonomy/categories');
  return res.data;
}

export async function fetchTaxonomyOrganizations(): Promise<TaxonomyOrganization[]> {
  const res = await requestJson<{ data: TaxonomyOrganization[] }>('/taxonomy/organizations');
  return res.data;
}

export async function fetchTaxonomyQualifications(): Promise<TaxonomyQualification[]> {
  const res = await requestJson<{ data: TaxonomyQualification[] }>('/taxonomy/qualifications');
  return res.data;
}

export async function fetchTaxonomyStates(): Promise<string[]> {
  const res = await requestJson<{ data: string[] }>('/taxonomy/states');
  return res.data;
}

export interface UpdateListParams {
  q?: string;
  organization?: string;
  category?: string;
  status?: string;
  page?: number;
  limit?: number;
}

export async function fetchAdmitCards(
  params: UpdateListParams
): Promise<{ data: AdmitCardItem[]; pagination: PaginationMeta }> {
  return requestJson(`/admit-cards${buildQuery({ ...params })}`);
}

export async function fetchResults(
  params: UpdateListParams
): Promise<{ data: ResultItem[]; pagination: PaginationMeta }> {
  return requestJson(`/results${buildQuery({ ...params })}`);
}

export async function fetchAnswerKeys(
  params: UpdateListParams
): Promise<{ data: AnswerKeyItem[]; pagination: PaginationMeta }> {
  return requestJson(`/answer-keys${buildQuery({ ...params })}`);
}

// ---------------------------------------------------------------------------
// Authentication & User Dashboard
// ---------------------------------------------------------------------------

export async function fetchCurrentUser(): Promise<AuthUser | null> {
  const res = await requestJson<{ user: AuthUser | null }>('/auth/me');
  return res.user;
}

export async function registerUser(input: {
  fullName: string;
  email: string;
  password: string;
}): Promise<AuthUser> {
  const res = await requestJson<{ user: AuthUser }>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return res.user;
}

export async function loginUser(input: { email: string; password: string }): Promise<AuthUser> {
  const res = await requestJson<{ user: AuthUser }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return res.user;
}

export async function logoutUser(): Promise<void> {
  await requestJson<{ message: string }>('/auth/logout', { method: 'POST' });
}

export async function requestPasswordReset(email: string): Promise<{
  message: string;
  devResetUrl?: string;
}> {
  return requestJson('/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export async function resetPassword(input: {
  token: string;
  newPassword: string;
}): Promise<{ message: string }> {
  return requestJson('/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function fetchUserDashboard(): Promise<UserDashboardPayload> {
  const res = await requestJson<{ data: UserDashboardPayload }>('/user/dashboard');
  return res.data;
}

export async function saveJobBookmark(input: {
  jobId: string;
  reminderEnabled?: boolean;
  reminderDaysBefore?: number;
  notes?: string | null;
}): Promise<void> {
  await requestJson('/user/saved-jobs', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function updateSavedJob(
  jobId: string,
  input: { reminderEnabled?: boolean; reminderDaysBefore?: number; notes?: string | null }
): Promise<void> {
  await requestJson(`/user/saved-jobs/${encodeURIComponent(jobId)}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export async function removeJobBookmark(jobId: string): Promise<void> {
  await requestJson(`/user/saved-jobs/${encodeURIComponent(jobId)}`, {
    method: 'DELETE',
  });
}

export async function saveExamBookmark(input: {
  examEventId: string;
  reminderEnabled?: boolean;
  reminderDaysBefore?: number;
  notes?: string | null;
}): Promise<void> {
  await requestJson('/user/saved-exams', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function removeExamBookmark(examEventId: string): Promise<void> {
  await requestJson(`/user/saved-exams/${encodeURIComponent(examEventId)}`, {
    method: 'DELETE',
  });
}

export async function updateUserProfile(input: {
  fullName: string;
  preferredState?: string | null;
}): Promise<{ id: string; fullName: string; email: string; preferredState: string | null }> {
  const res = await requestJson<{
    data: { id: string; fullName: string; email: string; preferredState: string | null };
  }>('/user/profile', {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
  return res.data;
}

export async function changeUserPassword(input: {
  currentPassword: string;
  newPassword: string;
}): Promise<{ message: string }> {
  return requestJson('/user/change-password', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function fetchExamCalendar(params: {
  year?: number;
  month?: number;
  eventType?: string;
  organization?: string;
  category?: string;
}): Promise<CalendarPayload> {
  const res = await requestJson<{ data: CalendarPayload }>(`/exam-events${buildQuery(params)}`);
  return res.data;
}
