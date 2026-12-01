/**
 * Config.gs
 * Central configuration, schema definitions, enums, script properties, and response helpers
 * for Unused Space Marketplace.
 */

const APP_CONFIG = Object.freeze({
  APP_NAME: 'Unused Space Marketplace',
  API_VERSION: '1.0.0',
  SESSION_TTL_HOURS: 24 * 7, // 7 days
  OTP_TTL_MINUTES: 15,
  PBKDF_ITERATIONS: 1000,
  MAX_UPLOAD_BYTES: 2621440, // 2.5 MB
  ALLOWED_IMAGE_MIMES: ['image/jpeg', 'image/png', 'image/webp'],
  ALLOWED_DOC_MIMES: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
  DAILY_EMAIL_SAFETY_CAP: 85, // Buffer below consumer Gmail 100/day limit
  HOST_DECISION_EXPIRY_HOURS: 48,
  BACKUP_RETENTION_DAYS: 30,
  CACHE_TTL_SECONDS: 120,
  GEMINI_MODEL: 'gemini-2.5-flash'
});

const PROP_KEYS = Object.freeze({
  SPREADSHEET_ID: 'MASTER_SPREADSHEET_ID',
  DRIVE_ROOT_FOLDER_ID: 'DRIVE_ROOT_FOLDER_ID',
  PEPPER_SECRET: 'PEPPER_SECRET',
  GEMINI_API_KEY: 'GEMINI_API_KEY',
  INITIAL_ADMIN_EMAIL: 'INITIAL_ADMIN_EMAIL'
});

const SHEETS = Object.freeze({
  USERS: 'Users',
  SESSIONS: 'Sessions',
  SPACES: 'Spaces',
  SPACE_BLACKOUTS: 'SpaceBlackouts',
  BOOKINGS: 'Bookings',
  TRANSACTIONS: 'Transactions',
  REVIEWS: 'Reviews',
  REFERRALS: 'Referrals',
  SUPPORT_TICKETS: 'SupportTickets',
  NOTIFICATIONS: 'Notifications',
  AUDIT_LOGS: 'AuditLogs',
  ERROR_LOGS: 'ErrorLogs',
  SYSTEM_SETTINGS: 'SystemSettings'
});

const SHEET_HEADERS = Object.freeze({
  Users: [
    'userId', 'email', 'passwordHash', 'salt', 'fullName', 'phone', 'role',
    'kycStatus', 'kycDocDriveId', 'referralCode', 'referredBy',
    'otpHash', 'otpExpiresAt', 'emailVerified', 'status', 'createdAt', 'updatedAt'
  ],
  Sessions: [
    'sessionId', 'userId', 'tokenHash', 'role', 'expiresAt', 'createdAt', 'userAgentHash'
  ],
  Spaces: [
    'spaceId', 'hostId', 'title', 'spaceType', 'description', 'city', 'area',
    'fullAddress', 'areaSqFt', 'ceilingHeightFt', 'pricePerDay', 'pricePerWeek',
    'pricePerMonth', 'securityDeposit', 'minDurationDays', 'amenitiesJson',
    'accessHours', 'imageDriveIdsJson', 'ownershipDocDriveId', 'approvalStatus',
    'isAvailable', 'ratingAvg', 'reviewCount', 'createdAt', 'updatedAt'
  ],
  SpaceBlackouts: [
    'blackoutId', 'spaceId', 'startDate', 'endDate', 'reason', 'createdAt'
  ],
  Bookings: [
    'bookingId', 'spaceId', 'renterId', 'hostId', 'bookingType', 'durationUnit',
    'durationCount', 'startDate', 'endDate', 'inspectionRequested',
    'inspectionDateTime', 'calendarEventId', 'storagePurpose', 'baseSubtotal',
    'renterFeePct', 'renterFeeAmount', 'hostCommissionPct', 'hostCommissionAmount',
    'securityDeposit', 'totalRenterPayable', 'hostNetPayout',
    'platformTotalCommission', 'status', 'paymentReference', 'paymentProofDriveId',
    'hostDecisionAt', 'lastReminderSent', 'createdAt', 'updatedAt'
  ],
  Transactions: [
    'txnId', 'bookingId', 'renterId', 'hostId', 'grossAmount',
    'platformCommission', 'hostPayoutAmount', 'securityDepositHeld',
    'paymentMethodNote', 'verificationStatus', 'verifiedByAdminId', 'verifiedAt',
    'hostPayoutStatus', 'hostPayoutRef', 'hostPayoutAt', 'createdAt'
  ],
  Reviews: [
    'reviewId', 'bookingId', 'spaceId', 'renterId', 'rating', 'comment', 'status', 'createdAt'
  ],
  Referrals: [
    'referralId', 'referrerUserId', 'referredUserId', 'referralCode',
    'qualifyingBookingId', 'rewardAmount', 'status', 'createdAt', 'updatedAt'
  ],
  SupportTickets: [
    'ticketId', 'userId', 'name', 'email', 'category', 'bookingId', 'subject',
    'message', 'aiCategorySuggestion', 'status', 'adminNotes', 'createdAt', 'updatedAt'
  ],
  Notifications: [
    'notificationId', 'userId', 'title', 'message', 'type', 'relatedEntityId',
    'isRead', 'createdAt'
  ],
  AuditLogs: [
    'logId', 'actorUserId', 'actorRole', 'action', 'entityType', 'entityId',
    'detailsJson', 'timestamp'
  ],
  ErrorLogs: [
    'errorId', 'sourceFunction', 'errorMessage', 'contextJson', 'resolved', 'timestamp'
  ],
  SystemSettings: [
    'settingKey', 'settingValue', 'description', 'updatedBy', 'updatedAt'
  ]
});

