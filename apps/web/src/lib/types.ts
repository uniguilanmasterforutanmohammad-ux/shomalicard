export type OtpChannel = 'SMS' | 'EMAIL';
export type OtpDelivery = 'BALE' | 'SMS' | 'EMAIL';

export interface OtpChallenge {
  challengeId: string;
  channel: OtpChannel;
  delivery: OtpDelivery;
  expiresInSeconds: number;
  resendAfterSeconds: number;
}

export interface PublicUser {
  id: string;
  phone: string | null;
  email: string | null;
  displayName: string | null;
  role: 'USER' | 'ADMIN';
  phoneVerified: boolean;
  emailVerified: boolean;
  createdAt: string;
}

export interface AuthResponse {
  user: PublicUser;
  accessToken: string;
  expiresIn: number;
}

export interface DirectoryMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface BusinessCardItem {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  description: string | null;
  publishedAt: string | null;
  city: { name: string; slug: string } | null;
  category: { name: string; slug: string } | null;
  headline: string | null;
  phone: string | null;
  website: string | null;
  logoUrl: string | null;
  rating: number | null;
  reviewCount: number;
  likeCount: number;
  saveCount: number;
  boost: { ladder: boolean; top: boolean };
}

export interface BioLinkItem {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  publishedAt: string | null;
  city: { name: string; slug: string } | null;
  category: { name: string; slug: string } | null;
  title: string;
  bio: string | null;
  avatarUrl: string | null;
  rating: number | null;
  reviewCount: number;
  likeCount: number;
  saveCount: number;
  boost: { ladder: boolean; top: boolean };
}

export interface DirectoryFilters {
  cities: { slug: string; name: string }[];
  categories: { slug: string; name: string }[];
}

export interface DirectoryEntry {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  description: string | null;
  city: { name: string; slug: string } | null;
  category: { name: string; slug: string } | null;
  imageUrl: string | null;
  phone: string | null;
  website: string | null;
  rating: number | null;
  reviewCount: number;
  likeCount: number;
  saveCount: number;
  hasCard?: boolean;
  hasBioLink?: boolean;
  boost?: { ladder: boolean; top: boolean };
}

export type DirectorySort = 'newest' | 'alpha' | 'rating' | 'reviews';

export interface PublicSitemapEntry {
  slug: string;
  name: string;
  tagline: string | null;
  city: { slug: string; name: string } | null;
  category: { slug: string; name: string } | null;
  updatedAt: string;
}

export interface PublicSitemapResponse {
  items: PublicSitemapEntry[];
  total: number;
}

export type BusinessStatus = 'DRAFT' | 'PENDING_REVIEW' | 'PUBLISHED' | 'REJECTED' | 'SUSPENDED';

export interface SocialLink {
  type?: string | null;
  label: string;
  url: string;
}

export interface BusinessSummary {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  status: BusinessStatus;
  publishedAt: string | null;
  reviewNote: string | null;
  updatedAt: string;
  city: { slug: string; name: string } | null;
  category: { slug: string; name: string } | null;
  hasCard: boolean;
  hasBioLink: boolean;
  hasProfile: boolean;
}

export interface BusinessMedia {
  id: string;
  kind: 'LOGO' | 'COVER' | 'GALLERY' | 'AVATAR';
  url: string | null;
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
}

export interface BusinessReview {
  id: string;
  rating: number;
  comment: string | null;
  authorName: string | null;
  createdAt: string;
}

export interface BusinessDetail {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  description: string | null;
  status: BusinessStatus;
  publishedAt: string | null;
  reviewNote: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
  city: { id: string; slug: string; name: string } | null;
  category: { id: string; slug: string; name: string } | null;
  card: {
    headline: string | null;
    about: string | null;
    phone: string | null;
    phones: string[];
    whatsapp: string | null;
    website: string | null;
    email: string | null;
    address: string | null;
    bankName: string | null;
    bankCardNumber: string | null;
    bankCardHolder: string | null;
    bankSheba: string | null;
    bankCardInBioLink: boolean;
    bankCardInCard: boolean;
    socialLinks: SocialLink[];
    isActive: boolean;
  } | null;
  bioLink: {
    title: string | null;
    bio: string | null;
    links: SocialLink[];
    isActive: boolean;
  } | null;
  profile: {
    headline: string | null;
    about: string | null;
    galleryEnabled: boolean;
    reviewsEnabled: boolean;
    ratingEnabled: boolean;
  } | null;
  media: BusinessMedia[];
  reviews: BusinessReview[];
  rating: number | null;
  reviewCount: number;
  /** null means every link type is allowed by the current plan. */
  allowedLinkTypes?: string[] | null;
  /** Public responses only: whether the plan exposes contact methods. */
  contactInfoEnabled?: boolean;
}

