/**
 * MarketplaceService.gs
 * Core domain service handlers for Unused Space Marketplace.
 */

/* ============================================================================
 * INTERNAL HELPERS
 * ========================================================================== */

function validationErr_(msg) {
  const err = new Error(msg);
  err.code = 'VALIDATION_ERROR';
  return err;
}

function notFoundErr_(msg) {
  const err = new Error(msg);
  err.code = 'NOT_FOUND';
  return err;
}

function forbiddenErr_(msg) {
  const err = new Error(msg);
  err.code = 'FORBIDDEN';
  return err;
}

function buildSpaceThumbnails_(imageDriveIdsJson) {
  const ids = safeJsonParse_(imageDriveIdsJson, []);
  if (!Array.isArray(ids)) return [];
  return ids.filter(Boolean).map(function (id) {
    return {
      driveFileId: String(id),
      url: 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(String(id)) + '&sz=w1200'
    };
  });
}

function formatPublicSpace_(spaceRow, includeSensitive) {
  const obj = {
    spaceId: spaceRow.spaceId,
    hostId: spaceRow.hostId,
    title: spaceRow.title,
    spaceType: spaceRow.spaceType,
    description: spaceRow.description,
    city: spaceRow.city,
    area: spaceRow.area,
    fullAddress: includeSensitive ? spaceRow.fullAddress : (spaceRow.area + ', ' + spaceRow.city),
    areaSqFt: Number(spaceRow.areaSqFt || 0),
    ceilingHeightFt: Number(spaceRow.ceilingHeightFt || 0),
    pricePerDay: Number(spaceRow.pricePerDay || 0),
    pricePerWeek: Number(spaceRow.pricePerWeek || 0),
    pricePerMonth: Number(spaceRow.pricePerMonth || 0),
    securityDeposit: Number(spaceRow.securityDeposit || 0),
    minDurationDays: Number(spaceRow.minDurationDays || 1),
    amenities: safeJsonParse_(spaceRow.amenitiesJson, []),
    accessHours: spaceRow.accessHours || '',
    images: buildSpaceThumbnails_(spaceRow.imageDriveIdsJson),
    imageDriveIds: safeJsonParse_(spaceRow.imageDriveIdsJson, []),
    approvalStatus: spaceRow.approvalStatus,
    isAvailable: toBool_(spaceRow.isAvailable),
    ratingAvg: Number(spaceRow.ratingAvg || 0),
    reviewCount: Number(spaceRow.reviewCount || 0),
    createdAt: spaceRow.createdAt,
    updatedAt: spaceRow.updatedAt
  };
  if (includeSensitive) {
    obj.ownershipDocDriveId = spaceRow.ownershipDocDriveId || '';
  }
  return obj;
}

/* ============================================================================
 * 1. PUBLIC CONFIG & DISCOVERY
 * ========================================================================== */

function handleGetPublicConfig_() {
  const settings = getSettingsMap_();
  return {
    appName: APP_CONFIG.APP_NAME,
    currencyCode: settings.CURRENCY_CODE || 'INR',
    currencySymbol: settings.CURRENCY_SYMBOL || '₹',
    hostCommissionPct: Number(settings.HOST_COMMISSION_PCT || 8),
    renterServiceFeePct: Number(settings.RENTER_SERVICE_FEE_PCT || 4),
    referralRewardAmount: Number(settings.REFERRAL_REWARD_AMOUNT || 250),
    supportEmail: settings.SUPPORT_EMAIL || '',
    paymentInstructions: settings.PAYMENT_INSTRUCTIONS || '',
    taxNote: settings.TAX_NOTE || '',
    maintenanceMode: toBool_(settings.MAINTENANCE_MODE),
    socialLinks: {
      linkedin: settings.SOCIAL_LINKEDIN || '',
      x: settings.SOCIAL_X || '',
      instagram: settings.SOCIAL_INSTAGRAM || '',
      facebook: settings.SOCIAL_FACEBOOK || ''
    },
    aiConfigured: isGeminiConfigured_()
  };
}

function handleSearchSpaces_(payload) {
  const p = payload || {};
  const locationKeyword = String(p.locationKeyword || '').trim().toLowerCase();
  const spaceType = String(p.spaceType || '').trim();
  const minSqFt = Number(p.minSqFt || 0);
  const maxPriceMonth = Number(p.maxPriceMonth || 0);
  const amenity = String(p.amenity || '').trim().toLowerCase();
  const durationUnit = String(p.durationUnit || '').trim();
  const sortBy = String(p.sortBy || 'newest');
  const page = Math.max(1, parseInt(p.page || 1, 10));
  const pageSize = Math.min(50, Math.max(1, parseInt(p.pageSize || 12, 10)));

  const users = getAllRows_(SHEETS.USERS);
  const verifiedHosts = {};
  users.forEach(function (u) {
    verifiedHosts[u.userId] = u.kycStatus === KYC_STATUS.VERIFIED;
  });

  const allSpaces = getAllRows_(SHEETS.SPACES);
  let filtered = allSpaces.filter(function (s) {
    if (s.approvalStatus !== SPACE_APPROVAL.APPROVED || !toBool_(s.isAvailable)) {
      return false;
    }
    if (spaceType && s.spaceType !== spaceType) return false;
    if (minSqFt > 0 && Number(s.areaSqFt || 0) < minSqFt) return false;
    if (maxPriceMonth > 0 && Number(s.pricePerMonth || 0) > maxPriceMonth) return false;
    if (durationUnit === DURATION_UNITS.DAY && Number(s.pricePerDay || 0) <= 0) return false;
    if (durationUnit === DURATION_UNITS.WEEK && Number(s.pricePerWeek || 0) <= 0) return false;

    if (locationKeyword) {
      const hay = (String(s.city) + ' ' + String(s.area) + ' ' + String(s.title) + ' ' + String(s.description)).toLowerCase();
      if (hay.indexOf(locationKeyword) === -1) return false;
    }
    if (amenity) {
      const ams = safeJsonParse_(s.amenitiesJson, []).join(' ').toLowerCase();
      if (ams.indexOf(amenity) === -1) return false;
    }
    return true;
  });

  if (sortBy === 'price_asc') {
    filtered.sort(function (a, b) { return Number(a.pricePerMonth) - Number(b.pricePerMonth); });
  } else if (sortBy === 'price_desc') {
    filtered.sort(function (a, b) { return Number(b.pricePerMonth) - Number(a.pricePerMonth); });
  } else if (sortBy === 'area_desc') {
    filtered.sort(function (a, b) { return Number(b.areaSqFt) - Number(a.areaSqFt); });
  } else {
    filtered.sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); });
  }

  const total = filtered.length;
  const startIdx = (page - 1) * pageSize;
  const paged = filtered.slice(startIdx, startIdx + pageSize).map(function (s) {
    const pub = formatPublicSpace_(s, false);
    pub.hostVerified = Boolean(verifiedHosts[s.hostId]);
    return pub;
  });

  return {
    items: paged,
    total: total,
    page: page,
    pageSize: pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize))
  };
}

function handleGetSpaceDetails_(token, payload) {
  const spaceId = requireString_(payload && payload.spaceId, 'Space ID', 3, 40);
  const space = findRowByField_(SHEETS.SPACES, 'spaceId', spaceId);
  if (!space) throw notFoundErr_('Space listing not found.');

  let auth = null;
  if (token) {
    auth = validateSession_(token);
  }
  const isPrivilegedOrOwner =
    auth &&
    (auth.user.role === ROLES.ADMIN ||
      auth.user.role === ROLES.OPS ||
      auth.user.userId === space.hostId);

  if (space.approvalStatus !== SPACE_APPROVAL.APPROVED && !isPrivilegedOrOwner) {
    throw notFoundErr_('Space listing is currently unavailable.');
  }

  const host = findRowByField_(SHEETS.USERS, 'userId', space.hostId);
  const reviews = findRowsByField_(SHEETS.REVIEWS, 'spaceId', spaceId)
    .filter(function (r) { return r.status === 'PUBLISHED'; })
    .sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); });

  const users = getAllRows_(SHEETS.USERS);
  const userNameMap = {};
  users.forEach(function (u) {
    userNameMap[u.userId] = String(u.fullName || 'Verified Renter').split(' ')[0];
  });

  const enrichedReviews = reviews.map(function (r) {
    return {
      reviewId: r.reviewId,
      rating: Number(r.rating),
      comment: r.comment,
      reviewerName: userNameMap[r.renterId] || 'Verified Renter',
      createdAt: r.createdAt
    };
  });

  const blackouts = findRowsByField_(SHEETS.SPACE_BLACKOUTS, 'spaceId', spaceId).map(function (b) {
    return { startDate: b.startDate, endDate: b.endDate };
  });

  const formatted = formatPublicSpace_(space, Boolean(isPrivilegedOrOwner));
  formatted.hostSummary = host
    ? {
        firstName: String(host.fullName || 'Host').split(' ')[0],
        kycVerified: host.kycStatus === KYC_STATUS.VERIFIED,
        memberSince: host.createdAt
      }
    : null;
  formatted.reviews = enrichedReviews;
  formatted.blackouts = blackouts;

  return formatted;
}

