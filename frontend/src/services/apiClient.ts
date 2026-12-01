import { GAS_API_URL } from '../config/appConfig';
import {
  AdminDashboardPayload,
  ApiEnvelope,
  BookingRecord,
  BookingType,
  DurationUnit,
  KycStatus,
  NotificationItem,
  PublicConfig,
  ReferralItem,
  ReferralStatus,
  SpaceApprovalStatus,
  SpaceListing,
  SpaceType,
  SupportTicket,
  TicketCategory,
  TicketStatus,
  TransactionRecord,
  UserProfile,
  UserRole,
  UserStatus
} from '../types/marketplace';

const TOKEN_STORAGE_KEY = 'usm_session_token_v1';

export class ApiError extends Error {
  public readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
  }
}

export function getStoredToken(): string {
  try {
    return sessionStorage.getItem(TOKEN_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredToken(token: string): void {
  try {
    if (token) {
      sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Storage disabled in restricted browser mode
  }
}

export function clearStoredToken(): void {
  setStoredToken('');
}

async function callApi<T>(action: string, payload?: unknown): Promise<T> {
  if (!GAS_API_URL) {
    throw new ApiError(
      'CONFIGURATION_MISSING',
      'Backend API URL is not configured. Set VITE_GAS_API_URL to your deployed Google Apps Script /exec URL.'
    );
  }

  const token = getStoredToken();
  let response: Response;

  try {
    response = await fetch(GAS_API_URL, {
      method: 'POST',
      redirect: 'follow',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8'
      },
      body: JSON.stringify({
        action,
        token: token || undefined,
        payload: payload || {},
        meta: {
          userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : ''
        }
      })
    });
  } catch (networkErr) {
    throw new ApiError(
      'NETWORK_ERROR',
      'Unable to reach the marketplace backend. Please check your connection and try again.'
    );
  }

  const text = await response.text();
  let envelope: ApiEnvelope<T>;

  try {
    envelope = JSON.parse(text) as ApiEnvelope<T>;
  } catch {
    throw new ApiError(
      'INVALID_RESPONSE',
      'Received an unexpected response from the backend service.'
    );
  }

  if (!envelope || !envelope.ok) {
    const code = envelope?.error?.code || 'API_ERROR';
    const message = envelope?.error?.message || 'Request failed.';
    if (code === 'UNAUTHORIZED' && token) {
      clearStoredToken();
    }
    throw new ApiError(code, message);
  }

  return envelope.data;
}

/**
 * Compresses images client-side via Canvas to protect free Drive storage and GAS payload limits.
 * Passes PDFs straight through after checking <= 2.5 MB limit.
 */
export async function prepareUploadFile(
  file: File,
  category: 'SPACE_PHOTO' | 'KYC_DOC' | 'OWNERSHIP_DOC' | 'PAYMENT_PROOF'
): Promise<{
  category: 'SPACE_PHOTO' | 'KYC_DOC' | 'OWNERSHIP_DOC' | 'PAYMENT_PROOF';
  fileName: string;
  mimeType: string;
  base64Data: string;
}> {
  const maxBytes = 2621440; // 2.5 MB
  const isImage = file.type.startsWith('image/');

  if (category === 'SPACE_PHOTO' && !isImage) {
    throw new ApiError('VALIDATION_ERROR', 'Space photos must be JPG, PNG, or WebP images.');
  }

  if (!isImage) {
    if (file.type !== 'application/pdf') {
      throw new ApiError('VALIDATION_ERROR', 'Only images or PDF documents are supported.');
    }
    if (file.size > maxBytes) {
      throw new ApiError('VALIDATION_ERROR', 'PDF file must not exceed 2.5 MB.');
    }
    const base64Data = await readFileAsDataUrl(file);
    return {
      category,
      fileName: file.name,
      mimeType: file.type,
      base64Data
    };
  }

  // Compress/resize image safely via Canvas
  const dataUrl = await readFileAsDataUrl(file);
  const compressed = await compressImageDataUrl(dataUrl, 1280, 0.82);
  return {
    category,
    fileName: file.name.replace(/\.[^.]+$/, '') + '.jpg',
    mimeType: 'image/jpeg',
    base64Data: compressed
  };
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new ApiError('FILE_READ_ERROR', 'Could not read selected file.'));
    reader.readAsDataURL(file);
  });
}

function compressImageDataUrl(dataUrl: string, maxDim: number, quality: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        if (width >= height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => reject(new ApiError('IMAGE_ERROR', 'Invalid image file.'));
    img.src = dataUrl;
  });
}

