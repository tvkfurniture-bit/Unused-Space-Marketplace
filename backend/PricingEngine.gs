/**
 * PricingEngine.gs
 * Deterministic pricing, commission calculation, UTC date math,
 * and booking/blackout availability conflict checks.
 */

/**
 * Rounds currency deterministically to 2 decimal places.
 */
function roundMoney_(amount) {
  return Math.round((Number(amount) + Number.EPSILON) * 100) / 100;
}

/**
 * Parses a YYYY-MM-DD (or ISO) string into a UTC midnight Date object.
 * Throws VALIDATION_ERROR if invalid.
 */
function parseUtcDateOnly_(dateStr, fieldName) {
  if (!dateStr || typeof dateStr !== 'string') {
    const err = new Error((fieldName || 'Date') + ' is required.');
    err.code = 'VALIDATION_ERROR';
    throw err;
  }
  const match = dateStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) {
    const err = new Error((fieldName || 'Date') + ' must be in YYYY-MM-DD format.');
    err.code = 'VALIDATION_ERROR';
    throw err;
  }
  const year = parseInt(match[1], 10);
  const month = parseInt(match[2], 10) - 1;
  const day = parseInt(match[3], 10);
  const dt = new Date(Date.UTC(year, month, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month ||
    dt.getUTCDate() !== day
  ) {
    const err = new Error((fieldName || 'Date') + ' is not a valid calendar date.');
    err.code = 'VALIDATION_ERROR';
    throw err;
  }
  return dt;
}

/**
 * Formats a UTC Date object as YYYY-MM-DD.
 */
function formatUtcDateOnly_(dt) {
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return y + '-' + m + '-' + d;
}

/**
 * Computes endDate (YYYY-MM-DD) and exact calendar days for a start date and duration.
 * Uses calendar-month addition with month-end clamping for MONTH units.
 */
function computeBookingWindow_(startDateStr, durationUnit, durationCount) {
  const startDt = parseUtcDateOnly_(startDateStr, 'Start date');
  const count = parseInt(durationCount, 10);
  if (!isFinite(count) || count < 1 || count > 120) {
    const err = new Error('Duration count must be a whole number between 1 and 120.');
    err.code = 'VALIDATION_ERROR';
    throw err;
  }

  let endDt;
  if (durationUnit === DURATION_UNITS.DAY) {
    endDt = new Date(startDt.getTime() + count * 86400000);
  } else if (durationUnit === DURATION_UNITS.WEEK) {
    endDt = new Date(startDt.getTime() + count * 7 * 86400000);
  } else if (durationUnit === DURATION_UNITS.MONTH) {
    const targetMonth = startDt.getUTCMonth() + count;
    const origDay = startDt.getUTCDate();
    endDt = new Date(Date.UTC(startDt.getUTCFullYear(), targetMonth, 1));
    const maxDayInTarget = new Date(
      Date.UTC(endDt.getUTCFullYear(), endDt.getUTCMonth() + 1, 0)
    ).getUTCDate();
    endDt.setUTCDate(Math.min(origDay, maxDayInTarget));
  } else {
    const err = new Error('Invalid duration unit. Allowed: DAY, WEEK, MONTH.');
    err.code = 'VALIDATION_ERROR';
    throw err;
  }

  const totalDays = Math.round((endDt.getTime() - startDt.getTime()) / 86400000);
  return {
    startDate: formatUtcDateOnly_(startDt),
    endDate: formatUtcDateOnly_(endDt),
    totalDays: totalDays
  };
}

/**
 * Deterministically calculates booking financials from Space pricing and SystemSettings.
 */
