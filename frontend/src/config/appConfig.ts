import {
  DurationUnit,
  PricingCalculation,
  PublicConfig,
  SpaceListing,
  SpaceType
} from '../types/marketplace';

export const GAS_API_URL: string = (
  import.meta.env.VITE_GAS_API_URL || ''
).trim();

export const APP_DEFAULTS: PublicConfig = {
  appName: 'Unused Space Marketplace',
  currencyCode: 'INR',
  currencySymbol: '₹',
  hostCommissionPct: 8,
  renterServiceFeePct: 4,
  referralRewardAmount: 250,
  supportEmail: '',
  paymentInstructions:
    'Transfer payable total via Bank Transfer / UPI and upload transaction reference & proof.',
  taxNote: 'Prices exclude applicable local statutory taxes unless stated.',
  maintenanceMode: false,
  socialLinks: {
    linkedin: '',
    x: '',
    instagram: '',
    facebook: ''
  },
  aiConfigured: false
};

export const SPACE_TYPE_OPTIONS: Array<{
  value: SpaceType;
  label: string;
  description: string;
}> = [
  {
    value: 'GODOWN',
    label: 'Godown',
    description: 'Bulk commercial & wholesale storage units'
  },
  {
    value: 'GARAGE',
    label: 'Garage',
    description: 'Accessible residential or commercial lockable garages'
  },
  {
    value: 'SHOP_STORAGE',
    label: 'Shop Storage Area',
    description: 'Back-rooms, mezzanines, and upper retail floors'
  },
  {
    value: 'WAREHOUSE',
    label: 'Warehouse',
    description: 'High-clearance bays with loading access'
  },
  {
    value: 'COMMERCIAL_VACANT',
    label: 'Vacant Commercial Space',
    description: 'Idle commercial halls & office storage rooms'
  }
];

export const SPACE_TYPE_LABELS: Record<SpaceType, string> = {
  GODOWN: 'Godown',
  GARAGE: 'Garage',
  SHOP_STORAGE: 'Shop Storage',
  WAREHOUSE: 'Warehouse',
  COMMERCIAL_VACANT: 'Vacant Commercial'
};

export const AMENITY_OPTIONS: string[] = [
  'CCTV Surveillance',
  '24/7 Access',
  'Ground Floor',
  'Loading Dock',
  'Security Guard',
  'Power Backup',
  'Moisture Protected',
  'Fire Extinguisher',
  'Parking / Truck Access'
];

export type BadgeTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

export const STATUS_BADGE_MAP: Record<string, { label: string; tone: BadgeTone }> = {
  APPROVED: { label: 'Approved', tone: 'success' },
  VERIFIED: { label: 'Verified', tone: 'success' },
  CONFIRMED_ACTIVE: { label: 'Confirmed Active', tone: 'success' },
  COMPLETED: { label: 'Completed', tone: 'success' },
  SETTLED: { label: 'Settled', tone: 'success' },
  ACTIVE: { label: 'Active', tone: 'success' },
  RESOLVED: { label: 'Resolved', tone: 'success' },
  REWARD_PAID: { label: 'Reward Paid', tone: 'success' },
  REWARD_APPROVED: { label: 'Reward Approved', tone: 'info' },
  QUALIFIED: { label: 'Qualified', tone: 'info' },

  PENDING_REVIEW: { label: 'Pending Review', tone: 'warning' },
  PENDING_HOST: { label: 'Awaiting Host', tone: 'warning' },
  INSPECTION_PENDING: { label: 'Inspection Pending', tone: 'info' },
  APPROVED_AWAITING_PAYMENT: { label: 'Awaiting Payment', tone: 'info' },
  PAYMENT_SUBMITTED: { label: 'Payment Submitted', tone: 'warning' },
  PENDING: { label: 'Pending', tone: 'warning' },
  UNPAID: { label: 'Unpaid', tone: 'warning' },
  SCHEDULED: { label: 'Scheduled', tone: 'info' },
  OPEN: { label: 'Open', tone: 'warning' },
  IN_PROGRESS: { label: 'In Progress', tone: 'info' },
  REGISTERED: { label: 'Registered', tone: 'neutral' },

  REJECTED: { label: 'Rejected', tone: 'danger' },
  SUSPENDED: { label: 'Suspended', tone: 'danger' },
  CANCELLED: { label: 'Cancelled', tone: 'neutral' },
  EXPIRED: { label: 'Expired', tone: 'neutral' },
  DISPUTED: { label: 'Disputed', tone: 'danger' },
  UNVERIFIED: { label: 'Unverified', tone: 'neutral' },
  CLOSED: { label: 'Closed', tone: 'neutral' }
};

