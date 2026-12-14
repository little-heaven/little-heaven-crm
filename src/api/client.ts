const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "/api/v1";
const API_REQUEST_TIMEOUT_MS = 15_000;
const ADMIN_DEVICE_ID = "admin-web";
export const AUTH_CHANGED_EVENT = "little-heaven-admin-auth-changed";

type AuthTokens = { access_token: string; refresh_token: string; expires_in: number; token_type: string };
export type AdminSession = {
  role: "operations" | "system_admin" | "finance";
  display_name: string; environment: string; payment_mode: "test" | "live" | "unconfigured";
};
let authToken: string | null = sessionStorage.getItem("little-heaven-admin-token");
let refreshToken: string | null = sessionStorage.getItem("little-heaven-admin-refresh-token");
let generation = 0;
let refreshInFlight: { generation: number; promise: Promise<AuthTokens | null> } | null = null;

async function fetchWithTimeout(url: string, init: RequestInit = {}, timeoutMs = API_REQUEST_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try { return await fetch(url, { ...init, signal: controller.signal }); }
  catch (reason) {
    if (reason instanceof Error && reason.name === "AbortError") throw new Error("The server took too long to respond. Please try again.");
    throw new Error("Unable to reach the server. Check your connection and try again.");
  } finally { window.clearTimeout(timer); }
}

async function responseError(response: Response): Promise<Error> {
  let detail: unknown;
  try { detail = (await response.json()).detail; } catch { /* Use a bounded public message. */ }
  if (response.status >= 500) return new Error("The service is temporarily unavailable. Please try again.");
  if (Array.isArray(detail)) {
    const messages = detail.map(item => typeof item?.msg === "string" ? item.msg : "Invalid field");
    return new Error(messages.join("; ").slice(0, 500));
  }
  return new Error(typeof detail === "string" ? detail.slice(0, 500) : `Request could not be completed (${response.status}).`);
}

function setAuthSession(tokens: AuthTokens) {
  if (!tokens.access_token || !tokens.refresh_token) throw new Error("The server returned an invalid session. Please sign in again.");
  authToken = tokens.access_token; refreshToken = tokens.refresh_token;
  sessionStorage.setItem("little-heaven-admin-token", authToken);
  sessionStorage.setItem("little-heaven-admin-refresh-token", refreshToken);
}

export function setAuthToken(token: string | null) {
  generation += 1;
  authToken = token;
  if (token) sessionStorage.setItem("little-heaven-admin-token", token);
  else {
    refreshToken = null;
    sessionStorage.removeItem("little-heaven-admin-token");
    sessionStorage.removeItem("little-heaven-admin-refresh-token");
    window.dispatchEvent(new Event(AUTH_CHANGED_EVENT));
  }
}
export const hasAuthToken = () => Boolean(authToken);

async function refreshAdminSession(): Promise<AuthTokens | null> {
  if (!refreshToken) return null;
  const started = generation;
  const usedRefresh = refreshToken;
  if (refreshInFlight?.generation === started) return refreshInFlight.promise;
  const task = (async () => {
    const response = await fetchWithTimeout(`${API_BASE}/auth/token/refresh`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: usedRefresh, device_id: ADMIN_DEVICE_ID }),
    });
    if (generation !== started || refreshToken !== usedRefresh) return null;
    if (response.status === 401 || response.status === 403) return null;
    if (!response.ok) throw await responseError(response);
    const next = await response.json() as AuthTokens;
    if (generation !== started || refreshToken !== usedRefresh) return null;
    setAuthSession(next);
    return next;
  })();
  const entry = { generation: started, promise: task };
  refreshInFlight = entry;
  try { return await task; }
  finally { if (refreshInFlight === entry) refreshInFlight = null; }
}

async function loginRequest(path: string, init: RequestInit) {
  const started = ++generation;
  const response = await fetchWithTimeout(`${API_BASE}${path}`, init);
  if (generation !== started) throw new Error("The session changed. Please sign in again.");
  if (!response.ok) throw await responseError(response);
  const tokens = await response.json() as AuthTokens;
  if (generation !== started) throw new Error("The session changed. Please sign in again.");
  setAuthSession(tokens);
}

