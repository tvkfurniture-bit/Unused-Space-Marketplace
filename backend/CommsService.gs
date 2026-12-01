/**
 * CommsService.gs
 * Quota-aware transactional emails (MailApp), Google Calendar scheduling,
 * and in-app Notifications persistence.
 */

/**
 * Escapes HTML special characters for safe email rendering.
 */
function escapeHtml_(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Creates an in-app notification row in the Notifications sheet.
 */
function createNotification_(userId, title, message, type, relatedEntityId) {
  if (!userId) return null;
  try {
    return appendRow_(SHEETS.NOTIFICATIONS, {
      notificationId: generateId_('NTF'),
      userId: String(userId),
      title: String(title || 'Notification'),
      message: String(message || ''),
      type: type || NOTIFICATION_TYPES.INFO,
      relatedEntityId: String(relatedEntityId || ''),
      isRead: false,
      createdAt: nowIso_()
    });
  } catch (err) {
    logErrorSafe_('createNotification_', err, { userId: userId, title: title });
    return null;
  }
}

/**
 * Returns remaining daily MailApp email quota safely.
 */
function getRemainingEmailQuota_() {
  try {
    return MailApp.getRemainingDailyQuota();
  } catch (err) {
    return 0;
  }
}

/**
 * Sends a transactional email safely while respecting daily Gmail/MailApp quotas.
 * Never throws; returns { sent: boolean, remainingQuota: number, reason?: string }.
 */
function sendTransactionalEmail_(toEmail, subject, plainBody, htmlBody) {
  if (!isValidEmail_(toEmail)) {
    return { sent: false, remainingQuota: getRemainingEmailQuota_(), reason: 'Invalid recipient email.' };
  }

  const remaining = getRemainingEmailQuota_();
  if (remaining <= 5) {
    logErrorSafe_('sendTransactionalEmail_', 'Daily email safety buffer reached', {
      toEmail: toEmail,
      subject: subject,
      remaining: remaining
    });
    return { sent: false, remainingQuota: remaining, reason: 'Daily email quota threshold reached.' };
  }

  try {
    const settings = getSettingsMap_();
    const replyTo = isValidEmail_(settings.SUPPORT_EMAIL) ? settings.SUPPORT_EMAIL : undefined;

    const options = {
      name: APP_CONFIG.APP_NAME,
      htmlBody: htmlBody || ('<p>' + escapeHtml_(plainBody).replace(/\n/g, '<br>') + '</p>')
    };
    if (replyTo) {
      options.replyTo = replyTo;
    }

    MailApp.sendEmail(toEmail.trim(), subject, plainBody, options);
    return { sent: true, remainingQuota: remaining - 1 };
  } catch (err) {
    logErrorSafe_('sendTransactionalEmail_', err, { toEmail: toEmail, subject: subject });
    return { sent: false, remainingQuota: remaining, reason: err.message };
  }
}

/**
 * Wraps email body HTML in a clean, accessible branded layout.
 */
function buildEmailShell_(heading, innerHtml) {
  return (
    '<div style="font-family:Arial,Helvetica,sans-serif;background:#F8FAFC;padding:24px;color:#0F172A;">' +
      '<div style="max-width:600px;margin:0 auto;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:10px;overflow:hidden;">' +
        '<div style="background:#1D4ED8;color:#FFFFFF;padding:18px 24px;font-size:18px;font-weight:bold;">' +
          escapeHtml_(APP_CONFIG.APP_NAME) +
        '</div>' +
        '<div style="padding:24px;line-height:1.6;font-size:14px;">' +
          '<h2 style="margin-top:0;color:#0F172A;font-size:18px;">' + escapeHtml_(heading) + '</h2>' +
          innerHtml +
        '</div>' +
        '<div style="background:#F1F5F9;padding:14px 24px;font-size:12px;color:#475569;">' +
          'This is an automated message from ' + escapeHtml_(APP_CONFIG.APP_NAME) + '.' +
        '</div>' +
      '</div>' +
    '</div>'
  );
}

/**
 * Sends a 6-digit email verification / password reset OTP email.
 */
function sendOtpEmail_(toEmail, fullName, otpCode, purposeLabel) {
  const purpose = purposeLabel || 'Email Verification';
  const subject = APP_CONFIG.APP_NAME + ' — ' + purpose + ' Code: ' + otpCode;
  const plain =
    'Hello ' + (fullName || 'there') + ',\n\n' +
    'Your verification code for ' + purpose + ' is: ' + otpCode + '\n' +
    'This code expires in ' + APP_CONFIG.OTP_TTL_MINUTES + ' minutes.\n\n' +
    'If you did not request this, please ignore this email.';

  const html = buildEmailShell_(
    purpose,
    '<p>Hello ' + escapeHtml_(fullName || 'there') + ',</p>' +
    '<p>Use the verification code below to complete your <strong>' + escapeHtml_(purpose) + '</strong>:</p>' +
    '<div style="margin:18px 0;padding:14px;background:#EFF6FF;border:1px solid #BFDBFE;border-radius:8px;text-align:center;font-size:26px;font-weight:bold;letter-spacing:6px;color:#1D4ED8;">' +
      escapeHtml_(otpCode) +
    '</div>' +
    '<p style="color:#475569;">This code expires in ' + APP_CONFIG.OTP_TTL_MINUTES + ' minutes. Never share it with anyone.</p>'
  );

  return sendTransactionalEmail_(toEmail, subject, plain, html);
}

/**
 * Sends booking lifecycle updates to Renter or Host.
 */
function sendBookingStatusEmail_(toEmail, recipientName, booking, spaceTitle, summaryMessage) {
  const subject = 'Booking Update [' + booking.bookingId + '] — ' + spaceTitle;
  const plain =
    'Hello ' + (recipientName || 'Customer') + ',\n\n' +
    summaryMessage + '\n\n' +
    'Booking ID: ' + booking.bookingId + '\n' +
    'Space: ' + spaceTitle + '\n' +
    'Dates: ' + booking.startDate + ' to ' + booking.endDate + '\n' +
    'Status: ' + booking.status + '\n' +
    'Total Payable: ' + booking.totalRenterPayable + '\n\n' +
    'Log in to your dashboard for full details.';

  const html = buildEmailShell_(
    'Booking Update: ' + booking.status,
    '<p>Hello ' + escapeHtml_(recipientName || 'Customer') + ',</p>' +
    '<p>' + escapeHtml_(summaryMessage) + '</p>' +
    '<table style="width:100%;border-collapse:collapse;margin:16px 0;font-size:13px;">' +
      '<tr><td style="padding:8px;border-bottom:1px solid #E2E8F0;color:#475569;">Booking ID</td><td style="padding:8px;border-bottom:1px solid #E2E8F0;font-weight:bold;">' + escapeHtml_(booking.bookingId) + '</td></tr>' +
      '<tr><td style="padding:8px;border-bottom:1px solid #E2E8F0;color:#475569;">Space</td><td style="padding:8px;border-bottom:1px solid #E2E8F0;">' + escapeHtml_(spaceTitle) + '</td></tr>' +
      '<tr><td style="padding:8px;border-bottom:1px solid #E2E8F0;color:#475569;">Period</td><td style="padding:8px;border-bottom:1px solid #E2E8F0;">' + escapeHtml_(booking.startDate) + ' to ' + escapeHtml_(booking.endDate) + '</td></tr>' +
      '<tr><td style="padding:8px;border-bottom:1px solid #E2E8F0;color:#475569;">Status</td><td style="padding:8px;border-bottom:1px solid #E2E8F0;font-weight:bold;">' + escapeHtml_(booking.status) + '</td></tr>' +
    '</table>' +
    '<p>Please sign in to your dashboard to review or take the next step.</p>'
  );

  return sendTransactionalEmail_(toEmail, subject, plain, html);
}

/**
 * Sends automated renewal / move-out reminder email.
 */
function sendRenewalReminderEmail_(toEmail, recipientName, booking, spaceTitle, daysLeft) {
  const subject = 'Reminder: Storage Period Ending in ' + daysLeft + ' Days [' + booking.bookingId + ']';
  const plain =
    'Hello ' + (recipientName || 'Customer') + ',\n\n' +
    'Your storage booking for "' + spaceTitle + '" (' + booking.bookingId + ') is scheduled to end on ' +
    booking.endDate + ' (' + daysLeft + ' day(s) remaining).\n\n' +
    'If you require recurring extension, please submit a renewal request from your dashboard.';

  const html = buildEmailShell_(
    'Upcoming Storage End Date (' + daysLeft + ' Days)',
    '<p>Hello ' + escapeHtml_(recipientName || 'Customer') + ',</p>' +
    '<p>Your storage booking <strong>' + escapeHtml_(booking.bookingId) + '</strong> for <strong>' +
      escapeHtml_(spaceTitle) + '</strong> ends on <strong>' + escapeHtml_(booking.endDate) + '</strong>.</p>' +
    '<p>Need extra time? Open <em>My Bookings</em> in your dashboard to request an extension before move-out.</p>'
  );

  return sendTransactionalEmail_(toEmail, subject, plain, html);
}

/**
 * Creates a Google Calendar event for inspections or confirmed move-in windows.
 * Never throws; returns { created: boolean, eventId?: string, error?: string }.
 */
function createSpaceCalendarEvent_(title, startDateTimeIso, endDateTimeIso, description, location, guestEmails) {
  try {
    const startDt = new Date(startDateTimeIso);
    const endDt = new Date(endDateTimeIso);
    if (isNaN(startDt.getTime()) || isNaN(endDt.getTime()) || endDt <= startDt) {
      return { created: false, error: 'Invalid calendar start/end timestamps.' };
    }

    const validGuests = (guestEmails || []).filter(isValidEmail_).join(',');
    const cal = CalendarApp.getDefaultCalendar();
    const options = {
      description: String(description || ''),
      location: String(location || ''),
      sendInvites: Boolean(validGuests)
    };
    if (validGuests) {
      options.guests = validGuests;
    }

    const evt = cal.createEvent(String(title), startDt, endDt, options);
    evt.addEmailReminder(1440); // 24 hours before
    evt.addPopupReminder(120);  // 2 hours before

    return { created: true, eventId: evt.getId() };
  } catch (err) {
    logErrorSafe_('createSpaceCalendarEvent_', err, { title: title, startDateTimeIso: startDateTimeIso });
    return { created: false, error: err.message };
  }
}