const ROLES = Object.freeze({
  RENTER: 'RENTER',
  HOST: 'HOST',
  BOTH: 'BOTH',
  OPS: 'OPS',
  ADMIN: 'ADMIN'
});

const KYC_STATUS = Object.freeze({
  UNVERIFIED: 'UNVERIFIED',
  PENDING: 'PENDING',
  VERIFIED: 'VERIFIED',
  REJECTED: 'REJECTED'
});

const USER_STATUS = Object.freeze({
  ACTIVE: 'ACTIVE',
  SUSPENDED: 'SUSPENDED'
});

const SPACE_TYPES = Object.freeze({
  GODOWN: 'GODOWN',
  GARAGE: 'GARAGE',
  SHOP_STORAGE: 'SHOP_STORAGE',
  WAREHOUSE: 'WAREHOUSE',
  COMMERCIAL_VACANT: 'COMMERCIAL_VACANT'
});

const SPACE_APPROVAL = Object.freeze({
  PENDING_REVIEW: 'PENDING_REVIEW',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  SUSPENDED: 'SUSPENDED'
});

const BOOKING_TYPES = Object.freeze({
  TEMPORARY: 'TEMPORARY',
  RECURRING: 'RECURRING'
});

const DURATION_UNITS = Object.freeze({
  DAY: 'DAY',
  WEEK: 'WEEK',
  MONTH: 'MONTH'
});

const BOOKING_STATUS = Object.freeze({
  INSPECTION_PENDING: 'INSPECTION_PENDING',
  PENDING_HOST: 'PENDING_HOST',
  APPROVED_AWAITING_PAYMENT: 'APPROVED_AWAITING_PAYMENT',
  PAYMENT_SUBMITTED: 'PAYMENT_SUBMITTED',
  CONFIRMED_ACTIVE: 'CONFIRMED_ACTIVE',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
  REJECTED: 'REJECTED',
  EXPIRED: 'EXPIRED',
  DISPUTED: 'DISPUTED'
});

const VERIFICATION_STATUS = Object.freeze({
  PENDING: 'PENDING',
  VERIFIED: 'VERIFIED',
  REJECTED: 'REJECTED'
});

const PAYOUT_STATUS = Object.freeze({
  UNPAID: 'UNPAID',
  SCHEDULED: 'SCHEDULED',
  SETTLED: 'SETTLED'
});

const REFERRAL_STATUS = Object.freeze({
  REGISTERED: 'REGISTERED',
  QUALIFIED: 'QUALIFIED',
  REWARD_APPROVED: 'REWARD_APPROVED',
  REWARD_PAID: 'REWARD_PAID'
});

const TICKET_CATEGORIES = Object.freeze({
  GENERAL: 'GENERAL',
  BOOKING: 'BOOKING',
  PAYMENT: 'PAYMENT',
  DISPUTE: 'DISPUTE',
  VERIFICATION: 'VERIFICATION'
});