export interface BusinessInput {
  name: string;
  slug?: string | null;
  tagline?: string | null;
  description?: string | null;
  citySlug: string;
  categorySlug: string;
  card?: {
    headline?: string | null;
    about?: string | null;
    phone?: string | null;
    phones?: string[] | null;
    whatsapp?: string | null;
    website?: string | null;
    email?: string | null;
    address?: string | null;
    bankName?: string | null;
    bankCardNumber?: string | null;
    bankCardHolder?: string | null;
    bankSheba?: string | null;
    bankCardInBioLink?: boolean;
    bankCardInCard?: boolean;
    socialLinks?: SocialLink[];
    isActive?: boolean;
  };
  bioLink?: {
    title?: string | null;
    bio?: string | null;
    links?: SocialLink[];
    isActive?: boolean;
  };
  profile?: {
    headline?: string | null;
    about?: string | null;
    galleryEnabled?: boolean;
    reviewsEnabled?: boolean;
    ratingEnabled?: boolean;
  };
}

export interface MediaPresignInput {
  kind: BusinessMedia['kind'];
  mimeType: string;
  sizeBytes: number;
}

export interface PresignedMediaUpload {
  objectKey: string;
  uploadUrl: string;
  method: 'PUT';
  headers: Record<string, string>;
  expiresInSeconds: number;
}

export interface MediaConfirmInput extends MediaPresignInput {
  objectKey: string;
  width?: number;
  height?: number;
}

export interface ReviewSubmission {
  rating: number;
  comment?: string;
  authorName?: string;
}

export interface SubmittedReview {
  id: string;
  status: 'PENDING' | 'PUBLISHED' | 'REJECTED';
  createdAt: string;
}

export interface AdminReview {
  id: string;
  rating: number;
  comment: string | null;
  authorName: string | null;
  authorIdentifier: string | null;
  status: 'PENDING' | 'PUBLISHED' | 'REJECTED';
  createdAt: string;
  business: { id: string; slug: string; name: string };
}

export interface AdminReviewList {
  items: AdminReview[];
  counts: { PENDING: number; PUBLISHED: number; REJECTED: number };
}

export interface AdminCity {
  id: string;
  slug: string;
  name: string;
  province: string | null;
  isActive: boolean;
  _count: { businesses: number };
}

export interface AdminCategory {
  id: string;
  slug: string;
  name: string;
  isActive: boolean;
  _count: { businesses: number };
}

export type PlanInterval = 'MONTHLY' | 'QUARTERLY' | 'SEMIANNUAL' | 'YEARLY' | 'PAYG';

export type BoostType = 'LADDER' | 'TOP_POSITION';

export type PaymentPurpose =
  'PLAN_UPGRADE' | 'PLAN_RENEW' | 'BOOST' | 'VERIFICATION' | 'ASSET_INQUIRY' | 'WALLET_TOPUP';

export type WalletTransactionType = 'TOPUP' | 'PAYMENT' | 'REFUND' | 'ADJUSTMENT';

export interface WalletSettings {
  enabled: boolean;
  minTopupToman: number;
  maxBalanceToman: number;
}

export interface WalletTransaction {
  id: string;
  type: WalletTransactionType;
  amountToman: number;
  balanceAfterToman: number;
  description: string | null;
  paymentId: string | null;
  referenceType: string | null;
  referenceId: string | null;
  createdAt: string;
}

export interface WalletOverview {
  balanceToman: number;
  settings: WalletSettings;
  transactions: WalletTransaction[];
}

export interface WalletTransactionList {
  items: WalletTransaction[];
  total: number;
  page: number;
  pageSize: number;
}

export interface AdminWalletAccount {
  userId: string;
  displayName: string | null;
  phone: string | null;
  email: string | null;
  role: 'USER' | 'ADMIN';
  createdAt: string;
  balanceToman: number;
  updatedAt: string | null;
}

export interface AdminWalletAccountList {
  items: AdminWalletAccount[];
  total: number;
  page: number;
  pageSize: number;
}

export interface AdminWalletTransaction extends WalletTransaction {
  user: { id: string; displayName: string | null; phone: string | null; email: string | null };
}

export interface AdminWalletTransactionList {
  items: AdminWalletTransaction[];
  total: number;
  page: number;
  pageSize: number;
}

