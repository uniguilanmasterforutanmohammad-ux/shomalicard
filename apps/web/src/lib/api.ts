import type {
  AuthResponse,
  BusinessDetail,
  BusinessInput,
  BusinessSummary,
  BusinessStatus,
  BillingOverview,
  CheckoutResult,
  DirectoryFilters,
  BusinessMedia,
  AdminReviewList,
  AdminAssignee,
  AdminChatConversation,
  AdminChatList,
  AdminCategory,
  AdminAccountSubscription,
  AdminBusinessDetail,
  AdminBusinessList,
  AdminUserDetail,
  AdminUserList,
  AdminUserSummary,
  AuditLogList,
  BackupItem,
  BackupSettings,
  BackupSource,
  BackupStatus,
  AnalyticsOverview,
  BoostOptions,
  BoostSettings,
  AdminCity,
  AdminPlan,
  AdminSetting,
  CategoryInput,
  CityInput,
  MediaConfirmInput,
  MediaPresignInput,
  NotificationList,
  OtpChallenge,
  PresignedMediaUpload,
  PlanInput,
  PlanInterval,
  PaypingStatus,
  PaypingSyncResult,
  PaypingWipeResult,
  InvoiceDetail,
  InvoiceList,
  InvoiceStatus,
  PaymentPurpose,
  PublicUser,
  ChatConversation,
  ChatConversationList,
  ChatMessage,
  ChatStatus,
  ReviewSubmission,
  SubmittedReview,
  TicketDetail,
  TicketInput,
  TicketList,
  TicketPriority,
  TicketStatus,
  VerificationCatalog,
  VerificationRequest,
  VerificationType,
  InquiryResultItem,
  InquiryProfile,
  AccountAssets,
  AccountAssetPrices,
  AssetInquiryRecord,
  AdminInquiryService,
  AdminInquiryResult,
  AdminVerificationConfig,
  InquirySyncResult,
  InteractionStatus,
  WalletOverview,
  WalletTransactionList,
  WalletTransactionType,
  WalletSettings,
  AdminWalletAccountList,
  AdminWalletTransactionList,
} from './types';

export const API_BASE = process.env.NEXT_PUBLIC_API_BASE_PATH ?? '/api/v1';

let accessToken: string | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function getAccessToken(): string | null {
  return accessToken;
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

let refreshPromise: Promise<AuthResponse> | null = null;
let sessionExpiredHandler: (() => void) | null = null;

export function setSessionExpiredHandler(handler: (() => void) | null): void {
  sessionExpiredHandler = handler;
}

export function refreshSessionRequest(): Promise<AuthResponse> {
  refreshPromise ??= (async () => {
    const response = await fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
      credentials: 'include',
      cache: 'no-store',
    });
    const payload = (await response.json().catch(() => null)) as
      (AuthResponse & { message?: string | string[]; code?: string }) | null;

    if (!response.ok || !payload) {
      const message = Array.isArray(payload?.message)
        ? payload.message.join('، ')
        : (payload?.message ?? 'نشست شما منقضی شده است. دوباره وارد شوید.');
      throw new ApiError(message, response.status, payload?.code, payload);
    }

    accessToken = payload.accessToken;
    return payload;
  })().finally(() => {
    refreshPromise = null;
  });

  return refreshPromise;
}

async function request<T>(path: string, init: RequestInit = {}, retry = true): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);

  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
    credentials: 'include',
    cache: 'no-store',
  });

  if (response.status === 401 && retry && !path.startsWith('/auth/')) {
    try {
      await refreshSessionRequest();
      return request<T>(path, init, false);
    } catch (error) {
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
        sessionExpiredHandler?.();
      }
      // Fall through and surface the original 401 below.
    }
  }

  if (response.status === 204) return undefined as T;

  const payload = (await response.json().catch(() => null)) as {
    message?: string | string[];
    code?: string;
  } | null;

  if (!response.ok) {
    const message = Array.isArray(payload?.message)
      ? payload.message.join('، ')
      : (payload?.message ?? 'درخواست ناموفق بود.');
    throw new ApiError(message, response.status, payload?.code, payload);
  }

  return payload as T;
}