/* ============================================================================
 * 2. AUTHENTICATION & PROFILE
 * ========================================================================== */

function handleRegister_(payload) {
  const p = payload || {};
  const email = requireString_(p.email, 'Email', 5, 120).toLowerCase();
  if (!isValidEmail_(email)) throw validationErr_('Please enter a valid email address.');

  checkRateLimit_('REG_' + email, 5, 900);

  const fullName = requireString_(p.fullName, 'Full name', 2, 100);
  const phone = requireString_(p.phone, 'Phone number', 7, 25);
  const password = String(p.password || '');
  validatePasswordStrength_(password);

  // Only allow public self-registration as RENTER, HOST, or BOTH
  const requestedRole = String(p.role || ROLES.RENTER);
  if ([ROLES.RENTER, ROLES.HOST, ROLES.BOTH].indexOf(requestedRole) === -1) {
    throw validationErr_('Invalid role selection.');
  }

  const existing = findRowByField_(SHEETS.USERS, 'email', email);
  if (existing) {
    throw validationErr_('An account with this email already exists.');
  }

  const referredByCode = String(p.referralCode || '').trim().toUpperCase();
  let referrerUser = null;
  if (referredByCode) {
    referrerUser = findRowByField_(SHEETS.USERS, 'referralCode', referredByCode);
  }

  const salt = generateSalt_();
  const passwordHash = hashPassword_(password, salt);
  const otp = generateOtpCode_();
  const otpExpiresAt = new Date(Date.now() + APP_CONFIG.OTP_TTL_MINUTES * 60000).toISOString();
  const ts = nowIso_();

  const newUser = {
    userId: generateId_('USR'),
    email: email,
    passwordHash: passwordHash,
    salt: salt,
    fullName: fullName,
    phone: phone,
    role: requestedRole,
    kycStatus: KYC_STATUS.UNVERIFIED,
    kycDocDriveId: '',
    referralCode: generateReferralCode_(fullName),
    referredBy: referrerUser ? referrerUser.referralCode : '',
    otpHash: hashToken_(otp),
    otpExpiresAt: otpExpiresAt,
    emailVerified: false,
    status: USER_STATUS.ACTIVE,
    createdAt: ts,
    updatedAt: ts
  };

  appendRow_(SHEETS.USERS, newUser);

  if (referrerUser) {
    const settings = getSettingsMap_();
    appendRow_(SHEETS.REFERRALS, {
      referralId: generateId_('REF'),
      referrerUserId: referrerUser.userId,
      referredUserId: newUser.userId,
      referralCode: referrerUser.referralCode,
      qualifyingBookingId: '',
      rewardAmount: Number(settings.REFERRAL_REWARD_AMOUNT || 250),
      status: REFERRAL_STATUS.REGISTERED,
      createdAt: ts,
      updatedAt: ts
    });
  }

  const emailRes = sendOtpEmail_(email, fullName, otp, 'Email Verification');
  writeAuditLog_(newUser.userId, newUser.role, 'USER_REGISTERED', 'USER', newUser.userId, {
    referredBy: newUser.referredBy,
    otpEmailSent: emailRes.sent
  });

  return {
    user: sanitizeUserForClient_(newUser),
    otpSent: emailRes.sent,
    emailNotice: emailRes.sent
      ? 'Verification code sent to ' + email
      : 'Account created, but automated email delivery hit quota (' + (emailRes.reason || 'unavailable') + '). Contact support for verification.'
  };
}

function handleVerifyEmailOtp_(payload, meta) {
  const p = payload || {};
  const email = requireString_(p.email, 'Email', 5, 120).toLowerCase();
  const otp = requireString_(p.otp, 'Verification code', 6, 6);

  checkRateLimit_('OTP_VERIFY_' + email, 6, 900);

  const user = findRowByField_(SHEETS.USERS, 'email', email);
  if (!user) throw notFoundErr_('Account not found.');
  if (toBool_(user.emailVerified)) {
    const session = createSession_(user, meta && meta.userAgent);
    return { token: session.token, expiresAt: session.expiresAt, user: sanitizeUserForClient_(user) };
  }

  if (!user.otpHash || !user.otpExpiresAt || new Date(user.otpExpiresAt).getTime() < Date.now()) {
    throw validationErr_('Verification code has expired. Please request a new code.');
  }

  if (!constantTimeEquals_(hashToken_(otp), user.otpHash)) {
    throw validationErr_('Invalid verification code.');
  }

  const updated = updateRowById_(SHEETS.USERS, 'userId', user.userId, {
    emailVerified: true,
    otpHash: '',
    otpExpiresAt: '',
    updatedAt: nowIso_()
  });

  resetRateLimit_('OTP_VERIFY_' + email);
  createNotification_(
    user.userId,
    'Welcome to ' + APP_CONFIG.APP_NAME,
    'Your email is verified. You can now book storage spaces or list your property.',
    NOTIFICATION_TYPES.SUCCESS,
    user.userId
  );

  const session = createSession_(updated, meta && meta.userAgent);
  return { token: session.token, expiresAt: session.expiresAt, user: sanitizeUserForClient_(updated) };
}

function handleResendOtp_(payload) {
  const email = requireString_(payload && payload.email, 'Email', 5, 120).toLowerCase();
  checkRateLimit_('OTP_RESEND_' + email, 3, 900);

  const user = findRowByField_(SHEETS.USERS, 'email', email);
  if (!user) {
    // Generic response to avoid account enumeration
    return { sent: true, message: 'If an unverified account exists, a code has been sent.' };
  }

  const otp = generateOtpCode_();
  const otpExpiresAt = new Date(Date.now() + APP_CONFIG.OTP_TTL_MINUTES * 60000).toISOString();
  updateRowById_(SHEETS.USERS, 'userId', user.userId, {
    otpHash: hashToken_(otp),
    otpExpiresAt: otpExpiresAt,
    updatedAt: nowIso_()
  });

  const res = sendOtpEmail_(email, user.fullName, otp, 'Account Verification');
  return { sent: res.sent, message: res.sent ? 'Verification code sent.' : res.reason };
}

function handleLogin_(payload, meta) {
  const p = payload || {};
  const email = requireString_(p.email, 'Email', 5, 120).toLowerCase();
  const password = String(p.password || '');
  const requireAdminPortal = Boolean(p.requireAdminPortal);

  checkRateLimit_('LOGIN_' + email, 6, 900);

  const user = findRowByField_(SHEETS.USERS, 'email', email);
  if (!user || !verifyPassword_(password, user.salt, user.passwordHash)) {
    const err = new Error('Invalid email or password.');
    err.code = 'UNAUTHORIZED';
    throw err;
  }

  if (user.status !== USER_STATUS.ACTIVE) {
    throw forbiddenErr_('Your account is suspended. Please contact support.');
  }

  if (requireAdminPortal && [ROLES.ADMIN, ROLES.OPS].indexOf(user.role) === -1) {
    writeAuditLog_(user.userId, user.role, 'UNAUTHORIZED_ADMIN_LOGIN_ATTEMPT', 'USER', user.userId, {});
    throw forbiddenErr_('Administrator or Operations credentials are required for this portal.');
  }

  if (!toBool_(user.emailVerified)) {
    const err = new Error('Please verify your email address before signing in.');
    err.code = 'EMAIL_NOT_VERIFIED';
    throw err;
  }

  resetRateLimit_('LOGIN_' + email);
  const session = createSession_(user, meta && meta.userAgent);
  return {
    token: session.token,
    expiresAt: session.expiresAt,
    user: sanitizeUserForClient_(user)
  };
}

function handleRequestPasswordReset_(payload) {
  const email = requireString_(payload && payload.email, 'Email', 5, 120).toLowerCase();
  checkRateLimit_('PWD_RST_' + email, 3, 900);

  const user = findRowByField_(SHEETS.USERS, 'email', email);
  if (!user) {
    return { message: 'If an account matches this email, a reset code has been sent.' };
  }

  const otp = generateOtpCode_();
  updateRowById_(SHEETS.USERS, 'userId', user.userId, {
    otpHash: hashToken_(otp),
    otpExpiresAt: new Date(Date.now() + APP_CONFIG.OTP_TTL_MINUTES * 60000).toISOString(),
    updatedAt: nowIso_()
  });

  sendOtpEmail_(email, user.fullName, otp, 'Password Reset');
  return { message: 'If an account matches this email, a reset code has been sent.' };
}