export type FeatureKey =
  | 'BUSINESS'
  | 'BUSINESS_CARD'
  | 'BIOLINK'
  | 'PROFILE_PAGE'
  | 'CONTACT_INFO'
  | 'REVIEWS'
  | 'RATING'
  | 'PHOTO_UPLOAD'
  | 'LOGO_UPLOAD'
  | 'ANALYTICS'
  | 'CUSTOM_DOMAIN';

export interface AdminPlan {
  id: string;
  code: string;
  name: string;
  description: string | null;
  interval: PlanInterval;
  priceToman: number;
  monthlyPriceToman: number;
  quarterlyDiscount: number;
  semiAnnualDiscount: number;
  yearlyDiscount: number;
  payPerUseMarkup: number;
  isActive: boolean;
  features: { feature: FeatureKey; enabled: boolean }[];
  limits: { feature: FeatureKey; limit: number | null }[];
  allowedLinkTypes: string[];
  linkRules: Record<string, { register: boolean; display: boolean }> | null;
  subscriberCount: number;
  _count: { subscriptions: number };
}

export interface BillingPlan {
  id: string;
  code: string;
  name: string;
  description: string | null;
  interval: PlanInterval;
  priceToman: number;
  monthlyPriceToman: number;
  quarterlyDiscount: number;
  semiAnnualDiscount: number;
  yearlyDiscount: number;
  payPerUseMarkup: number;
  features: { feature: FeatureKey; enabled: boolean }[];
  limits: { feature: FeatureKey; limit: number | null }[];
  allowedLinkTypes: string[];
  businessLimit: number | null;
  upgradable: boolean;
}

export interface BillingOverview {
  plan: {
    id: string;
    code: string;
    name: string;
    interval: PlanInterval;
    description: string | null;
    priceToman: number;
    monthlyPriceToman: number;
    quarterlyDiscount: number;
    semiAnnualDiscount: number;
    yearlyDiscount: number;
    payPerUseMarkup: number;
  } | null;
  usage: { businesses: number; maxBusinesses: number | null };
  features: Partial<Record<FeatureKey, boolean>>;
  limits: Partial<Record<FeatureKey, number | null>>;
  canUpgrade: boolean;
  subscription: {
    id: string;
    status: string;
    interval: PlanInterval;
    priceToman: number;
    currentPeriodStart: string;
    currentPeriodEnd: string;
    planId: string;
    planName: string;
    monthlyPriceToman: number;
    quarterlyDiscount: number;
    semiAnnualDiscount: number;
    yearlyDiscount: number;
    payPerUseMarkup: number;
    daysRemaining: number;
    canRenew: boolean;
    renewWindowDays: number;
  } | null;
  plans: BillingPlan[];
}

export type CheckoutResult =
  | { applied: true; overview?: BillingOverview; boost?: unknown; inquiryId?: string }
  | {
      applied: false;
      paymentId: string;
      gatewayUrl: string;
      amountToman: number;
      inquiryId?: string;
    };

export interface PaypingCatalogItem {
  key: string;
  kind: 'PLAN' | 'BOOST';
  title: string;
  description: string | null;
  amountToman: number;
  planId: string | null;
  planName: string | null;
  interval: PlanInterval | null;
  boostType: BoostType | null;
  skipReason?: string;
  productCode: string | null;
  syncedAt: string | null;
  needsSync: boolean;
}

export interface PaypingStatus {
  configured: boolean;
  items: PaypingCatalogItem[];
}

export interface PaypingSyncItem {
  key: string;
  kind: 'PLAN' | 'BOOST';
  title: string;
  action: 'created' | 'updated' | 'skipped' | 'failed';
  productCode: string | null;
  message?: string;
}

export interface PaypingSyncResult {
  configured: boolean;
  created: number;
  updated: number;
  skipped: number;
  failed: number;
  items: PaypingSyncItem[];
}

export interface PaypingWipeItem {
  code: string;
  title: string;
  ok: boolean;
  message?: string;
}

export interface PaypingWipeResult {
  configured: boolean;
  deleted: number;
  failed: number;
  items: PaypingWipeItem[];
}

export type InvoiceStatus = 'ISSUED' | 'VOID';

export interface InvoiceSummary {
  id: string;
  number: string;
  status: InvoiceStatus;
  purpose: PaymentPurpose;
  purposeLabel: string;
  title: string;
  totalToman: number;
  buyerName: string;
  buyerPhone: string | null;
  issuedAt: string;
  paidAt: string | null;
  user?: {
    id: string;
    displayName: string | null;
    phone: string | null;
    email: string | null;
  };
}

