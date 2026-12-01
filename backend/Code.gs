/**
 * Code.gs
 * Web App entry points (doGet / doPost), action routing,
 * and scheduled automation triggers for Unused Space Marketplace.
 */

/**
 * HTTP GET handler: health check and lightweight public config read.
 */
function doGet(e) {
  try {
    const action = e && e.parameter ? e.parameter.action : '';
    if (action === 'getPublicConfig') {
      return okResponse_(handleGetPublicConfig_());
    }
    return okResponse_({
      service: APP_CONFIG.APP_NAME + ' API',
      status: 'ONLINE',
      version: APP_CONFIG.API_VERSION
    });
  } catch (err) {
    logErrorSafe_('doGet', err, {});
    return errorResponse_('INTERNAL_ERROR', err.message);
  }
}

/**
 * HTTP POST handler: unified JSON RPC router.
 * Frontend sends Content-Type: text/plain;charset=utf-8 to avoid browser CORS preflight.
 */
function doPost(e) {
  let actionName = 'UNKNOWN';
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return errorResponse_('BAD_REQUEST', 'Empty request body.');
    }

    const req = safeJsonParse_(e.postData.contents, null);
    if (!req || !req.action) {
      return errorResponse_('BAD_REQUEST', 'Invalid JSON payload or missing action.');
    }

    actionName = String(req.action);
    const token = req.token ? String(req.token) : '';
    const payload = req.payload || {};
    const meta = req.meta || {};

    const result = routeAction_(actionName, token, payload, meta);
    return okResponse_(result);
  } catch (err) {
    const code = err && err.code ? err.code : 'INTERNAL_ERROR';
    if (code === 'INTERNAL_ERROR') {
      logErrorSafe_('doPost:' + actionName, err, {});
    }
    return errorResponse_(code, err && err.message ? err.message : 'Unexpected server error.');
  }
}

/**
 * Routes validated action names to their authoritative service handlers.
 */
