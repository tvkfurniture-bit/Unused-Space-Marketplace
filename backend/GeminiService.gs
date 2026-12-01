/**
 * GeminiService.gs
 * Optional Google Gemini free-tier REST integration with strict rate limiting
 * and deterministic fallbacks.
 */

/**
 * Checks whether Gemini API key is configured in Script Properties.
 */
function isGeminiConfigured_() {
  return Boolean(getScriptProp_(PROP_KEYS.GEMINI_API_KEY, ''));
}

/**
 * Calls Google Gemini generateContent endpoint safely.
 * Returns { ok: boolean, text?: string, reason?: string }.
 */
function callGeminiText_(promptText, expectJson) {
  const apiKey = getScriptProp_(PROP_KEYS.GEMINI_API_KEY, '');
  if (!apiKey) {
    return { ok: false, reason: 'GEMINI_API_KEY is not configured in Script Properties.' };
  }

  const endpoint =
    'https://generativelanguage.googleapis.com/v1beta/models/' +
    encodeURIComponent(APP_CONFIG.GEMINI_MODEL) +
    ':generateContent?key=' +
    encodeURIComponent(apiKey);

  const body = {
    contents: [
      {
        parts: [{ text: String(promptText) }]
      }
    ],
    generationConfig: {
      temperature: 0.3,
      maxOutputTokens: 600
    }
  };

  if (expectJson) {
    body.generationConfig.responseMimeType = 'application/json';
  }

  try {
    const res = UrlFetchApp.fetch(endpoint, {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify(body),
      muteHttpExceptions: true
    });

    const code = res.getResponseCode();
    const raw = res.getContentText();

    if (code !== 200) {
      logErrorSafe_('callGeminiText_', 'HTTP ' + code, { snippet: raw.substring(0, 400) });
      return { ok: false, reason: 'Gemini API returned HTTP ' + code };
    }

    const parsed = safeJsonParse_(raw, null);
    const text =
      parsed &&
      parsed.candidates &&
      parsed.candidates[0] &&
      parsed.candidates[0].content &&
      parsed.candidates[0].content.parts &&
      parsed.candidates[0].content.parts[0] &&
      parsed.candidates[0].content.parts[0].text;

    if (!text) {
      return { ok: false, reason: 'Empty Gemini response.' };
    }
    return { ok: true, text: String(text).trim() };
  } catch (err) {
    logErrorSafe_('callGeminiText_', err, {});
    return { ok: false, reason: err.message };
  }
}

/**
 * Extracts JSON cleanly even if wrapped in markdown code fences.
 */
function parseAiJson_(rawText) {
  if (!rawText) return null;
  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();
  return safeJsonParse_(cleaned, null);
}

/**
 * 1. Host Tool: Enhances raw space specifications into clean title, description, and tags.
 */
function aiEnhanceListing_(actorUserId, input) {
  checkRateLimit_('AI_HOST_' + actorUserId, 12, 3600);

  const spaceType = String(input.spaceType || 'GODOWN');
  const city = String(input.city || '');
  const area = String(input.area || '');
  const areaSqFt = Number(input.areaSqFt || 0);
  const rawNotes = String(input.rawNotes || input.description || '');
  const amenities = Array.isArray(input.amenities) ? input.amenities : [];

  const prompt =
    'You are assisting a property owner listing storage space on Unused Space Marketplace.\n' +
    'Produce JSON with keys: "title" (concise <= 75 chars), "description" (clear 2-3 sentences factual listing copy, no exaggerated promises), and "suggestedAmenities" (array of up to 4 short tags).\n' +
    'Input:\n' +
    '- Space Type: ' + spaceType + '\n' +
    '- Location: ' + area + ', ' + city + '\n' +
    '- Area Sq Ft: ' + areaSqFt + '\n' +
    '- Amenities: ' + amenities.join(', ') + '\n' +
    '- Owner Notes: ' + rawNotes;

  const res = callGeminiText_(prompt, true);
  if (res.ok) {
    const json = parseAiJson_(res.text);
    if (json && json.title && json.description) {
      return {
        aiPowered: true,
        title: String(json.title).substring(0, 90),
        description: String(json.description).substring(0, 1200),
        suggestedAmenities: Array.isArray(json.suggestedAmenities) ? json.suggestedAmenities.slice(0, 5) : []
      };
    }
  }

  // Deterministic template fallback
  const typeLabel = spaceType.replace(/_/g, ' ').toLowerCase();
  const fallbackTitle = (areaSqFt ? areaSqFt + ' sq ft ' : '') +
    typeLabel.replace(/\b\w/g, function (c) { return c.toUpperCase(); }) +
    (area ? ' in ' + area : '') + (city ? ', ' + city : '');

  const fallbackDesc =
    'Available ' + typeLabel + ' offering ' + (areaSqFt || 'flexible') + ' sq ft of storage capacity' +
    (area || city ? ' located in ' + [area, city].filter(Boolean).join(', ') : '') + '. ' +
    (amenities.length ? 'Features include: ' + amenities.join(', ') + '. ' : '') +
    (rawNotes ? rawNotes : 'Suitable for temporary or recurring personal and commercial storage.');

  return {
    aiPowered: false,
    fallbackReason: res.reason || 'Rule-based formatting applied.',
    title: fallbackTitle.substring(0, 90),
    description: fallbackDesc.substring(0, 1200),
    suggestedAmenities: amenities
  };
}