export interface InvoiceItem {
  id: string;
  title: string;
  description: string | null;
  quantity: number;
  unitPriceToman: number;
  totalToman: number;
}

export interface InvoiceDetail extends InvoiceSummary {
  description: string | null;
  subtotalToman: number;
  discountToman: number;
  taxToman: number;
  buyerEmail: string | null;
  voidedAt: string | null;
  items: InvoiceItem[];
  payment: {
    id: string;
    purpose: PaymentPurpose;
    status: string;
    paymentCode: string | null;
    paidAt: string | null;
  } | null;
}

export interface InvoiceList {
  items: InvoiceSummary[];
  total: number;
  page: number;
  pageSize: number;
}

export interface CityInput {
  slug?: string;
  name: string;
  province?: string | null;
  isActive?: boolean;
}

export interface CategoryInput {
  slug?: string;
  name: string;
  isActive?: boolean;
}

export interface PlanInput {
  code: string;
  name: string;
  description?: string | null;
  interval: PlanInterval;
  priceToman?: number;
  monthlyPriceToman?: number;
  quarterlyDiscount?: number;
  semiAnnualDiscount?: number;
  yearlyDiscount?: number;
  payPerUseMarkup?: number;
  isActive?: boolean;
  features?: { feature: FeatureKey; enabled: boolean }[];
  limits?: { feature: FeatureKey; limit: number | null }[];
  allowedLinkTypes?: string[];
}

export interface AdminAccountBusiness {
  id: string;
  name: string;
  slug: string;
  status: 'DRAFT' | 'PUBLISHED' | 'SUSPENDED';
}

export interface AdminAccountSubscription {
  id: string;
  displayName: string | null;
  phone: string | null;
  email: string | null;
  createdAt: string;
  businessCount: number;
  businesses: AdminAccountBusiness[];
  subscription: {
    id: string;
    status: 'TRIALING' | 'ACTIVE' | 'PAST_DUE' | 'CANCELED' | 'EXPIRED';
    currentPeriodStart: string;
    currentPeriodEnd: string;
    cancelAtPeriodEnd: boolean;
    plan: { id: string; code: string; name: string; interval: PlanInterval; priceToman: number };
  } | null;
}

export interface AdminUserCounts {
  businesses: number;
  payments: number;
  invoices: number;
  tickets: number;
}

export interface AdminUserSummary {
  id: string;
  displayName: string | null;
  phone: string | null;
  email: string | null;
  role: 'USER' | 'ADMIN';
  isActive: boolean;
  phoneVerifiedAt: string | null;
  emailVerifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
  counts: AdminUserCounts;
  subscription: {
    id: string;
    status: 'TRIALING' | 'ACTIVE' | 'PAST_DUE' | 'CANCELED' | 'EXPIRED';
    interval: PlanInterval;
    currentPeriodEnd: string;
    plan: { id: string; code: string; name: string };
  } | null;
  totalPaidToman: number;
  subscriptionActive: boolean;
}

export interface AdminUserList {
  items: AdminUserSummary[];
  total: number;
  page: number;
  pageSize: number;
}

export interface AuditLogEntry {
  id: string;
  requestId: string | null;
  userId: string | null;
  userRole: string | null;
  method: string;
  path: string;
  statusCode: number;
  durationMs: number;
  ip: string | null;
  userAgent: string | null;
  action: string | null;
  createdAt: string;
}

export interface AuditLogList {
  items: AuditLogEntry[];
  total: number;
  page: number;
  pageSize: number;
}

export type BackupSource = 'local' | 'drive';

export interface BackupItem {
  id: string;
  size: number;
  createdAt: string;
  hasChecksum: boolean;
  sources: BackupSource[];
}

export interface BackupSettings {
  enabled: boolean;
  hour: number;
}

export interface BackupStatus {
  backupDir: string;
  driveDir: string;
  driveEnabled: boolean;
  driveAvailable: boolean;
  keepLocal: number;
  keepDrive: number;
  timeZone: string;
  auto: BackupSettings;
  lastRun: {
    id: string;
    size: number;
    createdAt: string;
    objects: number;
    sources: BackupSource[];
  } | null;
  count: number;
  totalSize: number;
}