function routeAction_(action, token, payload, meta) {
  switch (action) {
    // --- Public Discovery ---
    case 'getPublicConfig':
      return handleGetPublicConfig_();
    case 'searchSpaces':
      return handleSearchSpaces_(payload);
    case 'getSpaceDetails':
      return handleGetSpaceDetails_(token, payload);
    case 'aiParseSearch':
      return aiParseSearchQuery_(token || 'PUBLIC', payload && payload.query);
    case 'submitSupportTicket':
      return handleSubmitSupportTicket_(token, payload);

    // --- Authentication ---
    case 'register':
      return handleRegister_(payload);
    case 'verifyEmailOtp':
      return handleVerifyEmailOtp_(payload, meta);
    case 'resendOtp':
      return handleResendOtp_(payload);
    case 'login':
      return handleLogin_(payload, meta);
    case 'logout':
      return { loggedOut: revokeSession_(token) };
    case 'requestPasswordReset':
      return handleRequestPasswordReset_(payload);
    case 'confirmPasswordReset':
      return handleConfirmPasswordReset_(payload);

    // --- Profile & Files ---
    case 'getMyProfile': {
      const auth = requireAuth_(token);
      return sanitizeUserForClient_(auth.user);
    }
    case 'updateMyProfile':
      return handleUpdateMyProfile_(token, payload);
    case 'uploadFile': {
      const auth = requireAuth_(token);
      return uploadBase64File_(
        payload.category,
        payload.fileName,
        payload.mimeType,
        payload.base64Data,
        auth.user.userId
      );
    }
    case 'getPrivateFile': {
      const auth = requireAuth_(token);
      return getPrivateFileDataUri_(payload.driveFileId, auth.user);
    }

    // --- Host Space Management ---
    case 'getMySpaces':
      return handleGetMySpaces_(token);
    case 'createSpace':
      return handleCreateSpace_(token, payload);
    case 'updateSpace':
      return handleUpdateSpace_(token, payload);
    case 'addSpaceBlackout':
      return handleAddSpaceBlackout_(token, payload);
    case 'deleteSpaceBlackout':
      return handleDeleteSpaceBlackout_(token, payload);
    case 'aiEnhanceListing': {
      const auth = requireAuth_(token, [ROLES.HOST, ROLES.ADMIN]);
      return aiEnhanceListing_(auth.user.userId, payload || {});
    }

    // --- Bookings & Reviews ---
    case 'createBooking':
      return handleCreateBooking_(token, payload);
    case 'getMyBookings':
      return handleGetMyBookings_(token);
    case 'hostRespondBooking':
      return handleHostRespondBooking_(token, payload);
    case 'submitPaymentProof':
      return handleSubmitPaymentProof_(token, payload);
    case 'cancelBooking':
      return handleCancelBooking_(token, payload);
    case 'requestBookingExtension':
      return handleRequestBookingExtension_(token, payload);
    case 'submitReview':
      return handleSubmitReview_(token, payload);

    // --- Notifications, Referrals & User Tickets ---
    case 'getMyNotifications':
      return handleGetMyNotifications_(token);
    case 'markNotificationRead':
      return handleMarkNotificationRead_(token, payload);
    case 'getMyReferrals':
      return handleGetMyReferrals_(token);
    case 'getMySupportTickets':
      return handleGetMySupportTickets_(token);

    // --- Admin & Ops Command Centre ---
    case 'adminGetDashboard':
      return handleAdminDashboardData_(token);
    case 'adminModerateSpace':
      return handleAdminModerateSpace_(token, payload);
    case 'adminVerifyKyc':
      return handleAdminVerifyKyc_(token, payload);
    case 'adminVerifyPayment':
      return handleAdminVerifyPayment_(token, payload);
    case 'adminCompleteAndSettle':
      return handleAdminCompleteAndSettle_(token, payload);
    case 'adminUpdateUser':
      return handleAdminUpdateUser_(token, payload);
    case 'adminUpdateSupportTicket':
      return handleAdminUpdateSupportTicket_(token, payload);
    case 'adminApproveReferral':
      return handleAdminApproveReferral_(token, payload);
    case 'adminGetReports':
      return handleAdminGetReports_(token, payload);
    case 'adminUpdateSettings':
      return handleAdminUpdateSettings_(token, payload);
    case 'adminResolveError':
      return handleAdminResolveError_(token, payload);
    case 'adminGetAiDigest': {
      const auth = requireAuth_(token, [ROLES.ADMIN, ROLES.OPS]);
      const dash = handleAdminDashboardData_(token);
      return aiGenerateOpsDigest_(auth.user.userId, dash.metrics);
    }
    case 'adminTriageTicket': {
      requireAuth_(token, [ROLES.ADMIN, ROLES.OPS]);
      const tkt = findRowByField_(SHEETS.SUPPORT_TICKETS, 'ticketId', payload.ticketId);
      if (!tkt) throw notFoundErr_('Ticket not found.');
      return aiTriageSupportTicket_(tkt);
    }
    case 'adminRunMaintenance': {
      const auth = requireAuth_(token, [ROLES.ADMIN]);
      const task = String(payload.task || '').toUpperCase();
      if (task === 'HOURLY') return runHourlyMaintenance();
      if (task === 'DAILY') return runDailyMaintenance();
      if (task === 'BACKUP') return runBackupToDrive_(auth.user.userId);
      throw validationErr_('Unknown maintenance task. Use HOURLY, DAILY, or BACKUP.');
    }

    default: {
      const err = new Error('Unknown API action: ' + action);
      err.code = 'BAD_REQUEST';
      throw err;
    }
  }
}

/* ============================================================================
 * SCHEDULED AUTOMATION TRIGGERS
 * ========================================================================== */

/**
 * Installs the 3 consolidated time-driven automation triggers idempotently.
 * Run once from Apps Script editor during setup.
 */
function installTriggers() {
  const managedHandlers = ['runHourlyMaintenance', 'runDailyMaintenance', 'runWeeklyBackup'];
  const existing = ScriptApp.getProjectTriggers();

  existing.forEach(function (t) {
    if (managedHandlers.indexOf(t.getHandlerFunction()) !== -1) {
      ScriptApp.deleteTrigger(t);
    }
  });

  ScriptApp.newTrigger('runHourlyMaintenance').timeBased().everyHours(1).create();
  ScriptApp.newTrigger('runDailyMaintenance').timeBased().everyDays(1).atHour(3).create();
  ScriptApp.newTrigger('runWeeklyBackup').timeBased().onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(2).create();

  writeAuditLog_('SCRIPT_OWNER', 'SYSTEM', 'INSTALL_TRIGGERS', 'SYSTEM', 'TRIGGERS', {
    installed: managedHandlers
  });
  return { installed: managedHandlers };
}

/**
 * Hourly Automation: Expires stale unresponded host booking requests (>48h).
 */