/**
 * 2. Renter Tool: Converts natural-language search text into structured filter fields.
 */
function aiParseSearchQuery_(actorKey, queryText) {
  checkRateLimit_('AI_SEARCH_' + actorKey, 20, 3600);
  const text = String(queryText || '').trim();
  if (!text) {
    return { aiPowered: false, filters: {} };
  }

  const prompt =
    'Extract storage search filters from this user query into JSON with optional keys:\n' +
    '"spaceType" (one of GODOWN, GARAGE, SHOP_STORAGE, WAREHOUSE, COMMERCIAL_VACANT, or ""),\n' +
    '"minSqFt" (number or 0),\n' +
    '"locationKeyword" (city or neighbourhood string or ""),\n' +
    '"durationUnit" (DAY, WEEK, MONTH, or "").\n' +
    'Query: ' + text;

  const res = callGeminiText_(prompt, true);
  if (res.ok) {
    const json = parseAiJson_(res.text);
    if (json && typeof json === 'object') {
      const validTypes = Object.keys(SPACE_TYPES);
      return {
        aiPowered: true,
        filters: {
          spaceType: validTypes.indexOf(json.spaceType) !== -1 ? json.spaceType : '',
          minSqFt: Number(json.minSqFt || 0) > 0 ? Number(json.minSqFt) : 0,
          locationKeyword: String(json.locationKeyword || '').trim(),
          durationUnit: ['DAY', 'WEEK', 'MONTH'].indexOf(json.durationUnit) !== -1 ? json.durationUnit : ''
        }
      };
    }
  }

  // Deterministic keyword/regex fallback
  const lower = text.toLowerCase();
  let spaceType = '';
  if (lower.indexOf('godown') !== -1) spaceType = SPACE_TYPES.GODOWN;
  else if (lower.indexOf('garage') !== -1) spaceType = SPACE_TYPES.GARAGE;
  else if (lower.indexOf('shop') !== -1) spaceType = SPACE_TYPES.SHOP_STORAGE;
  else if (lower.indexOf('warehouse') !== -1) spaceType = SPACE_TYPES.WAREHOUSE;
  else if (lower.indexOf('commercial') !== -1) spaceType = SPACE_TYPES.COMMERCIAL_VACANT;

  let minSqFt = 0;
  const sqftMatch = lower.match(/(\d{2,6})\s*(sq\s*ft|sqft|ft2|square\s*feet)/i);
  if (sqftMatch) {
    minSqFt = parseInt(sqftMatch[1], 10);
  }

  let locationKeyword = '';
  const locMatch = text.match(/(?:in|near|at)\s+([A-Za-z][A-Za-z\s]{2,30}?)(?:\s+(?:for|with|above|under|\d)|$)/i);
  if (locMatch) {
    locationKeyword = locMatch[1].trim();
  }

  let durationUnit = '';
  if (/\bmonth/i.test(text)) durationUnit = 'MONTH';
  else if (/\bweek/i.test(text)) durationUnit = 'WEEK';
  else if (/\bday/i.test(text)) durationUnit = 'DAY';

  return {
    aiPowered: false,
    fallbackReason: res.reason || 'Keyword extraction applied.',
    filters: {
      spaceType: spaceType,
      minSqFt: minSqFt,
      locationKeyword: locationKeyword,
      durationUnit: durationUnit
    }
  };
}