function handleConfirmPasswordReset_(payload) {
  const p = payload || {};
  const email = requireString_(p.email, 'Email', 5, 120).toLowerCase();
  const otp = requireString_(p.otp, 'Reset code', 6, 6);
  const newPassword = String(p.newPassword || '');
  validatePasswordStrength_(newPassword);

  const user = findRowByField_(SHEETS.USERS, 'email', email);
  if (!user || !user.otpHash || new Date(user.otpExpiresAt).getTime() < Date.now()) {
    throw validationErr_('Reset code is invalid or expired.');
  }
  if (!constantTimeEquals_(hashToken_(otp), user.otpHash)) {
    throw validationErr_('Incorrect reset code.');
  }

  const salt = generateSalt_();
  const passwordHash = hashPassword_(newPassword, salt);
  updateRowById_(SHEETS.USERS, 'userId', user.userId, {
    passwordHash: passwordHash,
    salt: salt,
    otpHash: '',
    otpExpiresAt: '',
    emailVerified: true,
    updatedAt: nowIso_()
  });

  revokeAllUserSessions_(user.userId);
  writeAuditLog_(user.userId, user.role, 'PASSWORD_RESET', 'USER', user.userId, {});
  return { message: 'Password updated successfully. Please sign in.' };
}

function handleUpdateMyProfile_(token, payload) {
  const auth = requireAuth_(token);
  const p = payload || {};
  const updates = { updatedAt: nowIso_() };

  if (p.fullName !== undefined) {
    updates.fullName = requireString_(p.fullName, 'Full name', 2, 100);
  }
  if (p.phone !== undefined) {
    updates.phone = requireString_(p.phone, 'Phone number', 7, 25);
  }
  if (p.kycDocDriveId) {
    updates.kycDocDriveId = String(p.kycDocDriveId).trim();
    updates.kycStatus = KYC_STATUS.PENDING;
  }
  if (p.upgradeToHost && auth.user.role === ROLES.RENTER) {
    updates.role = ROLES.BOTH;
  }

  const updated = updateRowById_(SHEETS.USERS, 'userId', auth.user.userId, updates);
  return sanitizeUserForClient_(updated);
}

/* ============================================================================
 * 3. HOST SPACE MANAGEMENT
 * ========================================================================== */

function handleGetMySpaces_(token) {
  const auth = requireAuth_(token, [ROLES.HOST, ROLES.ADMIN]);
  const spaces = findRowsByField_(SHEETS.SPACES, 'hostId', auth.user.userId);
  const blackouts = getAllRows_(SHEETS.SPACE_BLACKOUTS);

  return spaces.map(function (s) {
    const formatted = formatPublicSpace_(s, true);
    formatted.blackouts = blackouts.filter(function (b) { return b.spaceId === s.spaceId; });
    return formatted;
  });
}

function handleCreateSpace_(token, payload) {
  const auth = requireAuth_(token, [ROLES.HOST, ROLES.ADMIN]);
  const p = payload || {};

  const title = requireString_(p.title, 'Space title', 5, 100);
  const spaceType = String(p.spaceType || '');
  if (!SPACE_TYPES[spaceType]) throw validationErr_('Invalid space type.');

  const description = requireString_(p.description, 'Description', 20, 2000);
  const city = requireString_(p.city, 'City', 2, 60);
  const area = requireString_(p.area, 'Locality / Area', 2, 80);
  const fullAddress = requireString_(p.fullAddress, 'Full address', 10, 250);
  const areaSqFt = requirePositiveNumber_(p.areaSqFt, 'Area (sq ft)');
  const ceilingHeightFt = requireNonNegativeNumber_(p.ceilingHeightFt || 0, 'Ceiling height');
  const pricePerDay = requireNonNegativeNumber_(p.pricePerDay || 0, 'Daily rate');
  const pricePerWeek = requireNonNegativeNumber_(p.pricePerWeek || 0, 'Weekly rate');
  const pricePerMonth = requirePositiveNumber_(p.pricePerMonth, 'Monthly rate');
  const securityDeposit = requireNonNegativeNumber_(p.securityDeposit || 0, 'Security deposit');
  const minDurationDays = Math.max(1, parseInt(p.minDurationDays || 1, 10));

  const amenities = Array.isArray(p.amenities) ? p.amenities.slice(0, 15).map(String) : [];
  const imageDriveIds = Array.isArray(p.imageDriveIds) ? p.imageDriveIds.slice(0, 5).map(String) : [];
  const ownershipDocDriveId = String(p.ownershipDocDriveId || '').trim();

  const ts = nowIso_();
  const spaceRow = {
    spaceId: generateId_('SPC'),
    hostId: auth.user.userId,
    title: title,
    spaceType: spaceType,
    description: description,
    city: city,
    area: area,
    fullAddress: fullAddress,
    areaSqFt: areaSqFt,
    ceilingHeightFt: ceilingHeightFt,
    pricePerDay: pricePerDay,
    pricePerWeek: pricePerWeek,
    pricePerMonth: pricePerMonth,
    securityDeposit: securityDeposit,
    minDurationDays: minDurationDays,
    amenitiesJson: JSON.stringify(amenities),
    accessHours: String(p.accessHours || '9:00 AM - 7:00 PM'),
    imageDriveIdsJson: JSON.stringify(imageDriveIds),
    ownershipDocDriveId: ownershipDocDriveId,
    approvalStatus: SPACE_APPROVAL.PENDING_REVIEW,
    isAvailable: true,
    ratingAvg: 0,
    reviewCount: 0,
    createdAt: ts,
    updatedAt: ts
  };

  appendRow_(SHEETS.SPACES, spaceRow);
  writeAuditLog_(auth.user.userId, auth.user.role, 'CREATE_SPACE', 'SPACE', spaceRow.spaceId, {
    city: city,
    spaceType: spaceType
  });

  createNotification_(
    auth.user.userId,
    'Listing Submitted for Review',
    'Your space "' + title + '" has been queued for admin verification.',
    NOTIFICATION_TYPES.INFO,
    spaceRow.spaceId
  );

  return formatPublicSpace_(spaceRow, true);
}

function handleUpdateSpace_(token, payload) {
  const auth = requireAuth_(token, [ROLES.HOST, ROLES.ADMIN]);
  const p = payload || {};
  const spaceId = requireString_(p.spaceId, 'Space ID', 3, 40);
  const existing = findRowByField_(SHEETS.SPACES, 'spaceId', spaceId);
  if (!existing) throw notFoundErr_('Space not found.');

  if (existing.hostId !== auth.user.userId && auth.user.role !== ROLES.ADMIN) {
    throw forbiddenErr_('You can only edit your own spaces.');
  }

  const updates = { updatedAt: nowIso_() };
  if (p.isAvailable !== undefined) updates.isAvailable = Boolean(p.isAvailable);
  if (p.pricePerDay !== undefined) updates.pricePerDay = requireNonNegativeNumber_(p.pricePerDay, 'Daily rate');
  if (p.pricePerWeek !== undefined) updates.pricePerWeek = requireNonNegativeNumber_(p.pricePerWeek, 'Weekly rate');
  if (p.pricePerMonth !== undefined) updates.pricePerMonth = requirePositiveNumber_(p.pricePerMonth, 'Monthly rate');
  if (p.securityDeposit !== undefined) updates.securityDeposit = requireNonNegativeNumber_(p.securityDeposit, 'Security deposit');
  if (p.accessHours !== undefined) updates.accessHours = String(p.accessHours);
  if (p.description !== undefined) updates.description = requireString_(p.description, 'Description', 20, 2000);
  if (p.title !== undefined) updates.title = requireString_(p.title, 'Title', 5, 100);
  if (Array.isArray(p.amenities)) updates.amenitiesJson = JSON.stringify(p.amenities.slice(0, 15).map(String));
  if (Array.isArray(p.imageDriveIds)) updates.imageDriveIdsJson = JSON.stringify(p.imageDriveIds.slice(0, 5).map(String));

  const updated = updateRowById_(SHEETS.SPACES, 'spaceId', spaceId, updates);
  return formatPublicSpace_(updated, true);
}