export async function developmentLogin(phoneNumber: string) {
  if (process.env.NODE_ENV !== "development") throw new Error("Development login is disabled.");
  await loginRequest("/auth/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", "X-Device-ID": ADMIN_DEVICE_ID },
    body: new URLSearchParams({ username: phoneNumber, password: "development" }).toString(),
  });
}
export async function adminLogin(email: string, password: string, mfaCode?: string) {
  await loginRequest("/auth/admin/token", {
    method: "POST", headers: { "Content-Type": "application/json", "X-Device-ID": ADMIN_DEVICE_ID },
    body: JSON.stringify({ email, password, device_id: ADMIN_DEVICE_ID, ...(mfaCode ? { mfa_code: mfaCode } : {}) }),
  });
}

export async function logoutAdmin(): Promise<void> {
  const access = authToken, refresh = refreshToken;
  // Clear browser state first; a late refresh/login cannot restore it.
  setAuthToken(null);
  if (!access && !refresh) return;
  const response = await fetchWithTimeout(`${API_BASE}/auth/logout`, {
    method: "POST", headers: { "Content-Type": "application/json", ...(access ? { Authorization: `Bearer ${access}` } : {}) },
    body: refresh ? JSON.stringify({ refresh_token: refresh, device_id: ADMIN_DEVICE_ID }) : undefined,
  });
  if (!response.ok && response.status !== 401) throw await responseError(response);
}