export interface AdminUserDetail {
  user: Omit<
    AdminUserSummary,
    'counts' | 'subscription' | 'totalPaidToman' | 'subscriptionActive'
  > & {
    counts: AdminUserCounts & {
      subscriptions: number;
      reviews: number;
      notifications: number;
      usageRecords: number;
      refreshSessions: number;
      assetInquiries: number;
    };
  };
  stats: {
    businesses: number;
    publishedBusinesses: number;
    activeBoosts: number;
    subscriptions: number;
    payments: number;
    paidPayments: number;
    totalPaidToman: number;
    invoices: number;
    tickets: number;
    openTickets: number;
    reviews: number;
    notifications: number;
    unreadNotifications: number;
    usageRecords: number;
    sessions: number;
    verificationRequests: number;
    inquiryResults: number;
    assetInquiries: number;
    walletBalanceToman: number;
    phones: number;
    bankCards: number;
    lastLoginAt: string | null;
  };
  businesses: {
    id: string;
    name: string;
    slug: string;
    status: 'DRAFT' | 'PUBLISHED' | 'SUSPENDED';
    publishedAt: string | null;
    createdAt: string;
    updatedAt: string;
    city: { name: string } | null;
    category: { name: string } | null;
    _count: { media: number; reviews: number; boosts: number };
  }[];
  subscriptions: {
    id: string;
    status: 'TRIALING' | 'ACTIVE' | 'PAST_DUE' | 'CANCELED' | 'EXPIRED';
    interval: PlanInterval;
    priceToman: number;
    currentPeriodStart: string;
    currentPeriodEnd: string;
    cancelAtPeriodEnd: boolean;
    createdAt: string;
    plan: { id: string; code: string; name: string };
  }[];
  payments: {
    id: string;
    purpose: PaymentPurpose;
    status: 'PENDING' | 'PAID' | 'FAILED' | 'CANCELED';
    amountToman: number;
    paidAt: string | null;
    createdAt: string;
    failureReason: string | null;
    plan: { name: string } | null;
    invoice: { id: string; number: string; status: InvoiceStatus } | null;
  }[];
  invoices: {
    id: string;
    number: string;
    status: InvoiceStatus;
    purpose: PaymentPurpose;
    title: string;
    totalToman: number;
    issuedAt: string;
  }[];
  tickets: {
    id: string;
    subject: string;
    status: TicketStatus;
    priority: TicketPriority;
    category: string;
    lastMessageAt: string;
    createdAt: string;
    _count: { messages: number };
  }[];
  reviews: {
    id: string;
    rating: number;
    comment: string | null;
    status: 'PENDING' | 'PUBLISHED' | 'REJECTED';
    createdAt: string;
    business: { id: string; name: string; slug: string };
  }[];
  chat: {
    id: string;
    lastMessageAt: string;
    lastMessagePreview: string | null;
    createdAt: string;
    _count: { messages: number };
  } | null;
  usage: { metric: string; quantity: number }[];
  sessions: {
    id: string;
    userAgent: string | null;
    ip: string | null;
    createdAt: string;
    expiresAt: string;
    revokedAt: string | null;
  }[];
  notifications: {
    id: string;
    type: string;
    title: string;
    readAt: string | null;
    createdAt: string;
  }[];
  verificationRequests: {
    id: string;
    type: VerificationType;
    status: VerificationStatus;
    totalToman: number;
    createdAt: string;
    updatedAt: string;
    steps: {
      id: string;
      status: VerificationStepStatus;
      failureKind: 'TECHNICAL' | 'REJECTED' | null;
      error: string | null;
      priceToman: number;
      input: Record<string, unknown> | null;
      result: unknown;
      inquiryService: { title: string; provider: InquiryProvider; code: string };
    }[];
  }[];
  inquiryResults: {
    id: string;
    provider: InquiryProvider;
    code: string;
    input: Record<string, unknown>;
    result: unknown;
    success: boolean;
    failureKind: 'TECHNICAL' | 'REJECTED' | null;
    attempt: number;
    error: string | null;
    createdAt: string;
    inquiryService: { title: string };
  }[];
  assetInquiries: {
    id: string;
    kind: 'PHONE' | 'BANK_CARD';
    status: 'AWAITING_PAYMENT' | 'PAID' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
    phone: string | null;
    cardNumber: string | null;
    priceToman: number;
    input: Record<string, unknown> | null;
    result: unknown;
    error: string | null;
    createdAt: string;
    updatedAt: string;
    payment: {
      id: string;
      status: 'PENDING' | 'PAID' | 'FAILED' | 'CANCELED';
      amountToman: number;
      paidAt: string | null;
    } | null;
  }[];
  wallet: {
    balanceToman: number;
    updatedAt: string | null;
    transactions: {
      id: string;
      type: WalletTransactionType;
      amountToman: number;
      balanceAfterToman: number;
      description: string | null;
      paymentId: string | null;
      referenceType: string | null;
      referenceId: string | null;
      createdAt: string;
    }[];
  };
  phones: {
    id: string;
    phone: string;
    label: string | null;
    verifiedAt: string;
    createdAt: string;
  }[];
  bankCards: {
    id: string;
    cardNumber: string;
    bankName: string | null;
    holderName: string | null;
    sheba: string | null;
    verifiedAt: string;
    createdAt: string;
  }[];
}

