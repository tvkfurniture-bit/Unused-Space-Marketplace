export type UserRole = 'RENTER' | 'HOST' | 'BOTH' | 'OPS' | 'ADMIN';
export type KycStatus = 'UNVERIFIED' | 'PENDING' | 'VERIFIED' | 'REJECTED';
export type UserStatus = 'ACTIVE' | 'SUSPENDED';

export type SpaceType =
  | 'GODOWN'
  | 'GARAGE'
  | 'SHOP_STORAGE'
  | 'WAREHOUSE'
  | 'COMMERCIAL_VACANT';

export type SpaceApprovalStatus =
  | 'PENDING_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'SUSPENDED';

export type BookingType = 'TEMPORARY' | 'RECURRING';
export type DurationUnit = 'DAY' | 'WEEK' | 'MONTH';

export type BookingStatus =
  | 'INSPECTION_PENDING'
  | 'PENDING_HOST'
  | 'APPROVED_AWAITING_PAYMENT'
  | 'PAYMENT_SUBMITTED'
  | 'CONFIRMED_ACTIVE'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'REJECTED'
  | 'EXPIRED'
  | 'DISPUTED';

export type VerificationStatus = 'PENDING' | 'VERIFIED' | 'REJECTED';
export type PayoutStatus = 'UNPAID' | 'SCHEDULED' | 'SETTLED';
export type ReferralStatus =
  | 'REGISTERED'
  | 'QUALIFIED'
  | 'REWARD_APPROVED'
  | 'REWARD_PAID';

export type TicketCategory =
  | 'GENERAL'
  | 'BOOKING'
  | 'PAYMENT'
  | 'DISPUTE'
  | 'VERIFICATION';

export type TicketStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
export type NotificationType = 'INFO' | 'ACTION' | 'SUCCESS' | 'WARNING';

export interface ApiEnvelope<T> {
  ok: boolean;
  data: T;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
  meta?: {
    timestamp: string;
    version: string;
  };
}

export interface PublicConfig {
  appName: string;
  currencyCode: string;
  currencySymbol: string;
  hostCommissionPct: number;
  renterServiceFeePct: number;
  referralRewardAmount: number;
  supportEmail: string;
  paymentInstructions: string;
  taxNote: string;
  maintenanceMode: boolean;
  socialLinks: {
    linkedin: string;
    x: string;
    instagram: string;
    facebook: string;
  };
  aiConfigured: boolean;
}

export interface UserProfile {
  userId: string;
  email: string;
  fullName: string;
  phone: string;
  role: UserRole;
  kycStatus: KycStatus;
  kycDocDriveId: string;
  referralCode: string;
  referredBy: string;
  emailVerified: boolean;
  status: UserStatus;
  createdAt: string;
  updatedAt: string;
}

export interface SpaceImage {
  driveFileId: string;
  url: string;
}

export interface SpaceBlackout {
  blackoutId?: string;
  spaceId?: string;
  startDate: string;
  endDate: string;
  reason?: string;
}

export interface SpaceReview {
  reviewId: string;
  rating: number;
  comment: string;
  reviewerName: string;
  createdAt: string;
}

export interface SpaceListing {
  spaceId: string;
  hostId: string;
  title: string;
  spaceType: SpaceType;
  description: string;
  city: string;
  area: string;
  fullAddress: string;
  areaSqFt: number;
  ceilingHeightFt: number;
  pricePerDay: number;
  pricePerWeek: number;
  pricePerMonth: number;
  securityDeposit: number;
  minDurationDays: number;
  amenities: string[];
  accessHours: string;
  images: SpaceImage[];
  imageDriveIds: string[];
  ownershipDocDriveId?: string;
  approvalStatus: SpaceApprovalStatus;
  isAvailable: boolean;
  ratingAvg: number;
  reviewCount: number;
  hostVerified?: boolean;
  hostSummary?: {
    firstName: string;
    kycVerified: boolean;
    memberSince: string;
  } | null;
  reviews?: SpaceReview[];
  blackouts?: SpaceBlackout[];
  createdAt: string;
  updatedAt: string;
}