async function rawRequest(path: string, options: RequestInit = {}): Promise<Response> {
  const started = generation;
  const request = (access: string | null) => {
    const headers = new Headers(options.headers);
    if (!(options.body instanceof FormData) && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
    if (access) headers.set("Authorization", `Bearer ${access}`);
    return fetchWithTimeout(`${API_BASE}${path}`, { ...options, headers });
  };
  const usedAccess = authToken;
  let response = await request(usedAccess);
  if (generation !== started) throw new Error("The session changed. Please retry after signing in.");
  if (response.status === 401 && refreshToken) {
    // Another request may already have rotated this access token.
    const refreshed = authToken !== usedAccess ? { access_token: authToken } : await refreshAdminSession();
    if (generation !== started) throw new Error("The session changed. Please retry after signing in.");
    if (refreshed?.access_token) response = await request(refreshed.access_token);
  }
  if (generation !== started) throw new Error("The session changed. Please retry after signing in.");
  if (response.status === 401) {
    setAuthToken(null);
    throw new Error("Your admin session expired. Please sign in again.");
  }
  return response;
}

export const getAdminSession = () => request<AdminSession>("/admin/session");

export type DailyCarePreview = {
  booking_id: string; version: number; plan_days: number; status: string; today: string;
  requires_review: boolean; review: unknown; care_dates: string[]; eligible_completed_dates: string[];
  legacy_records: {visit_id: string; status: string; summary: string | null; checklist_items: number}[];
};
export type DailyCareReviewPayload = {
  expected_version: number; client_operation_id: string; legacy_visit_ids: string[];
  completed_dates: string[]; evidence_note: string;
};

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await rawRequest(path, options);

  if (!response.ok) {
    throw await responseError(response);
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export type RetentionCategory = "account_and_family" | "care_records" | "wellbeing_records" | "financial_records" | "security_and_audit" | "communications_and_providers" | "backups_and_exports";
export type RetentionDecision = {
  action: "erase_when_approved" | "retain";
  reason?: string; date_kind?: "expiry" | "review"; due_on?: string;
};
export type DeletionFollowupKey = "providers" | "storage_and_exports" | "backups" | "customer_communication";
export type DeletionFollowup = { status: "pending" | "in_progress" | "evidence_recorded" | "not_applicable"; reference?: string };
export type DeletionReviewPayload = {
  expected_version: number; verification_reference: string; service_resolution_reference: string;
  retention_decisions: Record<RetentionCategory, RetentionDecision>;
};
export type AccountDeletionRequest = {
  id: string; user_id: string; status: string; requested_at: string;
  phone_number: string; email: string | null;
  version: number; source: string; execution_enabled: false;
  owner_role: string; policy_status: string; reviewed_at: string | null;
  review_data: Partial<Omit<DeletionReviewPayload, "expected_version">> | null;
  followup_data: Record<DeletionFollowupKey, DeletionFollowup> | null;
};
export type DeletionCaseUpdate = Omit<AccountDeletionRequest, "phone_number" | "email" | "user_id">;
export type DeletionPolicy = {
  execution_enabled: false; completion_enabled: false; policy_status: string;
  disabled_reason: string; owner_role: string; technical_owner: string; coordination_owner: string;
  retention_categories: RetentionCategory[]; followup_categories: DeletionFollowupKey[];
  retention_dates_timezone: string;
};
export type DeletionInventory = {
  request: DeletionCaseUpdate; execution_enabled: false;
  counts: Record<string, number>; blockers: string[]; notes?: string[];
  external_copies_verified: false;
};

export async function listAccountDeletionRequests(): Promise<AccountDeletionRequest[]> {
  return request('/admin/account-deletion-requests');
}

export async function reviewAccountDeletionRequest(id: string): Promise<DeletionCaseUpdate> {
  return request(`/admin/account-deletion-requests/${id}/review`, { method: 'POST' });
}

export const getDeletionPolicy = () => request<DeletionPolicy>("/admin/account-deletion-policy");
export const getDeletionInventory = (id: string) => request<DeletionInventory>(`/admin/account-deletion-requests/${id}/inventory`);
export const saveDeletionReview = (id: string, payload: DeletionReviewPayload) => request<DeletionCaseUpdate>(`/admin/account-deletion-requests/${id}/retention-review`, { method: "PUT", body: JSON.stringify(payload) });
export const saveDeletionFollowup = (id: string, expected_version: number, items: Record<DeletionFollowupKey, DeletionFollowup>) => request<DeletionCaseUpdate>(`/admin/account-deletion-requests/${id}/follow-up`, { method: "PUT", body: JSON.stringify({ expected_version, items }) });
export const recordExternalDeletion = (phone_number: string, verification_reference: string) => request<DeletionCaseUpdate>("/admin/account-deletion-requests/external", { method: "POST", body: JSON.stringify({ phone_number, verification_reference }) });

export interface Escalation {
  id: string;
  checkin_id: string;
  status: "open" | "in_review" | "resolved";
  assigned_manager_id: string | null;
}

export interface SupportRequest {
  id: string; parent_id: string; checkin_id: string | null; note: string | null;
  created_at: string; assigned_staff_id: string | null; outcome_note: string | null;
}
export interface AdminInsight {
  id: string; wellbeing_profile_id: string; parent_id: string; parent_name: string;
  message: string; is_parent_visible: boolean; created_at: string;
}

export interface AdminBooking {
  id: string; parent_name: string; parent_email: string | null; parent_phone: string;
  baby_name: string | null; service_name: string; scheduled_start: string; scheduled_end: string; status: string; version: number;
  amount_due: number; currency: string; caregiver_id: string | null; caregiver_name: string | null;
  preferred_caregiver_id: string | null; preferred_caregiver_name: string | null;
  caregiver_preference_status: string | null;
}

export interface SubscriptionMapItem {
  booking_id: string; baby_id: string | null; baby_name: string; baby_date_of_birth: string | null;
  parent_name: string; service_name: string; scheduled_start: string; scheduled_end: string; plan_days: number; status: string;
  address: { line1: string; line2: string | null; city: string; region: string | null;
    postal_code: string | null; latitude: number | null; longitude: number | null } | null;
  reports: { summary: string; created_at: string }[];
  completed_services: { service_name: string; completed_at: string; status: string }[];
}

export interface Caregiver {
  id: string; display_name: string; phone_number: string; email: string | null;
  qualification_category: string | null; bio: string | null; years_experience: number | null;
  timezone: string; available_from: string[];
}
export interface StaffLeave {
  id: string; staff_id: string; starts_at: string; ends_at: string;
  reason: string | null; is_approved: boolean;
}

export interface AdminEmployee extends Caregiver {
  user_id: string; role: string; is_active: boolean; is_verified: boolean;
  documents: { id: string; document_type: string; original_filename: string; content_type: string; size_bytes: number }[];
}
export interface EmployeeSyncTelemetry {
  id: string; staff_id: string; staff_name: string; device_id: string;
  event_type: string; network_type: string | null; queued_actions: number;
  offline_duration_seconds: number | null; app_version: string | null; occurred_at: string;
}

export type IncidentStatus = "open" | "in_review" | "resolved";
export interface AdminIncident {
  id: string; description: string; severity: string; reporter_name: string;
  parent_name: string | null; service_name: string | null; booking_id: string | null;
  care_date: string | null; created_at: string; status: IncidentStatus; version: number;
  history: { version: number; status: IncidentStatus; review_note: string; reviewer_name: string;
    reviewed_by_user_id: string; created_at: string }[];
}

export type EmployeeUpdate = {
  display_name?: string; phone_number?: string; email?: string; role?: "caregiver" | "specialist";
  qualification_category?: string; years_experience?: number; timezone?: string;
  is_active?: boolean; is_verified?: boolean; bio?: string;
};

export interface OperationalRecord {
  id: string; title: string; subtitle: string; status: string; owner: string;
  date_label: string; value: string; created_at: string; updated_at: string;
}
export interface AdminConsultation {
  id: string; parent_id: string; parent_name: string; specialist_staff_id: string | null;
  specialist_name: string | null; scheduled_at: string; publishable_summary: string | null;
  status: string; created_at: string;
}
export type MilestoneReviewStatus = "pending" | "reviewed" | "follow_up";
export interface AdminMilestoneReview {
  id: string; parent_id: string; baby_id: string; parent_name: string; baby_name: string;
  title: string; notes: string; status: MilestoneReviewStatus;
  reviewed_by_staff_id: string | null; reviewer_name: string | null;
  review_note: string | null; reviewed_at: string | null; created_at: string;
}
export interface AdminObservation {
  id: string; baby_id: string; baby_name: string; parent_name: string; note: string;
  recorded_by_staff_id: string; recorder_name: string | null; is_approved: boolean;
  reviewed_by_staff_id: string | null; created_at: string;
}
export type FeedbackStatus = "submitted" | "reviewed" | "follow_up";
export interface AdminFeedback {
  id: string; booking_id: string; parent_id: string; rating: number; comment: string | null;
  would_recommend: boolean | null; status: FeedbackStatus; review_note: string | null;
  reviewed_at: string | null; created_at: string; parent_name: string; parent_email: string | null;
  baby_name: string | null; service_name: string; scheduled_start: string;
  caregiver_name: string | null; reviewer_name: string | null;
}
export interface AdminPayment {
  id: string; booking_id: string | null; parent_name: string; service_name: string;
  amount: number; currency: string; status: string; provider_reference: string;
  provider_payment_id: string | null; invoice_id: string | null; refunded_amount: number; pending_refunded_amount: number; pending_refund_id: string | null; failed_refund_count: number;
  provider_fee_amount: number | null; provider_tax_amount: number | null;
  gateway_fee_amount: number | null; gateway_tax_amount: number | null;
  estimated_settlement_amount: number | null; created_at: string;
  settlement_status: "matched" | "amount_mismatch" | "unmatched" | "not_imported";
  settled_at: string | null; settled_net_amount: number | null;
}
export type RefundReview = {
  scenario: "before_care" | "after_care" | "undelivered" | "exception";
  requested_at?: string;
  actual_cancellation_costs?: string;
  completed_care_amount?: string;
  non_recoverable_costs?: string;
  costs_previously_disclosed?: boolean;
  affected_service_amount?: string;
  approved_exception_amount?: string;
  review_note: string;
};
export type RefundQuote = {
  policy_version: string; currency: string; paid_amount: string;
  completed_care_amount: string; cancellation_charge: string;
  non_recoverable_costs: string; eligible_refund_amount: string;
  processed_refund_amount: string; pending_refund_amount: string;
  refund_amount: string; explanation: string;
};
export interface AuditLog {
  id: string; actor_user_id: string; resource_type: string; resource_id: string;
  field_changed: string; change_summary: string; created_at: string;
}
export interface AnalyticsSummary {
  generated_at: string; total_bookings: number; completed_bookings: number;
  completion_rate: number; active_assignments: number; captured_amount: number;
  refunded_amount: number; net_amount: number; gateway_fee_amount: number;
  gateway_tax_amount: number; estimated_settlement_amount: number;
  pending_payment_count: number; failed_payment_count: number; failed_refund_count: number;
  booking_statuses: Record<string, number>;
}
export type OperationalRecordInput = Omit<OperationalRecord, "id" | "created_at" | "updated_at">;

export interface AdminSummary {
  total_parents: number; total_children: number; total_bookings: number;
  active_caregivers: number; pending_assignments: number; active_services: number;
}

export interface NotificationOutboxTelemetry {
  queued_count: number; failed_count: number; dead_lettered_count: number; due_count: number; sent_count: number;
  items: { id: string; kind: string; attempts: number; last_error: string | null; dead_lettered_at: string | null; available_at: string | null; sent_at: string | null; created_at: string }[];
}

export interface AdminFamily {
  id: string; display_name: string; phone_number: string; email: string | null;
  profile_completed: boolean; consent_status: string; baby_count: number;
  latest_plan: string | null; created_at: string;
}

export interface AdminBaby {
  id: string; display_name: string; date_of_birth: string; parent_id: string;
  parent_name: string; parent_phone: string; parent_email: string | null; created_at: string;
}

export interface Service {
  id: string; name: string; category: string; duration_minutes: number;
  base_price: number; currency: string; features: string[];
  requires_qualification: string | null;
  positioning: string | null; plan_days: number; allows_caregiver_preference: boolean;
  is_active: boolean;
}

export type ServiceInput = Omit<Service, "id">;

export interface AdminHomeCamera {
  id: string;
  label: string;
  parent_name?: string;
  enabled: boolean;
  paired: boolean;
  status: string;
  source_kind: 'rtsp' | 'synthetic';
  last_seen_at: string | null;
}

export const api = {
  listHomeCameras: () => request<AdminHomeCamera[]>("/admin/cameras"),
  suspendHomeCamera: (id: string) => request<AdminHomeCamera>(`/admin/cameras/${encodeURIComponent(id)}/suspend`, { method: "POST" }),
  listEscalations: () => request<Escalation[]>("/admin/wellbeing/escalations"),
  listSupportRequests: () => request<SupportRequest[]>("/admin/wellbeing/support-requests"),
  updateSupportFollowUp: (id: string, payload: { assigned_staff_id?: string | null; outcome_note?: string | null }) => request<SupportRequest>(`/admin/wellbeing/support-requests/${id}/follow-up`, { method: "POST", body: JSON.stringify(payload) }),
  listWellbeingInsights: () => request<AdminInsight[]>("/admin/wellbeing/insights"),
  createWellbeingInsight: (payload: { parent_id: string; message: string; is_parent_visible?: boolean }) => request<AdminInsight>("/admin/wellbeing/insights", { method: "POST", body: JSON.stringify(payload) }),
  updateWellbeingInsight: (id: string, payload: { message?: string; is_parent_visible?: boolean }) => request<AdminInsight>(`/admin/wellbeing/insights/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  listBookings: () => request<AdminBooking[]>("/admin/bookings"),
  dailyCarePreview: (id: string) => request<DailyCarePreview>(`/admin/bookings/${id}/daily-care`),
  reviewDailyCare: (id: string, payload: DailyCareReviewPayload) => request<{status: string; duplicate: boolean}>(`/admin/bookings/${id}/daily-care/review`, {method: "POST", body: JSON.stringify(payload)}),
  updateBookingStatus: (id: string, payload: { status: string; version: number }) => request(`/bookings/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  subscriptionMap: () => request<SubscriptionMapItem[]>("/admin/subscription-map"),
  listCaregivers: () => request<Caregiver[]>("/admin/caregivers"),
  listStaffLeave: (staffId: string) => request<StaffLeave[]>(`/admin/employees/${staffId}/leave`),
  listIncidents: (offset = 0) => request<AdminIncident[]>(`/admin/incidents?offset=${offset}&limit=50`),
  reviewIncident: (id: string, payload: { base_version: number; status: IncidentStatus; review_note: string }) => request<AdminIncident>(`/admin/incidents/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  createStaffLeave: (staffId: string, payload: { starts_at: string; ends_at: string; reason?: string; is_approved?: boolean }) => request<StaffLeave>(`/admin/employees/${staffId}/leave`, { method: "POST", body: JSON.stringify(payload) }),
  deleteStaffLeave: (staffId: string, leaveId: string) => request<void>(`/admin/employees/${staffId}/leave/${leaveId}`, { method: "DELETE" }),
  adminSummary: () => request<AdminSummary>("/admin/summary"),
  notificationOutbox: () => request<NotificationOutboxTelemetry>("/admin/notifications/outbox"),
  requeueNotification: (id: string) => request<{ id: string; status: string }>(`/admin/notifications/outbox/${id}/requeue`, { method: "POST" }),
  listFamilies: () => request<AdminFamily[]>("/admin/families"),
  listBabies: () => request<AdminBaby[]>("/admin/babies"),
  listOperationalRecords: (module: string) => request<OperationalRecord[]>(`/admin/operational-records/${module}`),
  listOperationalFeed: (module: string) => request<OperationalRecord[]>(`/admin/operational-feed/${module}`),
  listConsultations: () => request<AdminConsultation[]>("/admin/consultations"),
  listSpecialists: () => request<Pick<Caregiver, "id" | "display_name" | "qualification_category">[]>("/admin/specialists"),
  endConsultation: (id: string) => request<{status:string}>(`/consultations/${id}/end`, {method:"POST"}),
  updateConsultation: (id: string, payload: { specialist_staff_id?: string; scheduled_at?: string; publishable_summary?: string }) => request<AdminConsultation>(`/admin/consultations/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  createOperationalRecord: (module: string, record: OperationalRecordInput) => request<OperationalRecord>(`/admin/operational-records/${module}`, { method: "POST", body: JSON.stringify(record) }),
  updateOperationalRecord: (module: string, id: string, update: Partial<OperationalRecordInput>) => request<OperationalRecord>(`/admin/operational-records/${module}/${id}`, { method: "PATCH", body: JSON.stringify(update) }),
  listMilestoneReviews: () => request<AdminMilestoneReview[]>("/admin/milestone-reviews"),
  reviewMilestone: (id: string, payload: { status: Exclude<MilestoneReviewStatus, "pending">; review_note?: string }) => request<AdminMilestoneReview>(`/admin/milestone-reviews/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  listObservations: () => request<AdminObservation[]>("/admin/observations"),
  reviewObservation: (id: string, payload: { is_approved: boolean }) => request<AdminObservation>(`/admin/observations/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  listFeedback: () => request<AdminFeedback[]>("/admin/feedback"),
  reviewFeedback: (id: string, payload: { status: Exclude<FeedbackStatus, "submitted">; review_note?: string }) => request<AdminFeedback>(`/admin/feedback/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  listPayments: () => request<AdminPayment[]>("/admin/payments"),
  paymentReconciliation: (fromDate?: string, toDate?: string) => request<{
    from_date: string | null; to_date: string | null; payment_count: number;
    captured_count: number; pending_count: number; failed_count: number;
    gross_amount: number; refunded_amount: number; gateway_fee_amount: number;
    gateway_tax_amount: number; estimated_settlement_amount: number;
    currency: string; settlement_basis: string; settlement_row_count: number;
    settlement_matched_count: number; settlement_amount_mismatch_count: number;
    settlement_unmatched_count: number; settled_gross_amount: number;
    settled_fee_amount: number; settled_tax_amount: number; settled_net_amount: number;
  }>(`/admin/payments/reconciliation${fromDate || toDate ? `?${new URLSearchParams({ ...(fromDate ? { from_date: fromDate } : {}), ...(toDate ? { to_date: toDate } : {}) }).toString()}` : ""}`),
  reconcilePaymentSettlements: (rows: Array<{ provider_settlement_id: string; provider_payment_id: string; gross_amount: number; fee_amount: number; tax_amount: number; net_amount: number; settled_at: string }>) => request<{ counts: { imported: number; updated: number; matched: number; amount_mismatch: number; unmatched: number }; rows: Array<{ provider_settlement_id: string; status: string }> }>("/admin/payments/settlements/reconcile", { method: "POST", body: JSON.stringify({ rows }) }),
  listPaymentSettlements: () => request<Array<{ id: string; provider_settlement_id: string; provider_payment_id: string; payment_id: string | null; gross_amount: number; fee_amount: number; tax_amount: number; net_amount: number; settled_at: string; status: string; expected_amount: number | null }>>("/admin/payments/settlements"),
  listAuditLogs: () => request<AuditLog[]>("/admin/audit-logs"),
  analytics: () => request<AnalyticsSummary>("/admin/analytics"),
  exportAnalytics: async () => {
    const response = await rawRequest("/admin/analytics/export");
    if (!response.ok) throw new Error(`Unable to export analytics (${response.status})`);
    const url = URL.createObjectURL(await response.blob());
    const anchor = window.document.createElement("a"); anchor.href = url; anchor.download = "little-heaven-analytics.csv"; anchor.click(); URL.revokeObjectURL(url);
  },
  quoteRefund: (id: string, review: RefundReview) => request<RefundQuote>(`/admin/payments/${id}/refund/quote`, { method: "POST", body: JSON.stringify(review) }),
  refundPayment: (id: string, payload: { amount?: number | string; reason?: string; idempotency_key: string; review?: RefundReview }) => request<{ refund_status?: string }>(`/admin/payments/${id}/refund`, { method: "POST", body: JSON.stringify(payload) }),
  retryPendingRefund: (id: string) => request<{ refund_status?: string }>(`/admin/payments/${id}/refund/retry`, { method: "POST" }),
  exportPayments: async () => {
    const response = await rawRequest("/admin/payments/export");
    if (!response.ok) throw new Error(`Unable to export payments (${response.status})`);
    const url = URL.createObjectURL(await response.blob()); const anchor = document.createElement("a"); anchor.href = url; anchor.download = "little-heaven-payments.csv"; anchor.click(); URL.revokeObjectURL(url);
  },
  listEmployees: () => request<AdminEmployee[]>("/admin/employees"),
  listEmployeeTelemetry: (limit = 100) => request<EmployeeSyncTelemetry[]>(`/admin/employees/telemetry?limit=${limit}`),
  createEmployee: async (form: FormData) => {
    const response = await rawRequest("/admin/employees", { method: "POST", body: form });
    if (!response.ok) throw await responseError(response);
    return await response.json() as AdminEmployee;
  },
  downloadEmployeeDocument: async (staffId: string, document: AdminEmployee["documents"][number]) => {
    const response = await rawRequest(`/admin/employees/${staffId}/documents/${document.id}`);
    if (!response.ok) throw new Error(`Unable to download ${document.original_filename}`);
    const url = URL.createObjectURL(await response.blob());
    const anchor = window.document.createElement("a"); anchor.href = url; anchor.download = document.original_filename; anchor.click();
    URL.revokeObjectURL(url);
  },
  updateEmployee: (id: string, update: EmployeeUpdate) => request<AdminEmployee>(`/admin/employees/${id}`, { method: "PATCH", body: JSON.stringify(update) }),
  listServices: () => request<Service[]>("/services"),
  listAdminServices: () => request<Service[]>("/admin/services"),
  createService: (service: ServiceInput) => request<Service>("/admin/services", { method: "POST", body: JSON.stringify(service) }),
  updateService: (id: string, update: Partial<ServiceInput>) => request<Service>(`/admin/services/${id}`, { method: "PATCH", body: JSON.stringify(update) }),
  assignCaregiver: (bookingId: string, staffId: string, alternativeReason?: string) =>
    request(`/bookings/${bookingId}/assignments`, {
      method: "POST",
      body: JSON.stringify({ staff_id: staffId, alternative_reason: alternativeReason || null }),
    }),
};