const TICKET_STATUS = Object.freeze({
  OPEN: 'OPEN',
  IN_PROGRESS: 'IN_PROGRESS',
  RESOLVED: 'RESOLVED',
  CLOSED: 'CLOSED'
});

const NOTIFICATION_TYPES = Object.freeze({
  INFO: 'INFO',
  ACTION: 'ACTION',
  SUCCESS: 'SUCCESS',
  WARNING: 'WARNING'
});

const DEFAULT_SETTINGS = [
  ['CURRENCY_CODE', 'INR', '3-letter ISO currency code for pricing and ledger'],
  ['CURRENCY_SYMBOL', '₹', 'Display currency symbol'],
  ['HOST_COMMISSION_PCT', '8', 'Platform commission percentage deducted from host subtotal'],
  ['RENTER_SERVICE_FEE_PCT', '4', 'Platform service fee percentage charged to renter on subtotal'],
  ['REFERRAL_REWARD_AMOUNT', '250', 'Reward credit amount for qualified first-booking referral'],
  ['SUPPORT_EMAIL', 'support@unusedspacemarketplace.local', 'Public customer support email address'],
  ['PAYMENT_INSTRUCTIONS', 'Transfer payable total via Bank Transfer / UPI and upload transaction reference & proof.', 'Instructions shown to renter upon host approval'],
  ['TAX_NOTE', 'Prices exclude applicable local statutory taxes unless stated.', 'Displayed on pricing calculator and booking summaries'],
  ['SOCIAL_LINKEDIN', '', 'Optional LinkedIn page URL'],
  ['SOCIAL_X', '', 'Optional X/Twitter profile URL'],
  ['SOCIAL_INSTAGRAM', '', 'Optional Instagram profile URL'],
  ['SOCIAL_FACEBOOK', '', 'Optional Facebook page URL'],
  ['MAINTENANCE_MODE', 'false', 'If true, temporarily blocks new bookings while keeping admin active']
];

/**
 * Retrieves a Script Property value safely.
 */
function getScriptProp_(key, fallback) {
  const val = PropertiesService.getScriptProperties().getProperty(key);
  return val !== null && val !== undefined && val !== '' ? val : (fallback !== undefined ? fallback : '');
}

/**
 * Sets a Script Property value safely.
 */
function setScriptProp_(key, value) {
  PropertiesService.getScriptProperties().setProperty(key, String(value));
}

/**
 * Returns or generates a persistent script-level pepper secret for password hashing.
 */
function getOrCreatePepperSecret_() {
  let pepper = getScriptProp_(PROP_KEYS.PEPPER_SECRET, '');
  if (!pepper) {
    pepper = Utilities.getUuid() + '-' + Utilities.getUuid();
    setScriptProp_(PROP_KEYS.PEPPER_SECRET, pepper);
  }
  return pepper;
}

/**
 * Returns current UTC ISO-8601 timestamp string.
 */
function nowIso_() {
  return new Date().toISOString();
}

/**
 * Generates deterministic-prefix unique identifier (e.g., USR_..., SPC_..., BKG_...).
 */
function generateId_(prefix) {
  const raw = Utilities.getUuid().replace(/-/g, '').substring(0, 12).toUpperCase();
  return prefix + '_' + raw;
}

/**
 * Safely parses JSON without throwing.
 */
function safeJsonParse_(str, fallback) {
  if (str === null || str === undefined || str === '') return fallback;
  if (typeof str === 'object') return str;
  try {
    return JSON.parse(str);
  } catch (err) {
    return fallback;
  }
}

/**
 * Builds a standardised success JSON response for GAS Web App.
 */
function okResponse_(data, meta) {
  const payload = {
    ok: true,
    data: data !== undefined ? data : null,
    meta: Object.assign({ timestamp: nowIso_(), version: APP_CONFIG.API_VERSION }, meta || {})
  };
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Builds a standardised error JSON response for GAS Web App.
 */
function errorResponse_(code, message, details) {
  const payload = {
    ok: false,
    error: {
      code: code || 'INTERNAL_ERROR',
      message: message || 'An unexpected error occurred.',
      details: details || null
    },
    meta: { timestamp: nowIso_(), version: APP_CONFIG.API_VERSION }
  };
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}