export interface PricingCalculation {
  unitRate: number;
  durationUnit: DurationUnit;
  durationCount: number;
  baseSubtotal: number;
  renterFeePct: number;
  renterFeeAmount: number;
  hostCommissionPct: number;
  hostCommissionAmount: number;
  securityDeposit: number;
  totalRenterPayable: number;
  hostNetPayout: number;
  platformTotalCommission: number;
}

export interface BookingRecord {
  bookingId: string;
  spaceId: string;
  renterId: string;
  hostId: string;
  bookingType: BookingType;
  durationUnit: DurationUnit;
  durationCount: number;
  startDate: string;
  endDate: string;
  inspectionRequested: boolean;
  inspectionDateTime: string;
  calendarEventId: string;
  storagePurpose: string;
  baseSubtotal: number;
  renterFeePct: number;
  renterFeeAmount: number;
  hostCommissionPct: number;
  hostCommissionAmount: number;
  securityDeposit: number;
  totalRenterPayable: number;
  hostNetPayout: number;
  platformTotalCommission: number;
  status: BookingStatus;
  paymentReference: string;
  paymentProofDriveId: string;
  hostDecisionAt: string;
  lastReminderSent: string;
  createdAt: string;
  updatedAt: string;
  perspective?: 'RENTER' | 'HOST';
  spaceTitle?: string;
  spaceLocation?: string;
  counterpartyName?: string;
  counterpartyPhone?: string;
  hasReviewed?: boolean;
}

export interface TransactionRecord {
  txnId: string;
  bookingId: string;
  renterId: string;
  hostId: string;
  grossAmount: number;
  platformCommission: number;
  hostPayoutAmount: number;
  securityDepositHeld: number;
  paymentMethodNote: string;
  verificationStatus: VerificationStatus;
  verifiedByAdminId: string;
  verifiedAt: string;
  hostPayoutStatus: PayoutStatus;
  hostPayoutRef: string;
  hostPayoutAt: string;
  createdAt: string;
}

export interface ReferralItem {
  referralId: string;
  referredFirstName: string;
  rewardAmount: number;
  status: ReferralStatus;
  createdAt: string;
}

export interface AdminReferralRow {
  referralId: string;
  referrerUserId: string;
  referredUserId: string;
  referralCode: string;
  qualifyingBookingId: string;
  rewardAmount: number;
  status: ReferralStatus;
  createdAt: string;
  updatedAt: string;
}

export interface SupportTicket {
  ticketId: string;
  userId: string;
  name: string;
  email: string;
  category: TicketCategory;
  bookingId: string;
  subject: string;
  message: string;
  aiCategorySuggestion: string;
  status: TicketStatus;
  adminNotes: string;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationItem {
  notificationId: string;
  userId: string;
  title: string;
  message: string;
  type: NotificationType;
  relatedEntityId: string;
  isRead: boolean | string;
  createdAt: string;
}

export interface AuditLogRow {
  logId: string;
  actorUserId: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  detailsJson: string;
  timestamp: string;
}

export interface ErrorLogRow {
  errorId: string;
  sourceFunction: string;
  errorMessage: string;
  contextJson: string;
  resolved: boolean | string;
  timestamp: string;
}

export interface AdminDashboardPayload {
  metrics: {
    totalUsers: number;
    pendingKyc: number;
    totalSpaces: number;
    pendingSpaces: number;
    approvedSpaces: number;
    totalBookings: number;
    activeBookings: number;
    pendingPayments: number;
    openTickets: number;
    verifiedGmv: number;
    earnedCommission: number;
    unsettledHostPayouts: number;
    remainingEmailQuota: number;
  };
  users: UserProfile[];
  spaces: SpaceListing[];
  bookings: BookingRecord[];
  transactions: TransactionRecord[];
  tickets: SupportTicket[];
  referrals: AdminReferralRow[];
  auditLogs: AuditLogRow[];
  errorLogs: ErrorLogRow[];
}