/**
 * 3. Admin/Ticket Tool: Categorises support ticket & suggests a polite response draft.
 */
function aiTriageSupportTicket_(ticketRow) {
  const prompt =
    'Triage this customer support ticket for Unused Space Marketplace. Return JSON with keys:\n' +
    '"category" (GENERAL|BOOKING|PAYMENT|DISPUTE|VERIFICATION), "priority" (LOW|MEDIUM|HIGH), "draftReply" (concise helpful reply).\n' +
    'Subject: ' + ticketRow.subject + '\n' +
    'Message: ' + ticketRow.message;

  const res = callGeminiText_(prompt, true);
  if (res.ok) {
    const json = parseAiJson_(res.text);
    if (json && json.category) {
      return {
        aiPowered: true,
        category: Object.keys(TICKET_CATEGORIES).indexOf(json.category) !== -1
          ? json.category
          : ticketRow.category,
        priority: String(json.priority || 'MEDIUM'),
        draftReply: String(json.draftReply || '')
      };
    }
  }

  // Rule-based triage fallback
  const combined = (String(ticketRow.subject) + ' ' + String(ticketRow.message)).toLowerCase();
  let category = ticketRow.category || TICKET_CATEGORIES.GENERAL;
  let priority = 'MEDIUM';
  if (/dispute|damage|missing|fraud|refund/.test(combined)) {
    category = TICKET_CATEGORIES.DISPUTE;
    priority = 'HIGH';
  } else if (/payment|payout|upi|bank|invoice|commission/.test(combined)) {
    category = TICKET_CATEGORIES.PAYMENT;
    priority = 'HIGH';
  } else if (/kyc|verify|approval|document/.test(combined)) {
    category = TICKET_CATEGORIES.VERIFICATION;
  } else if (/book|date|inspect|cancel|extend/.test(combined)) {
    category = TICKET_CATEGORIES.BOOKING;
  }

  return {
    aiPowered: false,
    category: category,
    priority: priority,
    draftReply:
      'Thank you for contacting Unused Space Marketplace Support regarding "' +
      ticketRow.subject +
      '". Our operations team has logged your request (' +
      ticketRow.ticketId +
      ') and will review the details shortly.'
  };
}

/**
 * 4. Admin Operations Digest: Summarises anonymised aggregate marketplace KPIs.
 */
function aiGenerateOpsDigest_(actorUserId, metricsSummary) {
  checkRateLimit_('AI_ADMIN_' + actorUserId, 15, 3600);

  const prompt =
    'You are an operations analyst for Unused Space Marketplace. Based strictly on these real aggregated metrics (do not invent any numbers), provide 4 concise operational recommendations in JSON {"summary": string, "recommendations": string[]}.\n' +
    'Metrics: ' + JSON.stringify(metricsSummary);

  const res = callGeminiText_(prompt, true);
  if (res.ok) {
    const json = parseAiJson_(res.text);
    if (json && json.summary) {
      return {
        aiPowered: true,
        summary: String(json.summary),
        recommendations: Array.isArray(json.recommendations) ? json.recommendations.slice(0, 5) : []
      };
    }
  }

  const recs = [];
  if (metricsSummary.pendingSpaces > 0) {
    recs.push('Review ' + metricsSummary.pendingSpaces + ' pending space listing(s) to increase active inventory.');
  }
  if (metricsSummary.pendingPayments > 0) {
    recs.push('Verify ' + metricsSummary.pendingPayments + ' submitted payment proof(s) so renters can move in on schedule.');
  }
  if (metricsSummary.openTickets > 0) {
    recs.push('Resolve ' + metricsSummary.openTickets + ' open support ticket(s) to maintain response SLA.');
  }
  if (recs.length === 0) {
    recs.push('All operational queues are clear. Focus on host supply acquisition and referral activation.');
  }

  return {
    aiPowered: false,
    fallbackReason: res.reason || 'Deterministic operations summary.',
    summary: 'Marketplace snapshot across ' + (metricsSummary.totalSpaces || 0) + ' spaces and ' +
      (metricsSummary.totalBookings || 0) + ' bookings.',
    recommendations: recs
  };
}
