/**
 * Security.gs
 * Authentication, salted iterated hashing, session management,
 * RBAC enforcement, rate limiting, validation, and audit logging.
 */

/**
 * Converts byte array from Utilities.computeDigest to lowercase hex string.
 */
function bytesToHex_(bytes) {
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    const unsigned = bytes[i] < 0 ? bytes[i] + 256 : bytes[i];
    const h = unsigned.toString(16);
    hex += (h.length === 1 ? '0' + h : h);
  }
  return hex;
}

/**
 * Computes single-pass SHA-256 hex digest.
 */
function sha256Hex_(input) {
  const bytes = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    String(input),
    Utilities.Charset.UTF_8
  );
  return bytesToHex_(bytes);
}

/**
 * Constant-time string comparison to mitigate timing side-channels.
 */
function constantTimeEquals_(a, b) {
  const strA = String(a || '');
  const strB = String(b || '');
  if (strA.length !== strB.length) return false;
  let diff = 0;
  for (let i = 0; i < strA.length; i++) {
    diff |= strA.charCodeAt(i) ^ strB.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Generates a cryptographic random hex salt.
 */
function generateSalt_() {
  return sha256Hex_(Utilities.getUuid() + '|' + Date.now() + '|' + Math.random());
}

/**
 * Computes salted + peppered iterated SHA-256 password hash.
 */
function hashPassword_(plainPassword, salt) {
  const pepper = getOrCreatePepperSecret_();
  let digest = sha256Hex_(salt + ':' + plainPassword + ':' + pepper);
  for (let i = 1; i < APP_CONFIG.PBKDF_ITERATIONS; i++) {
    digest = sha256Hex_(digest + ':' + salt + ':' + pepper);
  }
  return digest;
}

/**
 * Verifies a plaintext password against stored salt and hash.
 */
function verifyPassword_(plainPassword, salt, expectedHash) {
  if (!plainPassword || !salt || !expectedHash) return false;
  const computed = hashPassword_(plainPassword, salt);
  return constantTimeEquals_(computed, expectedHash);
}

/**
 * Hashes opaque session tokens or OTP codes before storing in Sheets.
 */
function hashToken_(rawToken) {
  const pepper = getOrCreatePepperSecret_();
  return sha256Hex_(String(rawToken) + ':' + pepper);
}

/**
 * Generates a 6-digit numeric OTP string.
 */
function generateOtpCode_() {
  // Derive numeric value from UUID + timestamp entropy
  const hex = sha256Hex_(Utilities.getUuid() + ':' + Date.now()).substring(0, 8);
  const num = parseInt(hex, 16) % 900000 + 100000;
  return String(num);
}

/**
 * Creates a persistent server-side session and returns the raw token for the client.
 */
function createSession_(userObj, userAgent) {
  const rawToken = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  const tokenHash = hashToken_(rawToken);
  const now = new Date();
  const expires = new Date(now.getTime() + APP_CONFIG.SESSION_TTL_HOURS * 3600 * 1000);
  const sessionId = generateId_('SES');

  appendRow_(SHEETS.SESSIONS, {
    sessionId: sessionId,
    userId: userObj.userId,
    tokenHash: tokenHash,
    role: userObj.role,
    expiresAt: expires.toISOString(),
    createdAt: now.toISOString(),
    userAgentHash: userAgent ? sha256Hex_(userAgent).substring(0, 16) : ''
  });

  return {
    token: rawToken,
    sessionId: sessionId,
    expiresAt: expires.toISOString()
  };
}

/**
 * Validates a raw session token against Sessions and Users sheets.
 * Returns { user, session } or null.
 */
function validateSession_(rawToken) {
  if (!rawToken || typeof rawToken !== 'string') return null;
  const tokenHash = hashToken_(rawToken);
  const session = findRowByField_(SHEETS.SESSIONS, 'tokenHash', tokenHash);
  if (!session) return null;

  const nowMs = Date.now();
  const expMs = new Date(session.expiresAt).getTime();
  if (isNaN(expMs) || expMs <= nowMs) {
    deleteRowById_(SHEETS.SESSIONS, 'sessionId', session.sessionId);
    return null;
  }

  const user = findRowByField_(SHEETS.USERS, 'userId', session.userId);
  if (!user || user.status !== USER_STATUS.ACTIVE) {
    return null;
  }

  return { user: user, session: session };
}

/**
 * Revokes a single session by raw token.
 */
function revokeSession_(rawToken) {
  if (!rawToken) return false;
  const tokenHash = hashToken_(rawToken);
  const session = findRowByField_(SHEETS.SESSIONS, 'tokenHash', tokenHash);
  if (!session) return false;
  return deleteRowById_(SHEETS.SESSIONS, 'sessionId', session.sessionId);
}

/**
 * Revokes all active sessions for a user (used on password reset/suspension).
 */
function revokeAllUserSessions_(userId) {
  return deleteRowsWhere_(SHEETS.SESSIONS, function (row) {
    return String(row.userId) === String(userId);
  });
}

/**
 * Checks whether a user role satisfies at least one allowed role.
 * ROLES.BOTH satisfies RENTER and HOST permissions.
 */
function userHasAnyRole_(userRole, allowedRoles) {
  if (!allowedRoles || allowedRoles.length === 0) return true;
  if (allowedRoles.indexOf(userRole) !== -1) return true;
  if (userRole === ROLES.BOTH) {
    if (allowedRoles.indexOf(ROLES.RENTER) !== -1 || allowedRoles.indexOf(ROLES.HOST) !== -1) {
      return true;
    }
  }
  return false;
}

/**
 * Authoritative backend RBAC guard.
 * Throws structured Error prefixed with AUTH_UNAUTHORIZED or AUTH_FORBIDDEN.
 */
function requireAuth_(rawToken, allowedRoles) {
  const auth = validateSession_(rawToken);
  if (!auth) {
    const err = new Error('Authentication required. Please log in again.');
    err.code = 'UNAUTHORIZED';
    throw err;
  }
  if (allowedRoles && allowedRoles.length > 0 && !userHasAnyRole_(auth.user.role, allowedRoles)) {
    const err = new Error('You do not have permission to perform this action.');
    err.code = 'FORBIDDEN';
    throw err;
  }
  return auth;
}

/**
 * Strips sensitive credential fields from a User record before sending to client.
 */
function sanitizeUserForClient_(userRow) {
  if (!userRow) return null;
  return {
    userId: userRow.userId,
    email: userRow.email,
    fullName: userRow.fullName,
    phone: userRow.phone,
    role: userRow.role,
    kycStatus: userRow.kycStatus,
    kycDocDriveId: userRow.kycDocDriveId || '',
    referralCode: userRow.referralCode,
    referredBy: userRow.referredBy || '',
    emailVerified: toBool_(userRow.emailVerified),
    status: userRow.status,
    createdAt: userRow.createdAt,
    updatedAt: userRow.updatedAt
  };
}

/**
 * Cache-backed sliding window rate limiter.
 * Throws RATE_LIMITED error if limit exceeded.
 */
function checkRateLimit_(bucketKey, maxAttempts, windowSeconds) {
  const cache = CacheService.getScriptCache();
  const key = 'RL_' + sha256Hex_(bucketKey).substring(0, 24);
  const currentRaw = cache.get(key);
  const count = currentRaw ? parseInt(currentRaw, 10) : 0;

  if (count >= maxAttempts) {
    const err = new Error('Too many attempts. Please wait a few minutes before trying again.');
    err.code = 'RATE_LIMITED';
    throw err;
  }
  cache.put(key, String(count + 1), windowSeconds);
}

/**
 * Resets a rate-limit bucket (e.g., on successful login).
 */
function resetRateLimit_(bucketKey) {
  const key = 'RL_' + sha256Hex_(bucketKey).substring(0, 24);
  invalidateCache_(key);
}

/**
 * Validation helpers.
 */
function isValidEmail_(email) {
  if (typeof email !== 'string') return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

function validatePasswordStrength_(password) {
  if (typeof password !== 'string' || password.length < 8) {
    const err = new Error('Password must be at least 8 characters long.');
    err.code = 'VALIDATION_ERROR';
    throw err;
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    const err = new Error('Password must contain both letters and numbers.');
    err.code = 'VALIDATION_ERROR';
    throw err;
  }
}

function requireString_(value, fieldName, minLen, maxLen) {
  const str = value !== null && value !== undefined ? String(value).trim() : '';
  if (str.length < (minLen || 1)) {
    const err = new Error(fieldName + ' is required.');
    err.code = 'VALIDATION_ERROR';
    throw err;
  }
  if (maxLen && str.length > maxLen) {
    const err = new Error(fieldName + ' must not exceed ' + maxLen + ' characters.');
    err.code = 'VALIDATION_ERROR';
    throw err;
  }
  return str;
}

function requirePositiveNumber_(value, fieldName) {
  const num = Number(value);
  if (!isFinite(num) || num <= 0) {
    const err = new Error(fieldName + ' must be greater than zero.');
    err.code = 'VALIDATION_ERROR';
    throw err;
  }
  return num;
}

function requireNonNegativeNumber_(value, fieldName) {
  const num = Number(value);
  if (!isFinite(num) || num < 0) {
    const err = new Error(fieldName + ' must be zero or greater.');
    err.code = 'VALIDATION_ERROR';
    throw err;
  }
  return num;
}

/**
 * Appends an immutable audit trail record to AuditLogs.
 */
function writeAuditLog_(actorUserId, actorRole, action, entityType, entityId, detailsObj) {
  try {
    appendRow_(SHEETS.AUDIT_LOGS, {
      logId: generateId_('AUD'),
      actorUserId: actorUserId || 'SYSTEM',
      actorRole: actorRole || 'SYSTEM',
      action: String(action),
      entityType: String(entityType || ''),
      entityId: String(entityId || ''),
      detailsJson: JSON.stringify(detailsObj || {}),
      timestamp: nowIso_()
    });
  } catch (err) {
    logErrorSafe_('writeAuditLog_', err, { action: action, entityId: entityId });
  }
}

/**
 * Generates a unique referral code for a new user.
 */
function generateReferralCode_(fullName) {
  const prefix = String(fullName || 'USM')
    .replace(/[^A-Za-z]/g, '')
    .toUpperCase()
    .substring(0, 4)
    .padEnd(3, 'X');
  const suffix = Utilities.getUuid().replace(/-/g, '').substring(0, 5).toUpperCase();
  return prefix + suffix;
}

/**
 * Server-side-only utility (run manually from Apps Script Editor)
 * to create the initial Super Admin account safely without exposing secrets in code.
 * Before running, set INITIAL_ADMIN_EMAIL in Script Properties or pass arguments via a temporary wrapper.
 */
function createInitialAdmin(email, fullName, phone, plainPassword) {
  const adminEmail = (email || getScriptProp_(PROP_KEYS.INITIAL_ADMIN_EMAIL, '')).trim().toLowerCase();
  if (!isValidEmail_(adminEmail)) {
    throw new Error('Provide a valid admin email or set INITIAL_ADMIN_EMAIL in Script Properties.');
  }
  const existing = findRowByField_(SHEETS.USERS, 'email', adminEmail);
  if (existing) {
    const updated = updateRowById_(SHEETS.USERS, 'userId', existing.userId, {
      role: ROLES.ADMIN,
      emailVerified: true,
      kycStatus: KYC_STATUS.VERIFIED,
      status: USER_STATUS.ACTIVE,
      updatedAt: nowIso_()
    });
    writeAuditLog_('SCRIPT_OWNER', 'SYSTEM', 'PROMOTE_ADMIN', 'USER', existing.userId, { email: adminEmail });
    return sanitizeUserForClient_(updated);
  }

  const pwd = plainPassword || ('Admin#' + Utilities.getUuid().substring(0, 8));
  validatePasswordStrength_(pwd);
  const salt = generateSalt_();
  const passwordHash = hashPassword_(pwd, salt);
  const ts = nowIso_();
  const newUser = {
    userId: generateId_('USR'),
    email: adminEmail,
    passwordHash: passwordHash,
    salt: salt,
    fullName: fullName || 'Platform Administrator',
    phone: phone || '0000000000',
    role: ROLES.ADMIN,
    kycStatus: KYC_STATUS.VERIFIED,
    kycDocDriveId: '',
    referralCode: generateReferralCode_(fullName || 'ADMIN'),
    referredBy: '',
    otpHash: '',
    otpExpiresAt: '',
    emailVerified: true,
    status: USER_STATUS.ACTIVE,
    createdAt: ts,
    updatedAt: ts
  };
  appendRow_(SHEETS.USERS, newUser);
  writeAuditLog_('SCRIPT_OWNER', 'SYSTEM', 'CREATE_INITIAL_ADMIN', 'USER', newUser.userId, { email: adminEmail });
  return {
    user: sanitizeUserForClient_(newUser),
    note: plainPassword ? 'Created with supplied password.' : 'Generated initial password: ' + pwd + ' (change immediately after login!)'
  };
}