export function roundMoney(amount: number): number {
  return Math.round((Number(amount) + Number.EPSILON) * 100) / 100;
}

export function formatCurrency(amount: number, symbol = '₹'): string {
  const num = roundMoney(amount || 0);
  return `${symbol}${num.toLocaleString(undefined, {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2
  })}`;
}

export function formatDateReadable(isoOrDate: string): string {
  if (!isoOrDate) return '—';
  const dt = new Date(isoOrDate);
  if (Number.isNaN(dt.getTime())) return isoOrDate;
  return dt.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
}

/**
 * Mirrors backend PricingEngine.gs computeBookingWindow_ identically.
 */
export function computeBookingWindow(
  startDateStr: string,
  durationUnit: DurationUnit,
  durationCount: number
): { startDate: string; endDate: string; totalDays: number } | null {
  const match = String(startDateStr || '')
    .trim()
    .match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;

  const year = parseInt(match[1], 10);
  const month = parseInt(match[2], 10) - 1;
  const day = parseInt(match[3], 10);
  const startDt = new Date(Date.UTC(year, month, day));
  if (
    startDt.getUTCFullYear() !== year ||
    startDt.getUTCMonth() !== month ||
    startDt.getUTCDate() !== day
  ) {
    return null;
  }

  const count = Math.max(1, Math.min(120, Math.floor(Number(durationCount) || 1)));
  let endDt: Date;

  if (durationUnit === 'DAY') {
    endDt = new Date(startDt.getTime() + count * 86400000);
  } else if (durationUnit === 'WEEK') {
    endDt = new Date(startDt.getTime() + count * 7 * 86400000);
  } else {
    const targetMonth = startDt.getUTCMonth() + count;
    const origDay = startDt.getUTCDate();
    endDt = new Date(Date.UTC(startDt.getUTCFullYear(), targetMonth, 1));
    const maxDayInTarget = new Date(
      Date.UTC(endDt.getUTCFullYear(), endDt.getUTCMonth() + 1, 0)
    ).getUTCDate();
    endDt.setUTCDate(Math.min(origDay, maxDayInTarget));
  }

  const formatUtc = (dt: Date) =>
    `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(
      dt.getUTCDate()
    ).padStart(2, '0')}`;

  return {
    startDate: formatUtc(startDt),
    endDate: formatUtc(endDt),
    totalDays: Math.round((endDt.getTime() - startDt.getTime()) / 86400000)
  };
}

/**
 * Mirrors backend PricingEngine.gs calculateBookingPricing_ identically.
 */
export function calculateBookingPricing(
  space: Pick<SpaceListing, 'pricePerDay' | 'pricePerWeek' | 'pricePerMonth' | 'securityDeposit'>,
  durationUnit: DurationUnit,
  durationCount: number,
  renterFeePct: number,
  hostCommissionPct: number
): PricingCalculation | null {
  const count = Math.floor(Number(durationCount) || 0);
  if (count < 1) return null;

  let unitRate = 0;
  if (durationUnit === 'DAY') unitRate = Number(space.pricePerDay || 0);
  else if (durationUnit === 'WEEK') unitRate = Number(space.pricePerWeek || 0);
  else unitRate = Number(space.pricePerMonth || 0);

  if (unitRate <= 0) return null;

  const baseSubtotal = roundMoney(unitRate * count);
  const renterFeeAmount = roundMoney(baseSubtotal * (renterFeePct / 100));
  const hostCommissionAmount = roundMoney(baseSubtotal * (hostCommissionPct / 100));
  const securityDeposit = roundMoney(Number(space.securityDeposit || 0));
  const totalRenterPayable = roundMoney(baseSubtotal + renterFeeAmount + securityDeposit);
  const hostNetPayout = roundMoney(baseSubtotal - hostCommissionAmount);
  const platformTotalCommission = roundMoney(renterFeeAmount + hostCommissionAmount);

  return {
    unitRate: roundMoney(unitRate),
    durationUnit,
    durationCount: count,
    baseSubtotal,
    renterFeePct,
    renterFeeAmount,
    hostCommissionPct,
    hostCommissionAmount,
    securityDeposit,
    totalRenterPayable,
    hostNetPayout,
    platformTotalCommission
  };
}