function handleAddSpaceBlackout_(token, payload) {
  const auth = requireAuth_(token, [ROLES.HOST, ROLES.ADMIN]);
  const p = payload || {};
  const spaceId = requireString_(p.spaceId, 'Space ID', 3, 40);
  const space = findRowByField_(SHEETS.SPACES, 'spaceId', spaceId);
  if (!space) throw notFoundErr_('Space not found.');
  if (space.hostId !== auth.user.userId && auth.user.role !== ROLES.ADMIN) {
    throw forbiddenErr_('You can only manage blackouts for your own spaces.');
  }

  const sDt = parseUtcDateOnly_(p.startDate, 'Blackout start date');
  const eDt = parseUtcDateOnly_(p.endDate, 'Blackout end date');
  if (eDt <= sDt) throw validationErr_('End date must be after start date.');

  const row = {
    blackoutId: generateId_('BLK'),
    spaceId: spaceId,
    startDate: formatUtcDateOnly_(sDt),
    endDate: formatUtcDateOnly_(eDt),
    reason: String(p.reason || 'Host maintenance / unavailable').substring(0, 120),
    createdAt: nowIso_()
  };
  return appendRow_(SHEETS.SPACE_BLACKOUTS, row);
}

function handleDeleteSpaceBlackout_(token, payload) {
  const auth = requireAuth_(token, [ROLES.HOST, ROLES.ADMIN]);
  const blackoutId = requireString_(payload && payload.blackoutId, 'Blackout ID', 3, 40);
  const blk = findRowByField_(SHEETS.SPACE_BLACKOUTS, 'blackoutId', blackoutId);
  if (!blk) throw notFoundErr_('Blackout record not found.');

  const space = findRowByField_(SHEETS.SPACES, 'spaceId', blk.spaceId);
  if (!space || (space.hostId !== auth.user.userId && auth.user.role !== ROLES.ADMIN)) {
    throw forbiddenErr_('Not authorised to remove this blackout.');
  }

  deleteRowById_(SHEETS.SPACE_BLACKOUTS, 'blackoutId', blackoutId);
  return { deleted: true, blackoutId: blackoutId };
}

/* ============================================================================
 * 4. BOOKINGS, INSPECTIONS, PAYMENTS & REVIEWS
 * ========================================================================== */

function handleCreateBooking_(token, payload) {
  const auth = requireAuth_(token, [ROLES.RENTER, ROLES.ADMIN]);
  const settings = getSettingsMap_();

  if (toBool_(settings.MAINTENANCE_MODE)) {
    throw validationErr_('Bookings are temporarily paused for scheduled maintenance.');
  }

  const p = payload || {};
  const spaceId = requireString_(p.spaceId, 'Space ID', 3, 40);
  const bookingType = p.bookingType === BOOKING_TYPES.RECURRING ? BOOKING_TYPES.RECURRING : BOOKING_TYPES.TEMPORARY;
  const durationUnit = String(p.durationUnit || DURATION_UNITS.MONTH);
  const durationCount = parseInt(p.durationCount || 1, 10);
  const storagePurpose = requireString_(p.storagePurpose, 'Storage purpose', 5, 300);
  const inspectionRequested = Boolean(p.inspectionRequested);
  const inspectionDateTime = inspectionRequested ? String(p.inspectionDateTime || '') : '';

  if (inspectionRequested && (!inspectionDateTime || isNaN(new Date(inspectionDateTime).getTime()))) {
    throw validationErr_('Please select a valid inspection date and time.');
  }

  const windowObj = computeBookingWindow_(p.startDate, durationUnit, durationCount);
  const todayStr = formatUtcDateOnly_(new Date());
  if (windowObj.startDate < todayStr) {
    throw validationErr_('Start date cannot be in the past.');
  }

  const created = withScriptLock_(function () {
    const space = findRowByField_(SHEETS.SPACES, 'spaceId', spaceId);
    if (!space || space.approvalStatus !== SPACE_APPROVAL.APPROVED || !toBool_(space.isAvailable)) {
      throw validationErr_('This space is currently unavailable for booking.');
    }
    if (space.hostId === auth.user.userId) {
      throw validationErr_('You cannot book your own listed space.');
    }
    if (windowObj.totalDays < Number(space.minDurationDays || 1)) {
      throw validationErr_('Minimum rental duration for this space is ' + space.minDurationDays + ' day(s).');
    }

    const avail = checkSpaceAvailability_(spaceId, windowObj.startDate, windowObj.endDate);
    if (!avail.available) {
      throw validationErr_(avail.conflictReason);
    }

    const pricing = calculateBookingPricing_(space, durationUnit, durationCount, settings);
    const ts = nowIso_();
    const initialStatus = inspectionRequested
      ? BOOKING_STATUS.INSPECTION_PENDING
      : BOOKING_STATUS.PENDING_HOST;

    const bookingRow = {
      bookingId: generateId_('BKG'),
      spaceId: spaceId,
      renterId: auth.user.userId,
      hostId: space.hostId,
      bookingType: bookingType,
      durationUnit: durationUnit,
      durationCount: durationCount,
      startDate: windowObj.startDate,
      endDate: windowObj.endDate,
      inspectionRequested: inspectionRequested,
      inspectionDateTime: inspectionDateTime,
      calendarEventId: '',
      storagePurpose: storagePurpose,
      baseSubtotal: pricing.baseSubtotal,
      renterFeePct: pricing.renterFeePct,
      renterFeeAmount: pricing.renterFeeAmount,
      hostCommissionPct: pricing.hostCommissionPct,
      hostCommissionAmount: pricing.hostCommissionAmount,
      securityDeposit: pricing.securityDeposit,
      totalRenterPayable: pricing.totalRenterPayable,
      hostNetPayout: pricing.hostNetPayout,
      platformTotalCommission: pricing.platformTotalCommission,
      status: initialStatus,
      paymentReference: '',
      paymentProofDriveId: '',
      hostDecisionAt: '',
      lastReminderSent: '',
      createdAt: ts,
      updatedAt: ts
    };

    const host = findRowByField_(SHEETS.USERS, 'userId', space.hostId);
    if (inspectionRequested && host) {
      const inspStart = new Date(inspectionDateTime);
      const inspEnd = new Date(inspStart.getTime() + 45 * 60000);
      const calRes = createSpaceCalendarEvent_(
        'Space Inspection: ' + space.title + ' [' + bookingRow.bookingId + ']',
        inspStart.toISOString(),
        inspEnd.toISOString(),
        'Storage inspection requested by ' + auth.user.fullName + '. Purpose: ' + storagePurpose,
        space.area + ', ' + space.city,
        [auth.user.email, host.email]
      );
      if (calRes.created) {
        bookingRow.calendarEventId = calRes.eventId;
      }
    }

    appendRow_(SHEETS.BOOKINGS, bookingRow);
    return { booking: bookingRow, space: space, host: host };
  });

  if (created.host) {
    createNotification_(
      created.host.userId,
      'New Booking Request (' + created.booking.bookingId + ')',
      auth.user.fullName + ' requested "' + created.space.title + '" from ' +
        created.booking.startDate + ' to ' + created.booking.endDate + '.',
      NOTIFICATION_TYPES.ACTION,
      created.booking.bookingId
    );
    sendBookingStatusEmail_(
      created.host.email,
      created.host.fullName,
      created.booking,
      created.space.title,
      'You have received a new storage booking request. Please approve or decline within 48 hours.'
    );
  }

  writeAuditLog_(auth.user.userId, auth.user.role, 'CREATE_BOOKING', 'BOOKING', created.booking.bookingId, {
    spaceId: spaceId,
    totalRenterPayable: created.booking.totalRenterPayable
  });

  return created.booking;
}

function handleGetMyBookings_(token) {
  const auth = requireAuth_(token);
  const allBookings = getAllRows_(SHEETS.BOOKINGS);
  const allSpaces = getAllRows_(SHEETS.SPACES);
  const allUsers = getAllRows_(SHEETS.USERS);
  const allReviews = getAllRows_(SHEETS.REVIEWS);

  const spaceMap = {};
  allSpaces.forEach(function (s) { spaceMap[s.spaceId] = s; });

  const userMap = {};
  allUsers.forEach(function (u) { userMap[u.userId] = u; });

  const reviewedBookingIds = {};
  allReviews.forEach(function (r) { reviewedBookingIds[r.bookingId] = true; });

  const revealContactStatuses = [
    BOOKING_STATUS.APPROVED_AWAITING_PAYMENT,
    BOOKING_STATUS.PAYMENT_SUBMITTED,
    BOOKING_STATUS.CONFIRMED_ACTIVE,
    BOOKING_STATUS.COMPLETED
  ];

  const myBookings = allBookings.filter(function (b) {
    return b.renterId === auth.user.userId || b.hostId === auth.user.userId;
  }).sort(function (a, b) {
    return String(b.createdAt).localeCompare(String(a.createdAt));
  });

  return myBookings.map(function (b) {
    const sp = spaceMap[b.spaceId] || {};
    const renter = userMap[b.renterId] || {};
    const host = userMap[b.hostId] || {};
    const revealContact = revealContactStatuses.indexOf(b.status) !== -1;

    return Object.assign({}, b, {
      perspective: b.renterId === auth.user.userId ? 'RENTER' : 'HOST',
      spaceTitle: sp.title || 'Space',
      spaceLocation: revealContact && sp.fullAddress ? sp.fullAddress : ((sp.area || '') + ', ' + (sp.city || '')),
      counterpartyName: b.renterId === auth.user.userId
        ? (host.fullName || 'Space Host')
        : (renter.fullName || 'Renter'),
      counterpartyPhone: revealContact
        ? (b.renterId === auth.user.userId ? host.phone : renter.phone) || ''
        : 'Shared upon approval',
      hasReviewed: Boolean(reviewedBookingIds[b.bookingId])
    });
  });
}