async function requestBlob(path: string, retry = true): Promise<Blob> {
  const headers = new Headers();
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);

  const response = await fetch(`${API_BASE}${path}`, {
    headers,
    credentials: 'include',
    cache: 'no-store',
  });

  if (response.status === 401 && retry) {
    await refreshSessionRequest();
    return requestBlob(path, false);
  }

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as {
      message?: string;
      code?: string;
    } | null;
    throw new ApiError(
      payload?.message ?? 'دانلود ناموفق بود.',
      response.status,
      payload?.code,
      payload,
    );
  }

  return response.blob();
}

export const api = {
  requestOtp(identifier: string, via?: 'auto' | 'bale' | 'sms') {
    return request<OtpChallenge>('/auth/otp/request', {
      method: 'POST',
      body: JSON.stringify({ identifier, via }),
    });
  },
  verifyOtp(challengeId: string, code: string) {
    return request<AuthResponse>('/auth/otp/verify', {
      method: 'POST',
      body: JSON.stringify({ challengeId, code }),
    });
  },
  refresh() {
    return refreshSessionRequest();
  },
  logout() {
    return request<void>('/auth/logout', {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },
  me() {
    return request<PublicUser>('/users/me');
  },
  directoryFilters() {
    return request<DirectoryFilters>('/directory/filters');
  },
  listMyBusinesses() {
    return request<BusinessSummary[]>('/businesses/mine');
  },
  billingOverview() {
    return request<BillingOverview>('/billing/overview');
  },
  upgradePlan(planId: string, interval: PlanInterval, useWallet?: boolean) {
    return request<CheckoutResult>('/payments/checkout/upgrade', {
      method: 'POST',
      body: JSON.stringify({ planId, interval, ...(useWallet === undefined ? {} : { useWallet }) }),
    });
  },
  renewPlan(interval: PlanInterval, useWallet?: boolean) {
    return request<CheckoutResult>('/payments/checkout/renew', {
      method: 'POST',
      body: JSON.stringify({ interval, ...(useWallet === undefined ? {} : { useWallet }) }),
    });
  },
  boostOptions(businessId: string) {
    return request<BoostOptions>(`/boosts/options/${businessId}`);
  },
  purchaseBoost(
    businessId: string,
    type: 'LADDER' | 'TOP_POSITION',
    days?: number,
    useWallet?: boolean,
  ) {
    return request<CheckoutResult>('/payments/checkout/boost', {
      method: 'POST',
      body: JSON.stringify({
        businessId,
        type,
        ...(days ? { days } : {}),
        ...(useWallet === undefined ? {} : { useWallet }),
      }),
    });
  },
  paymentStatus(id: string) {
    return request<{
      id: string;
      status: 'PENDING' | 'PAID' | 'FAILED' | 'CANCELED';
      purpose: PaymentPurpose;
      amountToman: number;
      failureReason: string | null;
    }>(`/payments/${id}`);
  },
  confirmFakePayment(id: string) {
    return request<{ redirectUrl: string }>(`/payments/fake/${id}/confirm`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },
  cancelFakePayment(id: string) {
    return request<{ redirectUrl: string }>(`/payments/fake/${id}/cancel`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },
  walletOverview() {
    return request<WalletOverview>('/wallet');
  },
  walletTransactions(
    params: { page?: number; pageSize?: number; type?: WalletTransactionType } = {},
  ) {
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.pageSize) query.set('pageSize', String(params.pageSize));
    if (params.type) query.set('type', params.type);
    const suffix = query.toString() ? `?${query.toString()}` : '';
    return request<WalletTransactionList>(`/wallet/transactions${suffix}`);
  },
  walletTopup(amountToman: number) {
    return request<CheckoutResult>('/wallet/topup', {
      method: 'POST',
      body: JSON.stringify({ amountToman }),
    });
  },
  adminWalletSettings() {
    return request<WalletSettings>('/admin/wallet/settings');
  },
  adminUpdateWalletSettings(input: WalletSettings) {
    return request<WalletSettings>('/admin/wallet/settings', {
      method: 'PUT',
      body: JSON.stringify(input),
    });
  },
  adminWalletAccounts(params: { page?: number; pageSize?: number; search?: string } = {}) {
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.pageSize) query.set('pageSize', String(params.pageSize));
    if (params.search?.trim()) query.set('search', params.search.trim());
    const suffix = query.toString() ? `?${query.toString()}` : '';
    return request<AdminWalletAccountList>(`/admin/wallet/accounts${suffix}`);
  },
  adminWalletTransactions(
    params: {
      page?: number;
      pageSize?: number;
      type?: WalletTransactionType;
      userId?: string;
      search?: string;
    } = {},
  ) {
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.pageSize) query.set('pageSize', String(params.pageSize));
    if (params.type) query.set('type', params.type);
    if (params.userId) query.set('userId', params.userId);
    if (params.search?.trim()) query.set('search', params.search.trim());
    const suffix = query.toString() ? `?${query.toString()}` : '';
    return request<AdminWalletTransactionList>(`/admin/wallet/transactions${suffix}`);
  },
  myAnalytics() {
    return request<AnalyticsOverview>('/analytics/mine');
  },
  recordView(
    slug: string,
    metric: 'CARD_VIEW' | 'BIOLINK_VIEW' | 'PROFILE_VIEW' | 'CONTACT_CLICK',
  ) {
    return request<{ recorded: boolean }>(`/public/businesses/${encodeURIComponent(slug)}/view`, {
      method: 'POST',
      body: JSON.stringify({ metric }),
    });
  },
  myInteractions(ids: string[]) {
    const query = new URLSearchParams({ ids: ids.join(',') });
    return request<Record<string, InteractionStatus>>(`/interactions?${query.toString()}`);
  },
  toggleLike(businessId: string) {
    return request<{ liked: boolean; likeCount: number }>(`/interactions/${businessId}/like`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },
  toggleSave(businessId: string) {
    return request<{ saved: boolean; saveCount: number }>(`/interactions/${businessId}/save`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },
  linkPolicy() {
    return request<{ allowedLinkTypes: string[] | null }>('/businesses/link-policy');
  },
  getBusiness(id: string) {
    return request<BusinessDetail>(`/businesses/${id}`);
  },
  createBusiness(input: BusinessInput) {
    return request<BusinessDetail>('/businesses', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  updateBusiness(id: string, input: BusinessInput) {
    return request<BusinessDetail>(`/businesses/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },
  publishBusiness(id: string) {
    return request<BusinessDetail>(`/businesses/${id}/publish`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },
  unpublishBusiness(id: string) {
    return request<BusinessDetail>(`/businesses/${id}/unpublish`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },
  deleteBusiness(id: string) {
    return request<void>(`/businesses/${id}`, { method: 'DELETE' });
  },
  presignMedia(businessId: string, input: MediaPresignInput) {
    return request<PresignedMediaUpload>(`/businesses/${businessId}/media/presign`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  confirmMedia(businessId: string, input: MediaConfirmInput) {
    return request<BusinessMedia>(`/businesses/${businessId}/media`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  deleteMedia(businessId: string, mediaId: string) {
    return request<void>(`/businesses/${businessId}/media/${mediaId}`, { method: 'DELETE' });
  },
  submitReview(slug: string, input: ReviewSubmission) {
    return request<SubmittedReview>(`/public/businesses/${encodeURIComponent(slug)}/reviews`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  adminReviews(status?: 'PENDING' | 'PUBLISHED' | 'REJECTED') {
    const query = status ? `?status=${status}` : '';
    return request<AdminReviewList>(`/admin/reviews${query}`);
  },
  moderateReview(id: string, status: 'PUBLISHED' | 'REJECTED') {
    return request<{ id: string; status: string }>(`/admin/reviews/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  },
  adminCities() {
    return request<AdminCity[]>('/admin/cities');
  },
  createCity(input: CityInput) {
    return request<AdminCity>('/admin/cities', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  updateCity(id: string, input: CityInput) {
    return request<AdminCity>(`/admin/cities/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },
  deleteCity(id: string) {
    return request<void>(`/admin/cities/${id}`, { method: 'DELETE' });
  },
  adminCategories() {
    return request<AdminCategory[]>('/admin/categories');
  },
  createCategory(input: CategoryInput) {
    return request<AdminCategory>('/admin/categories', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  updateCategory(id: string, input: CategoryInput) {
    return request<AdminCategory>(`/admin/categories/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },
  deleteCategory(id: string) {
    return request<void>(`/admin/categories/${id}`, { method: 'DELETE' });
  },
  adminPlans() {
    return request<AdminPlan[]>('/admin/plans');
  },
  createPlan(input: PlanInput) {
    return request<AdminPlan>('/admin/plans', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  updatePlan(id: string, input: PlanInput) {
    return request<AdminPlan>(`/admin/plans/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },
  deletePlan(id: string) {
    return request<void>(`/admin/plans/${id}`, { method: 'DELETE' });
  },
  adminAccounts() {
    return request<AdminAccountSubscription[]>('/admin/subscriptions');
  },
  adminUsers(
    params: {
      page?: number;
      pageSize?: number;
      role?: 'USER' | 'ADMIN';
      status?: 'active' | 'inactive';
      search?: string;
    } = {},
  ) {
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.pageSize) query.set('pageSize', String(params.pageSize));
    if (params.role) query.set('role', params.role);
    if (params.status) query.set('status', params.status);
    if (params.search) query.set('search', params.search);
    const suffix = query.toString() ? `?${query.toString()}` : '';
    return request<AdminUserList>(`/admin/users${suffix}`);
  },
  adminLogs(
    params: {
      page?: number;
      pageSize?: number;
      method?: string;
      statusCode?: number;
      userId?: string;
      search?: string;
      from?: string;
      to?: string;
    } = {},
  ) {
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.pageSize) query.set('pageSize', String(params.pageSize));
    if (params.method) query.set('method', params.method);
    if (params.statusCode) query.set('statusCode', String(params.statusCode));
    if (params.userId) query.set('userId', params.userId);
    if (params.search) query.set('search', params.search);
    if (params.from) query.set('from', params.from);
    if (params.to) query.set('to', params.to);
    const suffix = query.toString() ? `?${query.toString()}` : '';
    return request<AuditLogList>(`/admin/logs${suffix}`);
  },
  adminBackupStatus() {
    return request<BackupStatus>('/admin/backup/status');
  },
  adminBackups() {
    return request<BackupItem[]>('/admin/backup');
  },
  adminBackupSettings() {
    return request<BackupSettings>('/admin/backup/settings');
  },
  adminUpdateBackupSettings(input: BackupSettings) {
    return request<BackupSettings>('/admin/backup/settings', {
      method: 'PUT',
      body: JSON.stringify(input),
    });
  },
  adminCreateBackup(input: { copyToDrive?: boolean } = {}) {
    return request<{ id: string; size: number; sources: BackupSource[] }>('/admin/backup', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  adminDeleteBackup(id: string, source: BackupSource) {
    return request<{ deleted: string }>(
      `/admin/backup/${encodeURIComponent(id)}?source=${source}`,
      { method: 'DELETE' },
    );
  },
  adminRestoreBackup(id: string, source: BackupSource, confirmation: string) {
    return request<{ restored: string; safetyBackup: string; objects: number }>(
      `/admin/backup/${encodeURIComponent(id)}/restore`,
      { method: 'POST', body: JSON.stringify({ source, confirmation }) },
    );
  },
  adminDownloadBackup(id: string, source: BackupSource) {
    return requestBlob(`/admin/backup/${encodeURIComponent(id)}/download?source=${source}`);
  },
  adminUser(id: string) {
    return request<AdminUserDetail>(`/admin/users/${id}`);
  },
  adminUpdateUser(id: string, input: { isActive?: boolean; role?: 'USER' | 'ADMIN' }) {
    return request<AdminUserSummary>(`/admin/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },
  adminBusinesses(
    params: {
      page?: number;
      pageSize?: number;
      status?: BusinessStatus;
      search?: string;
    } = {},
  ) {
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.pageSize) query.set('pageSize', String(params.pageSize));
    if (params.status) query.set('status', params.status);
    if (params.search) query.set('search', params.search);
    const suffix = query.toString() ? `?${query.toString()}` : '';
    return request<AdminBusinessList>(`/admin/businesses${suffix}`);
  },
  adminBusiness(id: string) {
    return request<AdminBusinessDetail>(`/admin/businesses/${id}`);
  },
  approveBusiness(id: string) {
    return request<{ id: string; status: BusinessStatus; publishedAt: string | null }>(
      `/admin/businesses/${id}/approve`,
      { method: 'POST', body: JSON.stringify({}) },
    );
  },
  rejectBusiness(id: string, note: string) {
    return request<{ id: string; status: BusinessStatus; reviewNote: string | null }>(
      `/admin/businesses/${id}/reject`,
      { method: 'POST', body: JSON.stringify({ note }) },
    );
  },
  suspendBusiness(id: string, note?: string) {
    return request<{ id: string; status: BusinessStatus; reviewNote: string | null }>(
      `/admin/businesses/${id}/suspend`,
      { method: 'POST', body: JSON.stringify({ ...(note ? { note } : {}) }) },
    );
  },
  assignSubscription(userId: string, planId: string) {
    return request<{ id: string }>(`/admin/subscriptions/${userId}/subscription`, {
      method: 'POST',
      body: JSON.stringify({ planId }),
    });
  },
  cancelSubscription(userId: string) {
    return request<{ id: string; status: string }>(`/admin/subscriptions/${userId}/subscription`, {
      method: 'DELETE',
    });
  },
  adminBoostSettings() {
    return request<BoostSettings>('/admin/boosts');
  },
  updateAdminBoostSettings(settings: BoostSettings) {
    return request<BoostSettings>('/admin/boosts', {
      method: 'PUT',
      body: JSON.stringify(settings),
    });
  },
  adminSettings() {
    return request<AdminSetting[]>('/admin/settings');
  },
  updateSetting(key: string, value: unknown) {
    return request<AdminSetting>(`/admin/settings/${key}`, {
      method: 'PUT',
      body: JSON.stringify({ value }),
    });
  },
  adminPaypingStatus() {
    return request<PaypingStatus>('/admin/payping/status');
  },
  adminPaypingSync() {
    return request<PaypingSyncResult>('/admin/payping/sync', {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },
  adminPaypingSyncPlan(planId: string) {
    return request<PaypingSyncResult>(`/admin/payping/sync/${planId}`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },
  adminPaypingSyncBoosts() {
    return request<PaypingSyncResult>('/admin/payping/sync/boosts', {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },
  adminPaypingWipeProducts() {
    return request<PaypingWipeResult>('/admin/payping/products', {
      method: 'DELETE',
    });
  },
  listMyInvoices(params: { page?: number; pageSize?: number } = {}) {
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.pageSize) query.set('pageSize', String(params.pageSize));
    const suffix = query.toString() ? `?${query.toString()}` : '';
    return request<InvoiceList>(`/invoices${suffix}`);
  },
  getMyInvoice(id: string) {
    return request<InvoiceDetail>(`/invoices/${id}`);
  },
  adminInvoices(
    params: {
      page?: number;
      pageSize?: number;
      status?: InvoiceStatus;
      purpose?: PaymentPurpose;
      search?: string;
    } = {},
  ) {
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.pageSize) query.set('pageSize', String(params.pageSize));
    if (params.status) query.set('status', params.status);
    if (params.purpose) query.set('purpose', params.purpose);
    if (params.search) query.set('search', params.search);
    const suffix = query.toString() ? `?${query.toString()}` : '';
    return request<InvoiceList>(`/admin/invoices${suffix}`);
  },
  adminInvoice(id: string) {
    return request<InvoiceDetail>(`/admin/invoices/${id}`);
  },
  adminBackfillInvoices() {
    return request<{ scanned: number; created: number }>('/admin/invoices/backfill', {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },
  listMyTickets() {
    return request<TicketList>('/support/tickets');
  },
  createTicket(input: TicketInput) {
    return request<{ id: string; subject: string; status: TicketStatus; createdAt: string }>(
      '/support/tickets',
      { method: 'POST', body: JSON.stringify(input) },
    );
  },
  getMyTicket(id: string) {
    return request<TicketDetail>(`/support/tickets/${id}`);
  },
  replyToTicket(id: string, body: string) {
    return request<{ id: string; createdAt: string }>(`/support/tickets/${id}/messages`, {
      method: 'POST',
      body: JSON.stringify({ body }),
    });
  },
  closeTicket(id: string) {
    return request<{ id: string; status: TicketStatus }>(`/support/tickets/${id}/close`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },
  adminTickets(
    query: {
      status?: TicketStatus;
      priority?: TicketPriority;
      q?: string;
      page?: number;
    } = {},
  ) {
    const params = new URLSearchParams();
    if (query.status) params.set('status', query.status);
    if (query.priority) params.set('priority', query.priority);
    if (query.q) params.set('q', query.q);
    if (query.page) params.set('page', String(query.page));
    const suffix = params.toString() ? `?${params.toString()}` : '';
    return request<TicketList>(`/admin/tickets${suffix}`);
  },
  adminTicket(id: string) {
    return request<TicketDetail>(`/admin/tickets/${id}`);
  },
  adminReplyToTicket(id: string, body: string, internal = false) {
    return request<{ id: string; createdAt: string }>(`/admin/tickets/${id}/messages`, {
      method: 'POST',
      body: JSON.stringify({ body, internal }),
    });
  },
  updateAdminTicket(
    id: string,
    input: { status?: TicketStatus; priority?: TicketPriority; assignedToId?: string | null },
  ) {
    return request<{ id: string; status: TicketStatus }>(`/admin/tickets/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },
  adminTicketAssignees() {
    return request<AdminAssignee[]>('/admin/tickets/assignees');
  },
  notifications(unreadOnly = false) {
    return request<NotificationList>(`/notifications${unreadOnly ? '?unread=true' : ''}`);
  },
  markNotificationRead(id: string) {
    return request<{ id: string; read: boolean }>(`/notifications/${id}/read`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },
  markAllNotificationsRead() {
    return request<{ updated: number }>('/notifications/read-all', {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },
  deleteNotification(id: string) {
    return request<void>(`/notifications/${id}`, { method: 'DELETE' });
  },
  chatConversation() {
    return request<ChatConversation>('/chat/conversation');
  },
  chatConversations() {
    return request<ChatConversationList>('/chat/conversations');
  },
  chatConversationById(id: string) {
    return request<ChatConversation>(`/chat/conversations/${id}`);
  },
  sendChatMessage(body: string) {
    return request<ChatMessage>('/chat/messages', {
      method: 'POST',
      body: JSON.stringify({ body }),
    });
  },
  markChatRead() {
    return request<{ readAt: string | null }>('/chat/read', {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },
  chatTyping() {
    return request<void>('/chat/typing', { method: 'POST', body: JSON.stringify({}) });
  },
  chatStatus() {
    return request<ChatStatus>('/chat/status');
  },
  adminChatConversations(q?: string) {
    const suffix = q ? `?q=${encodeURIComponent(q)}` : '';
    return request<AdminChatList>(`/admin/chat/conversations${suffix}`);
  },
  adminChatConversation(id: string) {
    return request<AdminChatConversation>(`/admin/chat/conversations/${id}`);
  },
  adminSendChatMessage(id: string, body: string) {
    return request<ChatMessage>(`/admin/chat/conversations/${id}/messages`, {
      method: 'POST',
      body: JSON.stringify({ body }),
    });
  },
  adminMarkChatRead(id: string) {
    return request<{ readAt: string }>(`/admin/chat/conversations/${id}/read`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },
  adminChatTyping(id: string) {
    return request<void>(`/admin/chat/conversations/${id}/typing`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },
  adminCloseChatConversation(id: string) {
    return request<{ status: 'CLOSED'; closedAt: string | null }>(
      `/admin/chat/conversations/${id}/close`,
      { method: 'POST', body: JSON.stringify({}) },
    );
  },
  verificationCatalog() {
    return request<VerificationCatalog>('/verifications/catalog');
  },
  listMyVerifications() {
    return request<VerificationRequest[]>('/verifications');
  },
  myInquiryResults() {
    return request<InquiryResultItem[]>('/verifications/results');
  },
  myInquiryProfile() {
    return request<InquiryProfile | null>('/verifications/profile');
  },
  accountAssets() {
    return request<AccountAssets>('/account/assets');
  },
  accountAssetPrices() {
    return request<AccountAssetPrices>('/account/assets/prices');
  },
  addAccountPhone(phone: string, useWallet?: boolean) {
    return request<CheckoutResult>('/account/assets/phone', {
      method: 'POST',
      body: JSON.stringify({ phone, ...(useWallet === undefined ? {} : { useWallet }) }),
    });
  },
  addAccountBankCard(cardNumber: string, useWallet?: boolean) {
    return request<CheckoutResult>('/account/assets/bank-card', {
      method: 'POST',
      body: JSON.stringify({ cardNumber, ...(useWallet === undefined ? {} : { useWallet }) }),
    });
  },
  assetInquiry(id: string) {
    return request<AssetInquiryRecord>(`/account/assets/inquiries/${id}`);
  },
  startVerification(type: VerificationType) {
    return request<VerificationRequest>('/verifications/start', {
      method: 'POST',
      body: JSON.stringify({ type }),
    });
  },
  getVerification(id: string) {
    return request<VerificationRequest>(`/verifications/${id}`);
  },
  submitVerificationStep(id: string, stepId: string, input: Record<string, unknown>) {
    return request<VerificationRequest>(`/verifications/${id}/steps/${stepId}`, {
      method: 'POST',
      body: JSON.stringify({ input }),
    });
  },
  submitVerificationInput(id: string, input: Record<string, unknown>) {
    return request<VerificationRequest>(`/verifications/${id}/input`, {
      method: 'POST',
      body: JSON.stringify({ input }),
    });
  },
  checkoutVerification(id: string, useWallet?: boolean) {
    return request<CheckoutResult>(`/verifications/${id}/checkout`, {
      method: 'POST',
      body: JSON.stringify(useWallet === undefined ? {} : { useWallet }),
    });
  },
  retryVerification(id: string, useWallet?: boolean) {
    return request<CheckoutResult>(`/verifications/${id}/retry`, {
      method: 'POST',
      body: JSON.stringify(useWallet === undefined ? {} : { useWallet }),
    });
  },
  adminInquiryServices() {
    return request<AdminInquiryService[]>('/admin/inquiries/services');
  },
  adminUpdateInquiryService(
    id: string,
    input: { priceToman?: number; isActive?: boolean; title?: string; description?: string },
  ) {
    return request<AdminInquiryService>(`/admin/inquiries/services/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },
  adminSyncInquiries() {
    return request<InquirySyncResult>('/admin/inquiries/sync', {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },
  adminVerificationConfigs() {
    return request<AdminVerificationConfig[]>('/admin/inquiries/configs');
  },
  adminInquiryResults(search?: string) {
    const term = search?.trim();
    const suffix = term ? `?search=${encodeURIComponent(term)}` : '';
    return request<AdminInquiryResult[]>(`/admin/inquiries/results${suffix}`);
  },
  adminUpdateVerificationConfig(
    type: VerificationType,
    input: {
      title?: string;
      description?: string;
      isActive?: boolean;
      maxRetries?: number;
      steps: { inquiryServiceId: string; sortOrder?: number }[];
    },
  ) {
    return request<AdminVerificationConfig[]>(`/admin/inquiries/configs/${type}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    });
  },
};