function runHourlyMaintenance() {
  let expiredCount = 0;
  try {
    const cutoffMs = Date.now() - APP_CONFIG.HOST_DECISION_EXPIRY_HOURS * 3600000;
    const bookings = getAllRows_(SHEETS.BOOKINGS);

    bookings.forEach(function (b) {
      if (
        (b.status === BOOKING_STATUS.PENDING_HOST || b.status === BOOKING_STATUS.INSPECTION_PENDING) &&
        new Date(b.createdAt).getTime() < cutoffMs
      ) {
        try {
          updateRowById_(SHEETS.BOOKINGS, 'bookingId', b.bookingId, {
            status: BOOKING_STATUS.EXPIRED,
            updatedAt: nowIso_()
          });
          createNotification_(
            b.renterId,
            'Booking Request Expired (' + b.bookingId + ')',
            'Your booking request expired because the host did not respond within 48 hours.',
            NOTIFICATION_TYPES.WARNING,
            b.bookingId
          );
          expiredCount++;
        } catch (innerErr) {
          logErrorSafe_('runHourlyMaintenance:row', innerErr, { bookingId: b.bookingId });
        }
      }
    });

    if (expiredCount > 0) {
      writeAuditLog_('SYSTEM_TRIGGER', 'SYSTEM', 'AUTO_EXPIRE_BOOKINGS', 'BOOKING', 'BATCH', {
        expiredCount: expiredCount
      });
    }
  } catch (err) {
    logErrorSafe_('runHourlyMaintenance', err, {});
  }
  return { expiredBookings: expiredCount };
}

/**
 * Daily Automation: Purges expired sessions & sends 7-day / 2-day renewal reminders.
 */
function runDailyMaintenance() {
  let purgedSessions = 0;
  let remindersSent = 0;

  try {
    const nowMs = Date.now();
    purgedSessions = deleteRowsWhere_(SHEETS.SESSIONS, function (s) {
      const exp = new Date(s.expiresAt).getTime();
      return isNaN(exp) || exp <= nowMs;
    });

    const todayStr = formatUtcDateOnly_(new Date());
    const todayMs = parseUtcDateOnly_(todayStr, 'today').getTime();

    const bookings = getAllRows_(SHEETS.BOOKINGS);
    const spaces = getAllRows_(SHEETS.SPACES);
    const users = getAllRows_(SHEETS.USERS);

    const spaceMap = {};
    spaces.forEach(function (s) { spaceMap[s.spaceId] = s; });
    const userMap = {};
    users.forEach(function (u) { userMap[u.userId] = u; });

    for (let i = 0; i < bookings.length; i++) {
      if (remindersSent >= 35) break; // Strict daily email quota safeguard

      const b = bookings[i];
      if (b.status !== BOOKING_STATUS.CONFIRMED_ACTIVE) continue;

      try {
        const endMs = parseUtcDateOnly_(String(b.endDate), 'endDate').getTime();
        const daysLeft = Math.round((endMs - todayMs) / 86400000);
        const marker = todayStr + '_D' + daysLeft;

        if ((daysLeft === 7 || daysLeft === 2) && b.lastReminderSent !== marker) {
          const renter = userMap[b.renterId];
          const space = spaceMap[b.spaceId];
          if (renter && space) {
            const emailRes = sendRenewalReminderEmail_(renter.email, renter.fullName, b, space.title, daysLeft);
            createNotification_(
              renter.userId,
              'Storage Period Ending in ' + daysLeft + ' Day(s)',
              'Booking ' + b.bookingId + ' for "' + space.title + '" ends on ' + b.endDate + '.',
              NOTIFICATION_TYPES.ACTION,
              b.bookingId
            );
            updateRowById_(SHEETS.BOOKINGS, 'bookingId', b.bookingId, {
              lastReminderSent: marker,
              updatedAt: nowIso_()
            });
            if (emailRes.sent) remindersSent++;
          }
        }
      } catch (rowErr) {
        logErrorSafe_('runDailyMaintenance:row', rowErr, { bookingId: b.bookingId });
      }
    }

    writeAuditLog_('SYSTEM_TRIGGER', 'SYSTEM', 'DAILY_MAINTENANCE', 'SYSTEM', 'BATCH', {
      purgedSessions: purgedSessions,
      remindersSent: remindersSent
    });
  } catch (err) {
    logErrorSafe_('runDailyMaintenance', err, {});
  }

  return { purgedSessions: purgedSessions, remindersSent: remindersSent };
}

/**
 * Weekly Automation: Exports CSV snapshot of all sheets to Drive _Backups.
 */
function runWeeklyBackup() {
  try {
    return runBackupToDrive_('');
  } catch (err) {
    logErrorSafe_('runWeeklyBackup', err, {});
    return { error: err.message };
  }
}