function handleHostRespondBooking_(token, payload) {
  const auth = requireAuth_(token, [ROLES.HOST, ROLES.ADMIN]);
  const p = payload || {};
  const bookingId = requireString_(p.bookingId, 'Booking ID', 3, 40);
  const decision = String(p.decision || '').toUpperCase(); // APPROVE or DECLINE

  if (decision !== 'APPROVE' && decision !== 'DECLINE') {
    throw validationErr_('Decision must be APPROVE or DECLINE.');
  }

  const updated = withScriptLock_(function () {
    const booking = findRowByField_(SHEETS.BOOKINGS, 'bookingId', bookingId);
    if (!booking) throw notFoundErr_('Booking not found.');
    if (booking.hostId !== auth.user.userId && auth.user.role !== ROLES.ADMIN) {
      throw forbiddenErr_('Only the listing host can respond to this booking.');
    }
    if ([BOOKING_STATUS.PENDING_HOST, BOOKING_STATUS.INSPECTION_PENDING].indexOf(booking.status) === -1) {
      throw validationErr_('Booking is no longer awaiting host decision.');
    }

    if (decision === 'APPROVE') {
      const avail = checkSpaceAvailability_(booking.spaceId, booking.startDate, booking.endDate, booking.bookingId);
      if (!avail.available) {
        throw validationErr_('Cannot approve: ' + avail.conflictReason);
      }
    }

    const nextStatus = decision === 'APPROVE'
      ? BOOKING_STATUS.APPROVED_AWAITING_PAYMENT
      : BOOKING_STATUS.REJECTED;

    return updateRowById_(SHEETS.BOOKINGS, 'bookingId', bookingId, {
      status: nextStatus,
      hostDecisionAt: nowIso_(),
      updatedAt: nowIso_()
    });
  });

  const space = findRowByField_(SHEETS.SPACES, 'spaceId', updated.spaceId) || {};
  const renter = findRowByField_(SHEETS.USERS, 'userId', updated.renterId);
  if (renter) {
    const msg = decision === 'APPROVE'
      ? 'Great news! The host approved your booking for "' + space.title + '". Please submit your payment reference to confirm.'
      : 'Your booking request for "' + space.title + '" was declined by the host.';
    createNotification_(renter.userId, 'Booking ' + updated.status, msg, NOTIFICATION_TYPES.ACTION, bookingId);
    sendBookingStatusEmail_(renter.email, renter.fullName, updated, space.title || 'Space', msg);
  }

  writeAuditLog_(auth.user.userId, auth.user.role, 'HOST_' + decision + '_BOOKING', 'BOOKING', bookingId, {});
  return updated;
}

function handleSubmitPaymentProof_(token, payload) {
  const auth = requireAuth_(token, [ROLES.RENTER, ROLES.ADMIN]);
  const p = payload || {};
  const bookingId = requireString_(p.bookingId, 'Booking ID', 3, 40);
  const paymentReference = requireString_(p.paymentReference, 'Payment reference / UTR', 4, 120);
  const paymentProofDriveId = String(p.paymentProofDriveId || '').trim();

  const booking = findRowByField_(SHEETS.BOOKINGS, 'bookingId', bookingId);
  if (!booking) throw notFoundErr_('Booking not found.');
  if (booking.renterId !== auth.user.userId && auth.user.role !== ROLES.ADMIN) {
    throw forbiddenErr_('You can only submit payment for your own booking.');
  }
  if (booking.status !== BOOKING_STATUS.APPROVED_AWAITING_PAYMENT) {
    throw validationErr_('Booking is not awaiting payment.');
  }

  const updated = updateRowById_(SHEETS.BOOKINGS, 'bookingId', bookingId, {
    paymentReference: paymentReference,
    paymentProofDriveId: paymentProofDriveId,
    status: BOOKING_STATUS.PAYMENT_SUBMITTED,
    updatedAt: nowIso_()
  });

  const space = findRowByField_(SHEETS.SPACES, 'spaceId', booking.spaceId) || {};
  createNotification_(
    booking.hostId,
    'Payment Submitted (' + bookingId + ')',
    'Renter submitted payment reference for "' + (space.title || booking.spaceId) + '". Admin verification is pending.',
    NOTIFICATION_TYPES.INFO,
    bookingId
  );

  writeAuditLog_(auth.user.userId, auth.user.role, 'SUBMIT_PAYMENT_PROOF', 'BOOKING', bookingId, {
    paymentReference: paymentReference
  });
  return updated;
}

function handleCancelBooking_(token, payload) {
  const auth = requireAuth_(token);
  const bookingId = requireString_(payload && payload.bookingId, 'Booking ID', 3, 40);
  const booking = findRowByField_(SHEETS.BOOKINGS, 'bookingId', bookingId);
  if (!booking) throw notFoundErr_('Booking not found.');

  const isParty = booking.renterId === auth.user.userId || booking.hostId === auth.user.userId;
  if (!isParty && auth.user.role !== ROLES.ADMIN) {
    throw forbiddenErr_('Not authorised to cancel this booking.');
  }

  const cancellable = [
    BOOKING_STATUS.INSPECTION_PENDING,
    BOOKING_STATUS.PENDING_HOST,
    BOOKING_STATUS.APPROVED_AWAITING_PAYMENT
  ];
  if (cancellable.indexOf(booking.status) === -1 && auth.user.role !== ROLES.ADMIN) {
    throw validationErr_('Active or payment-submitted bookings require Admin support to cancel.');
  }

  const updated = updateRowById_(SHEETS.BOOKINGS, 'bookingId', bookingId, {
    status: BOOKING_STATUS.CANCELLED,
    updatedAt: nowIso_()
  });

  const otherUserId = auth.user.userId === booking.renterId ? booking.hostId : booking.renterId;
  createNotification_(
    otherUserId,
    'Booking Cancelled (' + bookingId + ')',
    'Booking ' + bookingId + ' was cancelled.',
    NOTIFICATION_TYPES.WARNING,
    bookingId
  );

  writeAuditLog_(auth.user.userId, auth.user.role, 'CANCEL_BOOKING', 'BOOKING', bookingId, {});
  return updated;
}

function handleRequestBookingExtension_(token, payload) {
  const auth = requireAuth_(token, [ROLES.RENTER, ROLES.ADMIN]);
  const p = payload || {};
  const bookingId = requireString_(p.bookingId, 'Booking ID', 3, 40);
  const existing = findRowByField_(SHEETS.BOOKINGS, 'bookingId', bookingId);
  if (!existing) throw notFoundErr_('Booking not found.');
  if (existing.renterId !== auth.user.userId) {
    throw forbiddenErr_('You can only extend your own booking.');
  }
  if (existing.status !== BOOKING_STATUS.CONFIRMED_ACTIVE) {
    throw validationErr_('Only active confirmed bookings can be extended.');
  }

  return handleCreateBooking_(token, {
    spaceId: existing.spaceId,
    bookingType: BOOKING_TYPES.RECURRING,
    durationUnit: p.durationUnit || existing.durationUnit,
    durationCount: p.durationCount || 1,
    startDate: existing.endDate,
    inspectionRequested: false,
    storagePurpose: 'Recurring extension of ' + existing.bookingId + ': ' + existing.storagePurpose
  });
}