function calculateBookingPricing_(spaceRow, durationUnit, durationCount, settingsMap) {
  const count = parseInt(durationCount, 10);
  if (!isFinite(count) || count < 1) {
    const err = new Error('Duration count must be at least 1.');
    err.code = 'VALIDATION_ERROR';
    throw err;
  }

  let unitRate = 0;
  if (durationUnit === DURATION_UNITS.DAY) {
    unitRate = Number(spaceRow.pricePerDay || 0);
    if (unitRate <= 0) {
      const err = new Error('Daily booking is not enabled for this space. Choose weekly or monthly.');
      err.code = 'VALIDATION_ERROR';
      throw err;
    }
  } else if (durationUnit === DURATION_UNITS.WEEK) {
    unitRate = Number(spaceRow.pricePerWeek || 0);
    if (unitRate <= 0) {
      const err = new Error('Weekly booking is not enabled for this space. Choose daily or monthly.');
      err.code = 'VALIDATION_ERROR';
      throw err;
    }
  } else if (durationUnit === DURATION_UNITS.MONTH) {
    unitRate = Number(spaceRow.pricePerMonth || 0);
    if (unitRate <= 0) {
      const err = new Error('Monthly rate is not configured for this space.');
      err.code = 'VALIDATION_ERROR';
      throw err;
    }
  } else {
    const err = new Error('Unsupported duration unit: ' + durationUnit);
    err.code = 'VALIDATION_ERROR';
    throw err;
  }

  const renterFeePct = Number(settingsMap.RENTER_SERVICE_FEE_PCT || 0);
  const hostCommissionPct = Number(settingsMap.HOST_COMMISSION_PCT || 0);

  const baseSubtotal = roundMoney_(unitRate * count);
  const renterFeeAmount = roundMoney_(baseSubtotal * (renterFeePct / 100));
  const hostCommissionAmount = roundMoney_(baseSubtotal * (hostCommissionPct / 100));
  const securityDeposit = roundMoney_(Number(spaceRow.securityDeposit || 0));
  const totalRenterPayable = roundMoney_(baseSubtotal + renterFeeAmount + securityDeposit);
  const hostNetPayout = roundMoney_(baseSubtotal - hostCommissionAmount);
  const platformTotalCommission = roundMoney_(renterFeeAmount + hostCommissionAmount);

  return {
    unitRate: roundMoney_(unitRate),
    durationUnit: durationUnit,
    durationCount: count,
    baseSubtotal: baseSubtotal,
    renterFeePct: renterFeePct,
    renterFeeAmount: renterFeeAmount,
    hostCommissionPct: hostCommissionPct,
    hostCommissionAmount: hostCommissionAmount,
    securityDeposit: securityDeposit,
    totalRenterPayable: totalRenterPayable,
    hostNetPayout: hostNetPayout,
    platformTotalCommission: platformTotalCommission,
    currencyCode: settingsMap.CURRENCY_CODE || 'INR',
    currencySymbol: settingsMap.CURRENCY_SYMBOL || '₹'
  };
}

/**
 * Checks whether two half-open date intervals [startA, endA) and [startB, endB) overlap.
 * Same-day turnover (endA === startB) is allowed and does NOT overlap.
 */
function datesOverlap_(startAStr, endAStr, startBStr, endBStr) {
  const sA = parseUtcDateOnly_(startAStr, 'startA').getTime();
  const eA = parseUtcDateOnly_(endAStr, 'endA').getTime();
  const sB = parseUtcDateOnly_(startBStr, 'startB').getTime();
  const eB = parseUtcDateOnly_(endBStr, 'endB').getTime();
  return sA < eB && sB < eA;
}

/**
 * Checks whether a space is free of blocking bookings and host blackout windows.
 */
function checkSpaceAvailability_(spaceId, startDateStr, endDateStr, excludeBookingId) {
  const blockingStatuses = [
    BOOKING_STATUS.APPROVED_AWAITING_PAYMENT,
    BOOKING_STATUS.PAYMENT_SUBMITTED,
    BOOKING_STATUS.CONFIRMED_ACTIVE
  ];

  const bookings = findRowsByField_(SHEETS.BOOKINGS, 'spaceId', spaceId);
  for (let i = 0; i < bookings.length; i++) {
    const b = bookings[i];
    if (excludeBookingId && String(b.bookingId) === String(excludeBookingId)) {
      continue;
    }
    if (blockingStatuses.indexOf(b.status) !== -1) {
      if (datesOverlap_(startDateStr, endDateStr, String(b.startDate), String(b.endDate))) {
        return {
          available: false,
          conflictReason: 'Selected dates overlap with an existing confirmed/reserved booking (' +
            b.startDate + ' to ' + b.endDate + ').'
        };
      }
    }
  }

  const blackouts = findRowsByField_(SHEETS.SPACE_BLACKOUTS, 'spaceId', spaceId);
  for (let j = 0; j < blackouts.length; j++) {
    const blk = blackouts[j];
    if (datesOverlap_(startDateStr, endDateStr, String(blk.startDate), String(blk.endDate))) {
      return {
        available: false,
        conflictReason: 'Space is marked unavailable by the host from ' +
          blk.startDate + ' to ' + blk.endDate + (blk.reason ? ' (' + blk.reason + ')' : '.')
      };
    }
  }

  return { available: true };
}