export interface AdminBusinessSummary {
  id: string;
  name: string;
  slug: string;
  status: BusinessStatus;
  publishedAt: string | null;
  reviewNote: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
  owner: { id: string; displayName: string | null; phone: string | null; email: string | null };
  city: { name: string } | null;
  category: { name: string } | null;
  hasCard: boolean;
  hasBioLink: boolean;
  hasProfile: boolean;
  mediaCount: number;
  reviewCount: number;
}

export interface AdminBusinessList {
  items: AdminBusinessSummary[];
  total: number;
  page: number;
  pageSize: number;
  pendingCount: number;
}

export interface AdminBusinessDetail extends BusinessDetail {
  owner: {
    id: string;
    displayName: string | null;
    phone: string | null;
    email: string | null;
    wallet: { balanceToman: number } | null;
    phones: {
      id: string;
      phone: string;
      label: string | null;
      verifiedAt: string;
    }[];
    bankCards: {
      id: string;
      cardNumber: string;
      bankName: string | null;
      holderName: string | null;
      sheba: string | null;
      verifiedAt: string;
    }[];
  };
}

export interface BoostSettings {
  ladder: { priceToman: number; durationDays: number };
  top: { pricePerDayToman: number; maxDays: number };
}

export interface ActiveBoost {
  id: string;
  type: 'LADDER' | 'TOP_POSITION';
  days: number;
  priceToman: number;
  startsAt: string;
  endsAt: string;
  city?: { slug: string; name: string } | null;
  category?: { slug: string; name: string } | null;
  businessId?: string;
  business?: { name: string; slug: string };
}

export interface BoostOptions {
  settings: BoostSettings;
  business: {
    id: string;
    name: string;
    slug: string;
    status: BusinessStatus;
    city: { slug: string; name: string } | null;
    category: { slug: string; name: string } | null;
  };
  active: ActiveBoost[];
}

export interface AnalyticsMetricTotals {
  CARD_VIEW: number;
  BIOLINK_VIEW: number;
  PROFILE_VIEW: number;
  CONTACT_CLICK: number;
  total: number;
  likes: number;
  saves: number;
}

export interface InteractionStatus {
  liked: boolean;
  saved: boolean;
}

export interface BusinessAnalytics {
  id: string;
  name: string;
  slug: string;
  status: BusinessStatus;
  totals: AnalyticsMetricTotals;
  last30Days: AnalyticsMetricTotals;
  activeBoosts: { type: 'LADDER' | 'TOP_POSITION'; endsAt: string }[];
}

export interface AnalyticsOverview {
  businesses: BusinessAnalytics[];
  totals: AnalyticsMetricTotals;
  last30Days: AnalyticsMetricTotals;
}

export interface AdminSetting {
  key: string;
  value: unknown;
  updatedAt: string;
}

export type TicketStatus = 'OPEN' | 'PENDING' | 'RESOLVED' | 'CLOSED';
export type TicketPriority = 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';
export type TicketCategory = 'GENERAL' | 'ACCOUNT' | 'BILLING' | 'TECHNICAL' | 'CONTENT' | 'OTHER';

export interface TicketMessage {
  id: string;
  body: string;
  authorRole: 'USER' | 'ADMIN';
  isInternal?: boolean;
  createdAt: string;
  author?: { id?: string; displayName: string | null } | null;
}

export interface TicketLastMessage {
  body: string;
  authorRole: 'USER' | 'ADMIN';
  createdAt: string;
}

export interface TicketSummary {
  id: string;
  subject: string;
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  lastMessageAt: string;
  createdAt: string;
  messageCount: number;
  lastMessage: TicketLastMessage | null;
  user?: {
    id: string;
    displayName: string | null;
    phone: string | null;
    email: string | null;
  };
  assignedTo?: { id: string; displayName: string | null } | null;
}

export interface TicketList {
  items: TicketSummary[];
  counts: Record<TicketStatus, number>;
  total?: number;
  page?: number;
  limit?: number;
  totalPages?: number;
}