function handleSubmitReview_(token, payload) {
  const auth = requireAuth_(token, [ROLES.RENTER, ROLES.ADMIN]);
  const p = payload || {};
  const bookingId = requireString_(p.bookingId, 'Booking ID', 3, 40);
  const rating = parseInt(p.rating, 10);
  if (!isFinite(rating) || rating < 1 || rating > 5) {
    throw validationErr_('Rating must be a whole number between 1 and 5.');
  }
  const comment = requireString_(p.comment, 'Review comment', 5, 800);

  const booking = findRowByField_(SHEETS.BOOKINGS, 'bookingId', bookingId);
  if (!booking) throw notFoundErr_('Booking not found.');
  if (booking.renterId !== auth.user.userId) {
    throw forbiddenErr_('Only the renter on this booking can submit a review.');
  }
  if (booking.status !== BOOKING_STATUS.COMPLETED) {
    throw validationErr_('Reviews can only be submitted after rental completion.');
  }

  const existingRev = findRowByField_(SHEETS.REVIEWS, 'bookingId', bookingId);
  if (existingRev) throw validationErr_('You have already reviewed this booking.');

  const reviewRow = {
    reviewId: generateId_('REV'),
    bookingId: bookingId,
    spaceId: booking.spaceId,
    renterId: auth.user.userId,
    rating: rating,
    comment: comment,
    status: 'PUBLISHED',
    createdAt: nowIso_()
  };
  appendRow_(SHEETS.REVIEWS, reviewRow);

  // Recalculate Space ratingAvg and reviewCount
  const allSpaceReviews = findRowsByField_(SHEETS.REVIEWS, 'spaceId', booking.spaceId)
    .filter(function (r) { return r.status === 'PUBLISHED'; });
  const sum = allSpaceReviews.reduce(function (acc, r) { return acc + Number(r.rating); }, 0);
  const avg = allSpaceReviews.length > 0 ? roundMoney_(sum / allSpaceReviews.length) : 0;

  updateRowById_(SHEETS.SPACES, 'spaceId', booking.spaceId, {
    ratingAvg: avg,
    reviewCount: allSpaceReviews.length,
    updatedAt: nowIso_()
  });

  return reviewRow;
}

/* ============================================================================
 * 5. NOTIFICATIONS, REFERRALS & SUPPORT
 * ========================================================================== */

function handleGetMyNotifications_(token) {
  const auth = requireAuth_(token);
  return findRowsByField_(SHEETS.NOTIFICATIONS, 'userId', auth.user.userId)
    .sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); })
    .slice(0, 50);
}

function handleMarkNotificationRead_(token, payload) {
  const auth = requireAuth_(token);
  const notificationId = requireString_(payload && payload.notificationId, 'Notification ID', 3, 40);
  const n = findRowByField_(SHEETS.NOTIFICATIONS, 'notificationId', notificationId);
  if (!n || n.userId !== auth.user.userId) throw notFoundErr_('Notification not found.');
  return updateRowById_(SHEETS.NOTIFICATIONS, 'notificationId', notificationId, { isRead: true });
}

function handleGetMyReferrals_(token) {
  const auth = requireAuth_(token);
  const refs = findRowsByField_(SHEETS.REFERRALS, 'referrerUserId', auth.user.userId);
  const users = getAllRows_(SHEETS.USERS);
  const nameMap = {};
  users.forEach(function (u) {
    nameMap[u.userId] = String(u.fullName || 'User').split(' ')[0];
  });

  return {
    referralCode: auth.user.referralCode,
    referrals: refs.map(function (r) {
      return {
        referralId: r.referralId,
        referredFirstName: nameMap[r.referredUserId] || 'User',
        rewardAmount: Number(r.rewardAmount || 0),
        status: r.status,
        createdAt: r.createdAt
      };
    })
  };
}

function handleSubmitSupportTicket_(token, payload) {
  const p = payload || {};
  let auth = null;
  if (token) auth = validateSession_(token);

  const name = auth ? auth.user.fullName : requireString_(p.name, 'Name', 2, 80);
  const email = auth ? auth.user.email : requireString_(p.email, 'Email', 5, 120).toLowerCase();
  if (!isValidEmail_(email)) throw validationErr_('Valid email is required.');

  checkRateLimit_('TICKET_' + email, 5, 900);

  const category = TICKET_CATEGORIES[p.category] ? p.category : TICKET_CATEGORIES.GENERAL;
  const subject = requireString_(p.subject, 'Subject', 4, 150);
  const message = requireString_(p.message, 'Message', 10, 2000);
  const ts = nowIso_();

  const ticketRow = {
    ticketId: generateId_('TKT'),
    userId: auth ? auth.user.userId : '',
    name: name,
    email: email,
    category: category,
    bookingId: String(p.bookingId || '').trim(),
    subject: subject,
    message: message,
    aiCategorySuggestion: '',
    status: TICKET_STATUS.OPEN,
    adminNotes: '',
    createdAt: ts,
    updatedAt: ts
  };

  const triage = aiTriageSupportTicket_(ticketRow);
  ticketRow.aiCategorySuggestion = triage.category + ' (' + triage.priority + ')';

  appendRow_(SHEETS.SUPPORT_TICKETS, ticketRow);
  return ticketRow;
}

function handleGetMySupportTickets_(token) {
  const auth = requireAuth_(token);
  return findRowsByField_(SHEETS.SUPPORT_TICKETS, 'userId', auth.user.userId)
    .sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); });
}

/* ============================================================================
 * 6. ADMIN & OPS COMMAND CENTRE
 * ========================================================================== */

function handleAdminDashboardData_(token) {
  requireAuth_(token, [ROLES.ADMIN, ROLES.OPS]);

  const users = getAllRows_(SHEETS.USERS);
  const spaces = getAllRows_(SHEETS.SPACES);
  const bookings = getAllRows_(SHEETS.BOOKINGS);
  const txns = getAllRows_(SHEETS.TRANSACTIONS);
  const tickets = getAllRows_(SHEETS.SUPPORT_TICKETS);
  const referrals = getAllRows_(SHEETS.REFERRALS);
  const auditLogs = getAllRows_(SHEETS.AUDIT_LOGS).slice(-40).reverse();
  const errorLogs = getAllRows_(SHEETS.ERROR_LOGS).slice(-30).reverse();

  let verifiedGmv = 0;
  let earnedCommission = 0;
  let unsettledHostPayouts = 0;
  txns.forEach(function (t) {
    if (t.verificationStatus === VERIFICATION_STATUS.VERIFIED) {
      verifiedGmv = roundMoney_(verifiedGmv + Number(t.grossAmount || 0));
      earnedCommission = roundMoney_(earnedCommission + Number(t.platformCommission || 0));
      if (t.hostPayoutStatus !== PAYOUT_STATUS.SETTLED) {
        unsettledHostPayouts = roundMoney_(unsettledHostPayouts + Number(t.hostPayoutAmount || 0));
      }
    }
  });

  const metrics = {
    totalUsers: users.length,
    pendingKyc: users.filter(function (u) { return u.kycStatus === KYC_STATUS.PENDING; }).length,
    totalSpaces: spaces.length,
    pendingSpaces: spaces.filter(function (s) { return s.approvalStatus === SPACE_APPROVAL.PENDING_REVIEW; }).length,
    approvedSpaces: spaces.filter(function (s) { return s.approvalStatus === SPACE_APPROVAL.APPROVED; }).length,
    totalBookings: bookings.length,
    activeBookings: bookings.filter(function (b) { return b.status === BOOKING_STATUS.CONFIRMED_ACTIVE; }).length,
    pendingPayments: bookings.filter(function (b) { return b.status === BOOKING_STATUS.PAYMENT_SUBMITTED; }).length,
    openTickets: tickets.filter(function (t) { return t.status === TICKET_STATUS.OPEN || t.status === TICKET_STATUS.IN_PROGRESS; }).length,
    verifiedGmv: verifiedGmv,
    earnedCommission: earnedCommission,
    unsettledHostPayouts: unsettledHostPayouts,
    remainingEmailQuota: getRemainingEmailQuota_()
  };

  return {
    metrics: metrics,
    users: users.map(sanitizeUserForClient_),
    spaces: spaces.map(function (s) { return formatPublicSpace_(s, true); }),
    bookings: bookings.slice().reverse(),
    transactions: txns.slice().reverse(),
    tickets: tickets.slice().reverse(),
    referrals: referrals.slice().reverse(),
    auditLogs: auditLogs,
    errorLogs: errorLogs
  };
}