export const api = {
  public: {
    getConfig: () => callApi<PublicConfig>('getPublicConfig'),
    searchSpaces: (filters: {
      locationKeyword?: string;
      spaceType?: SpaceType | '';
      minSqFt?: number;
      maxPriceMonth?: number;
      amenity?: string;
      durationUnit?: DurationUnit | '';
      sortBy?: string;
      page?: number;
      pageSize?: number;
    }) =>
      callApi<{
        items: SpaceListing[];
        total: number;
        page: number;
        pageSize: number;
        totalPages: number;
      }>('searchSpaces', filters),
    getSpaceDetails: (spaceId: string) =>
      callApi<SpaceListing>('getSpaceDetails', { spaceId }),
    aiParseSearch: (query: string) =>
      callApi<{
        aiPowered: boolean;
        fallbackReason?: string;
        filters: {
          spaceType?: SpaceType | '';
          minSqFt?: number;
          locationKeyword?: string;
          durationUnit?: DurationUnit | '';
        };
      }>('aiParseSearch', { query }),
    submitSupportTicket: (payload: {
      name?: string;
      email?: string;
      category: TicketCategory;
      bookingId?: string;
      subject: string;
      message: string;
    }) => callApi<SupportTicket>('submitSupportTicket', payload)
  },

  auth: {
    register: (payload: {
      email: string;
      password: string;
      fullName: string;
      phone: string;
      role: 'RENTER' | 'HOST' | 'BOTH';
      referralCode?: string;
    }) =>
      callApi<{ user: UserProfile; otpSent: boolean; emailNotice: string }>(
        'register',
        payload
      ),
    verifyEmailOtp: (payload: { email: string; otp: string }) =>
      callApi<{ token: string; expiresAt: string; user: UserProfile }>(
        'verifyEmailOtp',
        payload
      ),
    resendOtp: (email: string) =>
      callApi<{ sent: boolean; message: string }>('resendOtp', { email }),
    login: (payload: {
      email: string;
      password: string;
      requireAdminPortal?: boolean;
    }) =>
      callApi<{ token: string; expiresAt: string; user: UserProfile }>(
        'login',
        payload
      ),
    logout: () => callApi<{ loggedOut: boolean }>('logout'),
    requestPasswordReset: (email: string) =>
      callApi<{ message: string }>('requestPasswordReset', { email }),
    confirmPasswordReset: (payload: {
      email: string;
      otp: string;
      newPassword: string;
    }) => callApi<{ message: string }>('confirmPasswordReset', payload)
  },

  user: {
    getProfile: () => callApi<UserProfile>('getMyProfile'),
    updateProfile: (payload: {
      fullName?: string;
      phone?: string;
      kycDocDriveId?: string;
      upgradeToHost?: boolean;
    }) => callApi<UserProfile>('updateMyProfile', payload),
    getNotifications: () => callApi<NotificationItem[]>('getMyNotifications'),
    markNotificationRead: (notificationId: string) =>
      callApi<NotificationItem>('markNotificationRead', { notificationId }),
    getReferrals: () =>
      callApi<{ referralCode: string; referrals: ReferralItem[] }>('getMyReferrals'),
    getSupportTickets: () => callApi<SupportTicket[]>('getMySupportTickets')
  },

  files: {
    upload: (payload: {
      category: 'SPACE_PHOTO' | 'KYC_DOC' | 'OWNERSHIP_DOC' | 'PAYMENT_PROOF';
      fileName: string;
      mimeType: string;
      base64Data: string;
    }) =>
      callApi<{
        driveFileId: string;
        fileName: string;
        mimeType: string;
        sizeBytes: number;
        thumbnailUrl: string;
      }>('uploadFile', payload),
    getPrivateFile: (driveFileId: string) =>
      callApi<{
        driveFileId: string;
        fileName: string;
        mimeType: string;
        dataUri: string;
      }>('getPrivateFile', { driveFileId })
  },

  host: {
    getMySpaces: () => callApi<SpaceListing[]>('getMySpaces'),
    createSpace: (payload: {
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
      imageDriveIds: string[];
      ownershipDocDriveId: string;
    }) => callApi<SpaceListing>('createSpace', payload),
    updateSpace: (payload: {
      spaceId: string;
      isAvailable?: boolean;
      pricePerDay?: number;
      pricePerWeek?: number;
      pricePerMonth?: number;
      securityDeposit?: number;
      accessHours?: string;
      title?: string;
      description?: string;
      amenities?: string[];
      imageDriveIds?: string[];
    }) => callApi<SpaceListing>('updateSpace', payload),
    addBlackout: (payload: {
      spaceId: string;
      startDate: string;
      endDate: string;
      reason?: string;
    }) => callApi<unknown>('addSpaceBlackout', payload),
    deleteBlackout: (blackoutId: string) =>
      callApi<{ deleted: boolean }>('deleteSpaceBlackout', { blackoutId }),
    aiEnhanceListing: (payload: {
      spaceType: SpaceType;
      city: string;
      area: string;
      areaSqFt: number;
      amenities: string[];
      rawNotes: string;
    }) =>
      callApi<{
        aiPowered: boolean;
        title: string;
        description: string;
        suggestedAmenities: string[];
      }>('aiEnhanceListing', payload)
  },

  bookings: {
    create: (payload: {
      spaceId: string;
      bookingType: BookingType;
      durationUnit: DurationUnit;
      durationCount: number;
      startDate: string;
      inspectionRequested: boolean;
      inspectionDateTime?: string;
      storagePurpose: string;
    }) => callApi<BookingRecord>('createBooking', payload),
    getMyBookings: () => callApi<BookingRecord[]>('getMyBookings'),
    hostRespond: (bookingId: string, decision: 'APPROVE' | 'DECLINE') =>
      callApi<BookingRecord>('hostRespondBooking', { bookingId, decision }),
    submitPaymentProof: (payload: {
      bookingId: string;
      paymentReference: string;
      paymentProofDriveId: string;
    }) => callApi<BookingRecord>('submitPaymentProof', payload),
    cancel: (bookingId: string) =>
      callApi<BookingRecord>('cancelBooking', { bookingId }),
    requestExtension: (payload: {
      bookingId: string;
      durationUnit: DurationUnit;
      durationCount: number;
    }) => callApi<BookingRecord>('requestBookingExtension', payload),
    submitReview: (payload: {
      bookingId: string;
      rating: number;
      comment: string;
    }) => callApi<unknown>('submitReview', payload)
  },

  admin: {
    getDashboard: () => callApi<AdminDashboardPayload>('adminGetDashboard'),
    moderateSpace: (
      spaceId: string,
      approvalStatus: SpaceApprovalStatus,
      reason?: string
    ) => callApi<SpaceListing>('adminModerateSpace', { spaceId, approvalStatus, reason }),
    verifyKyc: (userId: string, kycStatus: KycStatus) =>
      callApi<UserProfile>('adminVerifyKyc', { userId, kycStatus }),
    verifyPayment: (
      bookingId: string,
      decision: 'VERIFY' | 'REJECT',
      note?: string
    ) =>
      callApi<{ booking: BookingRecord; transaction?: TransactionRecord }>(
        'adminVerifyPayment',
        { bookingId, decision, note }
      ),
    completeAndSettle: (payload: {
      bookingId: string;
      markBookingCompleted?: boolean;
      settleHostPayout?: boolean;
      hostPayoutRef?: string;
    }) =>
      callApi<{ booking: BookingRecord; transaction?: TransactionRecord }>(
        'adminCompleteAndSettle',
        payload
      ),
    updateUser: (payload: {
      userId: string;
      status?: UserStatus;
      role?: UserRole;
      emailVerified?: boolean;
    }) => callApi<UserProfile>('adminUpdateUser', payload),
    updateSupportTicket: (payload: {
      ticketId: string;
      status: TicketStatus;
      adminNotes: string;
    }) => callApi<SupportTicket>('adminUpdateSupportTicket', payload),
    approveReferral: (referralId: string, status: ReferralStatus) =>
      callApi<unknown>('adminApproveReferral', { referralId, status }),
    getReports: (fromDate?: string, toDate?: string) =>
      callApi<{
        fromDate: string;
        toDate: string;
        summary: {
          transactionCount: number;
          totalGross: number;
          totalCommission: number;
          totalHostPayouts: number;
          totalSettledPayouts: number;
        };
        transactions: TransactionRecord[];
        csvExport: string;
      }>('adminGetReports', { fromDate, toDate }),
    updateSettings: (settings: Record<string, string>) =>
      callApi<PublicConfig>('adminUpdateSettings', settings),
    resolveError: (errorId: string) =>
      callApi<unknown>('adminResolveError', { errorId }),
    getAiDigest: () =>
      callApi<{
        aiPowered: boolean;
        summary: string;
        recommendations: string[];
      }>('adminGetAiDigest'),
    triageTicket: (ticketId: string) =>
      callApi<{
        aiPowered: boolean;
        category: TicketCategory;
        priority: string;
        draftReply: string;
      }>('adminTriageTicket', { ticketId }),
    runMaintenance: (task: 'HOURLY' | 'DAILY' | 'BACKUP') =>
      callApi<unknown>('adminRunMaintenance', { task })
  }
};