export interface TicketDetail {
  id: string;
  subject: string;
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  createdAt: string;
  updatedAt: string;
  closedAt: string | null;
  messages: TicketMessage[];
  user?: {
    id: string;
    displayName: string | null;
    phone: string | null;
    email: string | null;
    createdAt: string;
  };
  assignedTo?: { id: string; displayName: string | null } | null;
}

export interface TicketInput {
  subject: string;
  message: string;
  category?: TicketCategory;
  priority?: TicketPriority;
}

export interface NotificationItem {
  id: string;
  type:
    | 'TICKET_CREATED'
    | 'TICKET_REPLY'
    | 'TICKET_STATUS_CHANGED'
    | 'REVIEW_MODERATED'
    | 'BUSINESS_SUBMITTED'
    | 'BUSINESS_APPROVED'
    | 'BUSINESS_REJECTED'
    | 'BUSINESS_SUSPENDED'
    | 'PAYMENT_SUCCEEDED'
    | 'PAYMENT_FAILED'
    | 'INVOICE_ISSUED'
    | 'SUBSCRIPTION_CHANGED'
    | 'ACCOUNT_UPDATED'
    | 'BOOST_ACTIVATED'
    | 'CHAT_MESSAGE'
    | 'SYSTEM';
  title: string;
  body: string | null;
  link: string | null;
  read: boolean;
  createdAt: string;
}

export interface NotificationList {
  items: NotificationItem[];
  unreadCount: number;
}

export interface AdminAssignee {
  id: string;
  displayName: string | null;
  email: string | null;
}

export type ChatSenderRole = 'USER' | 'ADMIN' | 'SYSTEM';
export type ChatConversationStatus = 'OPEN' | 'CLOSED';

export interface ChatMessage {
  id: string;
  conversationId?: string;
  body: string;
  senderRole: ChatSenderRole;
  createdAt: string;
  sender?: { id: string; displayName: string | null } | null;
}

export interface ChatConversation {
  id: string;
  createdAt: string;
  lastMessageAt: string;
  lastMessagePreview: string | null;
  userLastReadAt: string | null;
  adminLastReadAt: string | null;
  status: ChatConversationStatus;
  closedAt: string | null;
  messages: ChatMessage[];
}

export interface ChatConversationSummary {
  id: string;
  status: ChatConversationStatus;
  createdAt: string;
  closedAt: string | null;
  lastMessageAt: string;
  lastMessagePreview: string | null;
  messageCount: number;
  lastMessage: ChatMessage | null;
}

export interface ChatConversationList {
  items: ChatConversationSummary[];
}

export interface ChatStatus {
  online: boolean;
  unreadCount: number;
}

export interface AdminChatSummary {
  id: string;
  user: { id: string; displayName: string | null; phone: string | null; email: string | null };
  lastMessage: ChatMessage | null;
  lastMessagePreview: string | null;
  lastMessageAt: string;
  createdAt: string;
  unreadCount: number;
  online: boolean;
  status: ChatConversationStatus;
  closedAt: string | null;
}

export interface AdminChatList {
  items: AdminChatSummary[];
  totalUnread: number;
  waiting: number;
  online: boolean;
}

export interface AdminChatConversation {
  id: string;
  user: {
    id: string;
    displayName: string | null;
    phone: string | null;
    email: string | null;
    createdAt: string;
  };
  lastMessageAt: string;
  createdAt: string;
  userLastReadAt: string | null;
  adminLastReadAt: string | null;
  online: boolean;
  status: ChatConversationStatus;
  closedAt: string | null;
  messages: ChatMessage[];
}

export interface ChatStreamEvent {
  type: 'message' | 'read' | 'typing' | 'presence' | 'status' | 'ping';
  audience?: 'conversation' | 'admins' | 'users';
  userId?: string;
  conversationId?: string;
  payload?: unknown;
}

export type VerificationType = 'WHITE_TICK' | 'BLUE_TICK';
export type VerificationStatus =
  'DRAFT' | 'AWAITING_PAYMENT' | 'PAID' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
export type VerificationStepStatus = 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'SKIPPED';
export type InquiryProvider = 'API_IR' | 'ZOHAL';

export interface InquiryFieldOption {
  value: string;
  label: string;
}

export interface InquiryField {
  key: string;
  label: string;
  type:
    | 'text'
    | 'number'
    | 'nationalId'
    | 'mobile'
    | 'phone'
    | 'date'
    | 'iban'
    | 'card'
    | 'email'
    | 'boolean'
    | 'select';
  required: boolean;
  placeholder?: string;
  options?: InquiryFieldOption[];
}