function handleAdminModerateSpace_(token, payload) {
  const auth = requireAuth_(token, [ROLES.ADMIN, ROLES.OPS]);
  const p = payload || {};
  const spaceId = requireString_(p.spaceId, 'Space ID', 3, 40);
  const status = String(p.approvalStatus || '');
  if ([SPACE_APPROVAL.APPROVED, SPACE_APPROVAL.REJECTED, SPACE_APPROVAL.SUSPENDED].indexOf(status) === -1) {
    throw validationErr_('Invalid approval status.');
  }

  const updated = updateRowById_(SHEETS.SPACES, 'spaceId', spaceId, {
    approvalStatus: status,
    updatedAt: nowIso_()
  });
  if (!updated) throw notFoundErr_('Space not found.');

  createNotification_(
    updated.hostId,
    'Space Listing ' + status,
    'Your space "' + updated.title + '" status was updated to ' + status +
      (p.reason ? ' (' + p.reason + ')' : '.'),
    status === SPACE_APPROVAL.APPROVED ? NOTIFICATION_TYPES.SUCCESS : NOTIFICATION_TYPES.WARNING,
    spaceId
  );

  writeAuditLog_(auth.user.userId, auth.user.role, 'MODERATE_SPACE', 'SPACE', spaceId, {
    approvalStatus: status,
    reason: p.reason || ''
  });
  return formatPublicSpace_(updated, true);
}

function handleAdminVerifyKyc_(token, payload) {
  const auth = requireAuth_(token, [ROLES.ADMIN, ROLES.OPS]);
  const p = payload || {};
  const userId = requireString_(p.userId, 'User ID', 3, 40);
  const kycStatus = String(p.kycStatus || '');
  if ([KYC_STATUS.VERIFIED, KYC_STATUS.REJECTED].indexOf(kycStatus) === -1) {
    throw validationErr_('Invalid KYC status.');
  }

  const updated = updateRowById_(SHEETS.USERS, 'userId', userId, {
    kycStatus: kycStatus,
    updatedAt: nowIso_()
  });
  if (!updated) throw notFoundErr_('User not found.');

  createNotification_(
    userId,
    'Identity Verification ' + kycStatus,
    'Your verification status is now ' + kycStatus + '.',
    kycStatus === KYC_STATUS.VERIFIED ? NOTIFICATION_TYPES.SUCCESS : NOTIFICATION_TYPES.WARNING,
    userId
  );
  writeAuditLog_(auth.user.userId, auth.user.role, 'VERIFY_KYC', 'USER', userId, { kycStatus: kycStatus });
  return sanitizeUserForClient_(updated);
}

function handleAdminVerifyPayment_(token, payload) {
  const auth = requireAuth_(token, [ROLES.ADMIN]); // Strict ADMIN-only human checkpoint
  const p = payload || {};
  const bookingId = requireString_(p.bookingId, 'Booking ID', 3, 40);
  const decision = String(p.decision || '').toUpperCase(); // VERIFY or REJECT
  if (decision !== 'VERIFY' && decision !== 'REJECT') {
    throw validationErr_('Decision must be VERIFY or REJECT.');
  }

  return withScriptLock_(function () {
    const booking = findRowByField_(SHEETS.BOOKINGS, 'bookingId', bookingId);
    if (!booking) throw notFoundErr_('Booking not found.');
    if (booking.status !== BOOKING_STATUS.PAYMENT_SUBMITTED) {
      throw validationErr_('Booking is not in PAYMENT_SUBMITTED state.');
    }

    const ts = nowIso_();
    if (decision === 'REJECT') {
      const rejectedBooking = updateRowById_(SHEETS.BOOKINGS, 'bookingId', bookingId, {
        status: BOOKING_STATUS.APPROVED_AWAITING_PAYMENT,
        updatedAt: ts
      });
      createNotification_(
        booking.renterId,
        'Payment Proof Rejected (' + bookingId + ')',
        'Admin could not verify your payment reference (' + (p.note || 're-upload valid proof') + ').',
        NOTIFICATION_TYPES.WARNING,
        bookingId
      );
      writeAuditLog_(auth.user.userId, auth.user.role, 'REJECT_PAYMENT', 'BOOKING', bookingId, { note: p.note || '' });
      return { booking: rejectedBooking };
    }

    // VERIFY -> Create deterministic ledger transaction & confirm booking
    const txnRow = {
      txnId: generateId_('TXN'),
      bookingId: bookingId,
      renterId: booking.renterId,
      hostId: booking.hostId,
      grossAmount: Number(booking.totalRenterPayable),
      platformCommission: Number(booking.platformTotalCommission),
      hostPayoutAmount: Number(booking.hostNetPayout),
      securityDepositHeld: Number(booking.securityDeposit),
      paymentMethodNote: String(booking.paymentReference || 'Manual Ref'),
      verificationStatus: VERIFICATION_STATUS.VERIFIED,
      verifiedByAdminId: auth.user.userId,
      verifiedAt: ts,
      hostPayoutStatus: PAYOUT_STATUS.UNPAID,
      hostPayoutRef: '',
      hostPayoutAt: '',
      createdAt: ts
    };
    appendRow_(SHEETS.TRANSACTIONS, txnRow);

    const space = findRowByField_(SHEETS.SPACES, 'spaceId', booking.spaceId) || {};
    const renter = findRowByField_(SHEETS.USERS, 'userId', booking.renterId);
    const host = findRowByField_(SHEETS.USERS, 'userId', booking.hostId);

    let calendarEventId = booking.calendarEventId || '';
    if (!calendarEventId && renter && host) {
      const moveInStart = booking.startDate + 'T09:00:00.000Z';
      const moveInEnd = booking.startDate + 'T10:00:00.000Z';
      const calRes = createSpaceCalendarEvent_(
        'Storage Move-In: ' + (space.title || booking.spaceId) + ' [' + bookingId + ']',
        moveInStart,
        moveInEnd,
        'Confirmed storage booking from ' + booking.startDate + ' to ' + booking.endDate + '.',
        space.fullAddress || (space.area + ', ' + space.city),
        [renter.email, host.email]
      );
      if (calRes.created) calendarEventId = calRes.eventId;
    }

    const confirmed = updateRowById_(SHEETS.BOOKINGS, 'bookingId', bookingId, {
      status: BOOKING_STATUS.CONFIRMED_ACTIVE,
      calendarEventId: calendarEventId,
      updatedAt: ts
    });

    if (renter) {
      createNotification_(
        renter.userId,
        'Booking Confirmed (' + bookingId + ')',
        'Your payment was verified. Storage is confirmed from ' + booking.startDate + ' to ' + booking.endDate + '.',
        NOTIFICATION_TYPES.SUCCESS,
        bookingId
      );
      sendBookingStatusEmail_(
        renter.email,
        renter.fullName,
        confirmed,
        space.title || 'Space',
        'Your payment has been verified and your booking is now CONFIRMED_ACTIVE.'
      );
    }
    if (host) {
      createNotification_(
        host.userId,
        'Booking Confirmed & Funded (' + bookingId + ')',
        'Payment verified for ' + booking.startDate + ' to ' + booking.endDate + '. Net payout: ' + booking.hostNetPayout,
        NOTIFICATION_TYPES.SUCCESS,
        bookingId
      );
      sendBookingStatusEmail_(
        host.email,
        host.fullName,
        confirmed,
        space.title || 'Space',
        'Renter payment has been verified. Please prepare space access for move-in on ' + booking.startDate + '.'
      );
    }

    writeAuditLog_(auth.user.userId, auth.user.role, 'VERIFY_PAYMENT_CONFIRM_BOOKING', 'TRANSACTION', txnRow.txnId, {
      bookingId: bookingId,
      platformCommission: txnRow.platformCommission
    });

    return { booking: confirmed, transaction: txnRow };
  });
}

