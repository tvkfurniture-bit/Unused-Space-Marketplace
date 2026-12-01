/**
 * Tests.gs
 * Deterministic backend unit & schema verification suite.
 * Run runAllBackendTests() from the Apps Script toolbar.
 */

function assertTrue_(condition, message) {
  if (!condition) {
    throw new Error('ASSERTION FAILED: ' + message);
  }
}

function assertEqual_(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(
      'ASSERTION FAILED: ' + message + ' | Expected: ' + JSON.stringify(expected) + ', Actual: ' + JSON.stringify(actual)
    );
  }
}

/**
 * Runs all deterministic backend tests and returns a structured pass/fail report.
 */
function runAllBackendTests() {
  const results = [];
  const runCase = function (name, fn) {
    try {
      fn();
      results.push({ test: name, status: 'PASS' });
    } catch (err) {
      results.push({ test: name, status: 'FAIL', error: err.message });
    }
  };

  // 1. Schema alignment
  runCase('Schema: Every SHEETS entry has SHEET_HEADERS', function () {
    Object.keys(SHEETS).forEach(function (key) {
      const sheetName = SHEETS[key];
      assertTrue_(Array.isArray(SHEET_HEADERS[sheetName]), 'Missing headers for ' + sheetName);
      assertTrue_(SHEET_HEADERS[sheetName].length > 0, 'Empty headers for ' + sheetName);
    });
  });

  // 2. Formula injection sanitisation
  runCase('Security: Spreadsheet formula injection sanitisation', function () {
    assertEqual_(sanitizeCell_('=IMPORTXML("http://x")'), "'=IMPORTXML(\"http://x\")", 'Leading = escaped');
    assertEqual_(sanitizeCell_('+cmd|calc'), "'+cmd|calc", 'Leading + escaped');
    assertEqual_(sanitizeCell_('@SUM(1,2)'), "'@SUM(1,2)", 'Leading @ escaped');
    assertEqual_(sanitizeCell_(1500), 1500, 'Numbers preserved');
    assertEqual_(sanitizeCell_(true), true, 'Booleans preserved');
  });

  // 3. Password hashing & constant-time verification
  runCase('Security: Salted iterated password hash & verify', function () {
    const salt = generateSalt_();
    const hash = hashPassword_('StrongPass99', salt);
    assertTrue_(hash.length === 64, 'SHA-256 hex length is 64');
    assertTrue_(verifyPassword_('StrongPass99', salt, hash), 'Correct password verifies');
    assertTrue_(!verifyPassword_('WrongPass99', salt, hash), 'Wrong password fails');
  });

  // 4. RBAC role resolution
  runCase('Security: RBAC role resolution', function () {
    assertTrue_(userHasAnyRole_(ROLES.BOTH, [ROLES.RENTER]), 'BOTH satisfies RENTER');
    assertTrue_(userHasAnyRole_(ROLES.BOTH, [ROLES.HOST]), 'BOTH satisfies HOST');
    assertTrue_(!userHasAnyRole_(ROLES.BOTH, [ROLES.ADMIN]), 'BOTH does not satisfy ADMIN');
    assertTrue_(!userHasAnyRole_(ROLES.RENTER, [ROLES.HOST]), 'RENTER does not satisfy HOST');
    assertTrue_(userHasAnyRole_(ROLES.ADMIN, [ROLES.ADMIN, ROLES.OPS]), 'ADMIN satisfies ADMIN');
  });

  // 5. PricingEngine deterministic math
  runCase('PricingEngine: Monthly booking commission & payout math', function () {
    const mockSpace = {
      pricePerDay: 500,
      pricePerWeek: 3000,
      pricePerMonth: 10000,
      securityDeposit: 5000
    };
    const mockSettings = {
      RENTER_SERVICE_FEE_PCT: '4',
      HOST_COMMISSION_PCT: '8',
      CURRENCY_CODE: 'INR',
      CURRENCY_SYMBOL: '₹'
    };

    const calc = calculateBookingPricing_(mockSpace, DURATION_UNITS.MONTH, 2, mockSettings);
    assertEqual_(calc.baseSubtotal, 20000, 'Subtotal 10000 * 2');
    assertEqual_(calc.renterFeeAmount, 800, '4% of 20000');
    assertEqual_(calc.hostCommissionAmount, 1600, '8% of 20000');
    assertEqual_(calc.totalRenterPayable, 25800, '20000 + 800 + 5000 deposit');
    assertEqual_(calc.hostNetPayout, 18400, '20000 - 1600');
    assertEqual_(calc.platformTotalCommission, 2400, '800 + 1600');
  });

  // 6. PricingEngine penny rounding
  runCase('PricingEngine: Penny rounding precision', function () {
    assertEqual_(roundMoney_(100.005), 100.01, 'Rounds half-up cleanly');
    assertEqual_(roundMoney_(0.1 + 0.2), 0.3, 'Eliminates IEEE-754 drift');
  });

  // 7. UTC date window & month-end clamping
  runCase('PricingEngine: Calendar window & month-end clamping', function () {
    const w1 = computeBookingWindow_('2026-01-31', DURATION_UNITS.MONTH, 1);
    assertEqual_(w1.endDate, '2026-02-28', 'Jan 31 + 1 month clamps to Feb 28 (non-leap)');

    const w2 = computeBookingWindow_('2026-05-01', DURATION_UNITS.WEEK, 2);
    assertEqual_(w2.endDate, '2026-05-15', '2 weeks = 14 days');
    assertEqual_(w2.totalDays, 14, 'Exact 14 days');
  });

  // 8. Half-open overlap logic
  runCase('PricingEngine: Half-open date interval overlap', function () {
    assertTrue_(
      !datesOverlap_('2026-05-01', '2026-06-01', '2026-06-01', '2026-07-01'),
      'Same-day turnover does NOT overlap'
    );
    assertTrue_(
      datesOverlap_('2026-05-01', '2026-06-05', '2026-06-01', '2026-07-01'),
      'Overlapping dates detected'
    );
  });

  // 9. Optional live Spreadsheet check (if initialised)
  runCase('Live DB: Spreadsheet tabs verified (if initialised)', function () {
    const ssId = getScriptProp_(PROP_KEYS.SPREADSHEET_ID, '');
    if (!ssId) {
      // Non-failing skip note if setupDatabase() has not been run yet
      return;
    }
    const ss = SpreadsheetApp.openById(ssId);
    Object.keys(SHEET_HEADERS).forEach(function (name) {
      const sheet = ss.getSheetByName(name);
      assertTrue_(Boolean(sheet), 'Missing live sheet tab: ' + name);
      const firstRow = sheet.getRange(1, 1, 1, SHEET_HEADERS[name].length).getValues()[0];
      assertEqual_(firstRow[0], SHEET_HEADERS[name][0], 'Primary key header matches for ' + name);
    });
  });

  const failed = results.filter(function (r) { return r.status === 'FAIL'; });
  const summary = {
    total: results.length,
    passed: results.length - failed.length,
    failed: failed.length,
    results: results
  };
  Logger.log(JSON.stringify(summary, null, 2));
  if (failed.length > 0) {
    throw new Error(failed.length + ' backend test(s) failed. Check Execution Log.');
  }
  return summary;
}