export interface InquiryServiceSummary {
  id: string;
  provider: InquiryProvider;
  code: string;
  title: string;
  description: string | null;
  fields: InquiryField[];
  priceToman: number;
}

export interface VerificationCatalogStep {
  sortOrder: number;
  service: InquiryServiceSummary;
}

export interface VerificationCatalogConfig {
  type: VerificationType;
  title: string;
  description: string | null;
  maxRetries: number;
  steps: VerificationCatalogStep[];
}

export interface VerificationCatalog {
  services: InquiryServiceSummary[];
  configs: VerificationCatalogConfig[];
}

export interface VerificationStep {
  id: string;
  sortOrder: number;
  status: VerificationStepStatus;
  failureKind: 'TECHNICAL' | 'REJECTED' | null;
  input: Record<string, unknown> | null;
  error: string | null;
  priceToman: number;
  startedAt: string | null;
  completedAt: string | null;
  service: InquiryServiceSummary;
}

export interface VerificationRequest {
  id: string;
  type: VerificationType;
  typeLabel: string;
  status: VerificationStatus;
  totalToman: number;
  maxRetries: number;
  attemptCount: number;
  retriesUsed: number;
  retriesRemaining: number;
  retryLimitReached: boolean;
  retry: { kind: 'FREE' | 'PAID'; amountToman: number } | null;
  ticketDraft: { subject: string; message: string; category: TicketCategory } | null;
  createdAt: string;
  updatedAt: string;
  steps: VerificationStep[];
}

export interface InquiryResultItem {
  id: string;
  title: string;
  provider: InquiryProvider;
  code: string;
  input: Record<string, unknown>;
  result: unknown;
  success: boolean;
  failureKind: 'TECHNICAL' | 'REJECTED' | null;
  attempt: number;
  error: string | null;
  createdAt: string;
}

export interface InquiryProfile {
  firstName: string | null;
  lastName: string | null;
  fullName: string | null;
  fatherName: string | null;
  nationalCode: string | null;
  birthDate: string | null;
  gender: 'male' | 'female' | null;
  genderLabel: string | null;
  alive: boolean | null;
  matched: boolean | null;
  provider: InquiryProvider;
  sourceTitle: string;
  sourceCode: string;
  updatedAt: string;
}

export interface UserPhoneRecord {
  id: string;
  phone: string;
  label: string | null;
  verifiedAt: string;
  createdAt: string;
}

export interface UserBankCardRecord {
  id: string;
  cardNumber: string;
  bankName: string | null;
  holderName: string | null;
  sheba: string | null;
  verifiedAt: string;
  createdAt: string;
}

export interface AccountAssets {
  phones: UserPhoneRecord[];
  bankCards: UserBankCardRecord[];
  identity: InquiryProfile | null;
}

export type AssetInquiryKind = 'PHONE' | 'BANK_CARD';
export type AssetInquiryStatus =
  'AWAITING_PAYMENT' | 'PAID' | 'PROCESSING' | 'COMPLETED' | 'FAILED';

export interface AssetInquiryRecord {
  id: string;
  kind: AssetInquiryKind;
  status: AssetInquiryStatus;
  phone: string | null;
  cardNumber: string | null;
  priceToman: number;
  error: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AccountAssetPrices {
  phone: number | null;
  bankCard: number | null;
}

export interface AdminInquiryResult {
  id: string;
  user: {
    id: string;
    displayName: string | null;
    phone: string | null;
    email: string | null;
  };
  title: string;
  provider: InquiryProvider;
  code: string;
  input: Record<string, unknown>;
  result: unknown;
  success: boolean;
  failureKind: 'TECHNICAL' | 'REJECTED' | null;
  attempt: number;
  error: string | null;
  createdAt: string;
}

export interface AdminInquiryService extends InquiryServiceSummary {
  isActive: boolean;
  productCode: string | null;
  syncedAt: string | null;
  needsSync: boolean;
}

export interface AdminVerificationConfig {
  type: VerificationType;
  title: string;
  description: string | null;
  isActive: boolean;
  maxRetries: number;
  steps: {
    id: string;
    sortOrder: number;
    inquiryServiceId: string;
    service: InquiryServiceSummary;
  }[];
}

export interface InquirySyncItem {
  id: string;
  title: string;
  action: 'created' | 'updated' | 'failed';
  productCode: string | null;
  message?: string;
}

export interface InquirySyncResult {
  configured: boolean;
  created: number;
  updated: number;
  failed: number;
  items: InquirySyncItem[];
}