function handleAdminCompleteAndSettle_(token, payload) {
  const auth = requireAuth_(token, [ROLES.ADMIN]); // Strict ADMIN-only
  const p = payload || {};
  const bookingId = requireString_(p.bookingId, 'Booking ID', 3, 40);
  const markBookingCompleted = Boolean(p.markBookingCompleted);
  const settleHostPayout = Boolean(p.settleHostPayout);
  const hostPayoutRef = String(p.hostPayoutRef || '').trim();

  const booking = findRowByField_(SHEETS.BOOKINGS, 'bookingId', bookingId);
  if (!booking) throw notFoundErr_('Booking not found.');

  const ts = nowIso_();
  let updatedBooking = booking;
  if (markBookingCompleted && booking.status === BOOKING_STATUS.CONFIRMED_ACTIVE) {
    updatedBooking = updateRowById_(SHEETS.BOOKINGS, 'bookingId', bookingId, {
      status: BOOKING_STATUS.COMPLETED,
      updatedAt: ts
    });

    // Qualify referral if this is the renter's first completed booking
    const refRow = findRowByField_(SHEETS.REFERRALS, 'referredUserId', booking.renterId);
    if (refRow && refRow.status === REFERRAL_STATUS.REGISTERED && !refRow.qualifyingBookingId) {
      updateRowById_(SHEETS.REFERRALS, 'referralId', refRow.referralId, {
        qualifyingBookingId: bookingId,
        status: REFERRAL_STATUS.QUALIFIED,
        updatedAt: ts
      });
      createNotification_(
        refRow.referrerUserId,
        'Referral Qualified!',
        'Your referred user completed a rental. Reward (' + refRow.rewardAmount + ') is pending admin approval.',
        NOTIFICATION_TYPES.SUCCESS,
        refRow.referralId
      );
    }
  }

  let updatedTxn = findRowByField_(SHEETS.TRANSACTIONS, 'bookingId', bookingId);
  if (settleHostPayout && updatedTxn) {
    if (!hostPayoutRef) throw validationErr_('Host payout reference is required to mark settled.');
    updatedTxn = updateRowById_(SHEETS.TRANSACTIONS, 'txnId', updatedTxn.txnId, {
      hostPayoutStatus: PAYOUT_STATUS.SETTLED,
      hostPayoutRef: hostPayoutRef,
      hostPayoutAt: ts
    });
    createNotification_(
      booking.hostId,
      'Host Payout Settled (' + bookingId + ')',
      'Your payout of ' + updatedTxn.hostPayoutAmount + ' has been settled. Ref: ' + hostPayoutRef,
      NOTIFICATION_TYPES.SUCCESS,
      updatedTxn.txnId
    );
  }

  writeAuditLog_(auth.user.userId, auth.user.role, 'COMPLETE_OR_SETTLE', 'BOOKING', bookingId, {
    markBookingCompleted: markBookingCompleted,
    settleHostPayout: settleHostPayout,
    hostPayoutRef: hostPayoutRef
  });

  return { booking: updatedBooking, transaction: updatedTxn };
}

function handleAdminUpdateUser_(token, payload) {
  const auth = requireAuth_(token, [ROLES.ADMIN]);
  const p = payload || {};
  const userId = requireString_(p.userId, 'User ID', 3, 40);
  if (userId === auth.user.userId && p.status === USER_STATUS.SUSPENDED) {
    throw validationErr_('You cannot suspend your own administrator account.');
  }

  const updates = { updatedAt: nowIso_() };
  if (p.status && [USER_STATUS.ACTIVE, USER_STATUS.SUSPENDED].indexOf(p.status) !== -1) {
    updates.status = p.status;
  }
  if (p.role && ROLES[p.role]) {
    if (userId === auth.user.userId && p.role !== ROLES.ADMIN) {
      throw validationErr_('You cannot demote your own administrator role.');
    }
    updates.role = p.role;
  }
  if (p.emailVerified !== undefined) {
    updates.emailVerified = Boolean(p.emailVerified);
  }

  const updated = updateRowById_(SHEETS.USERS, 'userId', userId, updates);
  if (!updated) throw notFoundErr_('User not found.');

  if (updates.status === USER_STATUS.SUSPENDED) {
    revokeAllUserSessions_(userId);
  }
  writeAuditLog_(auth.user.userId, auth.user.role, 'ADMIN_UPDATE_USER', 'USER', userId, updates);
  return sanitizeUserForClient_(updated);
}

function handleAdminUpdateSupportTicket_(token, payload) {
  const auth = requireAuth_(token, [ROLES.ADMIN, ROLES.OPS]);
  const p = payload || {};
  const ticketId = requireString_(p.ticketId, 'Ticket ID', 3, 40);
  const status = TICKET_STATUS[p.status] ? p.status : TICKET_STATUS.IN_PROGRESS;
  const adminNotes = String(p.adminNotes || '');

  const updated = updateRowById_(SHEETS.SUPPORT_TICKETS, 'ticketId', ticketId, {
    status: status,
    adminNotes: adminNotes,
    updatedAt: nowIso_()
  });
  if (!updated) throw notFoundErr_('Ticket not found.');

  if (updated.userId) {
    createNotification_(
      updated.userId,
      'Support Ticket Updated (' + ticketId + ')',
      'Status: ' + status + (adminNotes ? ' — ' + adminNotes : ''),
      NOTIFICATION_TYPES.INFO,
      ticketId
    );
  }
  writeAuditLog_(auth.user.userId, auth.user.role, 'UPDATE_SUPPORT_TICKET', 'TICKET', ticketId, { status: status });
  return updated;
}

function handleAdminApproveReferral_(token, payload) {
  const auth = requireAuth_(token, [ROLES.ADMIN]);
  const p = payload || {};
  const referralId = requireString_(p.referralId, 'Referral ID', 3, 40);
  const status = String(p.status || '');
  if ([REFERRAL_STATUS.REWARD_APPROVED, REFERRAL_STATUS.REWARD_PAID].indexOf(status) === -1) {
    throw validationErr_('Invalid referral approval status.');
  }

  const existing = findRowByField_(SHEETS.REFERRALS, 'referralId', referralId);
  if (!existing) throw notFoundErr_('Referral not found.');
  if (existing.status === REFERRAL_STATUS.REGISTERED) {
    throw validationErr_('Referral has not qualified with a completed booking yet.');
  }

  const updated = updateRowById_(SHEETS.REFERRALS, 'referralId', referralId, {
    status: status,
    updatedAt: nowIso_()
  });
  writeAuditLog_(auth.user.userId, auth.user.role, 'APPROVE_REFERRAL_REWARD', 'REFERRAL', referralId, { status: status });
  return updated;
}

function handleAdminGetReports_(token, payload) {
  requireAuth_(token, [ROLES.ADMIN, ROLES.OPS]);
  const p = payload || {};
  const fromDate = p.fromDate ? String(p.fromDate) : '2000-01-01';
  const toDate = p.toDate ? String(p.toDate) : '2099-12-31';

  const txns = getAllRows_(SHEETS.TRANSACTIONS).filter(function (t) {
    const d = String(t.createdAt).substring(0, 10);
    return d >= fromDate && d <= toDate;
  });

  let totalGross = 0;
  let totalCommission = 0;
  let totalHostPayouts = 0;
  let totalSettledPayouts = 0;

  txns.forEach(function (t) {
    if (t.verificationStatus === VERIFICATION_STATUS.VERIFIED) {
      totalGross = roundMoney_(totalGross + Number(t.grossAmount || 0));
      totalCommission = roundMoney_(totalCommission + Number(t.platformCommission || 0));
      totalHostPayouts = roundMoney_(totalHostPayouts + Number(t.hostPayoutAmount || 0));
      if (t.hostPayoutStatus === PAYOUT_STATUS.SETTLED) {
        totalSettledPayouts = roundMoney_(totalSettledPayouts + Number(t.hostPayoutAmount || 0));
      }
    }
  });

  const csv = toCsvString_(SHEET_HEADERS.Transactions, txns);

  return {
    fromDate: fromDate,
    toDate: toDate,
    summary: {
      transactionCount: txns.length,
      totalGross: totalGross,
      totalCommission: totalCommission,
      totalHostPayouts: totalHostPayouts,
      totalSettledPayouts: totalSettledPayouts
    },
    transactions: txns,
    csvExport: csv
  };
}

function handleAdminUpdateSettings_(token, payload) {
  const auth = requireAuth_(token, [ROLES.ADMIN]);
  const p = payload || {};
  const allowedKeys = DEFAULT_SETTINGS.map(function (d) { return d[0]; });
  const updatedList = [];

  Object.keys(p).forEach(function (key) {
    if (allowedKeys.indexOf(key) !== -1) {
      if (key === 'HOST_COMMISSION_PCT' || key === 'RENTER_SERVICE_FEE_PCT') {
        const pct = Number(p[key]);
        if (!isFinite(pct) || pct < 0 || pct > 50) {
          throw validationErr_(key + ' must be between 0 and 50.');
        }
      }
      updatedList.push(upsertSetting_(key, p[key], auth.user.userId));
    }
  });

  writeAuditLog_(auth.user.userId, auth.user.role, 'UPDATE_SYSTEM_SETTINGS', 'SETTINGS', 'SYSTEM', p);
  return handleGetPublicConfig_();
}

function handleAdminResolveError_(token, payload) {
  const auth = requireAuth_(token, [ROLES.ADMIN, ROLES.OPS]);
  const errorId = requireString_(payload && payload.errorId, 'Error ID', 3, 40);
  const updated = updateRowById_(SHEETS.ERROR_LOGS, 'errorId', errorId, { resolved: true });
  if (!updated) throw notFoundErr_('Error log not found.');
  writeAuditLog_(auth.user.userId, auth.user.role, 'RESOLVE_ERROR_LOG', 'ERROR_LOG', errorId, {});
  return updated;
}
