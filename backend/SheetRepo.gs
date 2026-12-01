/**
 * SheetRepo.gs
 * Authoritative Google Sheets repository layer with locking, caching,
 * schema bootstrapping, and formula-injection sanitisation.
 */

const CACHE_KEYS = Object.freeze({
  SETTINGS_MAP: 'SETTINGS_MAP_V1',
  PUBLIC_SPACES: 'PUBLIC_SPACES_V1'
});

/**
 * Returns the master Spreadsheet instance or throws a clear setup error.
 */
function getSpreadsheet_() {
  const ssId = getScriptProp_(PROP_KEYS.SPREADSHEET_ID, '');
  if (!ssId) {
    throw new Error('Database not initialised. Run setupDatabase() in Apps Script first.');
  }
  return SpreadsheetApp.openById(ssId);
}

/**
 * Acquires ScriptLock, executes callback, and always releases the lock.
 */
function withScriptLock_(fn) {
  const lock = LockService.getScriptLock();
  const acquired = lock.tryLock(15000);
  if (!acquired) {
    throw new Error('System busy. Could not acquire database lock in time; please retry.');
  }
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}

/**
 * Idempotent database & schema bootstrapper.
 * Safe to run multiple times; creates missing spreadsheet, tabs, headers, and default settings.
 */
function setupDatabase() {
  return withScriptLock_(function () {
    let ssId = getScriptProp_(PROP_KEYS.SPREADSHEET_ID, '');
    let ss;

    if (ssId) {
      ss = SpreadsheetApp.openById(ssId);
    } else {
      ss = SpreadsheetApp.create(APP_CONFIG.APP_NAME + ' - DB');
      ssId = ss.getId();
      setScriptProp_(PROP_KEYS.SPREADSHEET_ID, ssId);
    }

    getOrCreatePepperSecret_();

    const sheetNames = Object.keys(SHEET_HEADERS);
    const createdOrVerified = [];

    sheetNames.forEach(function (name) {
      const headers = SHEET_HEADERS[name];
      let sheet = ss.getSheetByName(name);
      if (!sheet) {
        sheet = ss.insertSheet(name);
      }

      if (sheet.getLastRow() === 0) {
        sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
        sheet.setFrozenRows(1);
        sheet.getRange(1, 1, 1, headers.length)
          .setFontWeight('bold')
          .setBackground('#EFF6FF')
          .setFontColor('#0F172A');
      } else {
        // Ensure any newly added trailing schema columns exist
        const existingCols = sheet.getLastColumn();
        const existingHeaders = sheet.getRange(1, 1, 1, existingCols).getValues()[0];
        if (existingHeaders.length < headers.length) {
          const missing = headers.slice(existingHeaders.length);
          sheet.getRange(1, existingHeaders.length + 1, 1, missing.length)
            .setValues([missing])
            .setFontWeight('bold')
            .setBackground('#EFF6FF');
        }
      }
      createdOrVerified.push(name);
    });

    // Remove default empty "Sheet1" if present
    const defaultSheet = ss.getSheetByName('Sheet1');
    if (defaultSheet && ss.getSheets().length > 1 && defaultSheet.getLastRow() === 0) {
      ss.deleteSheet(defaultSheet);
    }

    // Seed missing default settings without overwriting existing Admin settings
    const settingsSheet = ss.getSheetByName(SHEETS.SYSTEM_SETTINGS);
    const existingSettings = getAllRowsFromSheet_(settingsSheet, SHEET_HEADERS.SystemSettings);
    const existingKeys = {};
    existingSettings.forEach(function (row) {
      existingKeys[String(row.settingKey)] = true;
    });

    const ts = nowIso_();
    DEFAULT_SETTINGS.forEach(function (entry) {
      const key = entry[0];
      if (!existingKeys[key]) {
        settingsSheet.appendRow([key, entry[1], entry[2], 'SYSTEM_SEED', ts]);
      }
    });

    invalidateCache_(CACHE_KEYS.SETTINGS_MAP);

    return {
      spreadsheetId: ssId,
      spreadsheetUrl: ss.getUrl(),
      sheetsReady: createdOrVerified
    };
  });
}

/**
 * Neutralises spreadsheet formula injection while preserving numbers and booleans.
 */
function sanitizeCell_(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (value instanceof Date) return value.toISOString();
  const str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    return "'" + str;
  }
  return str;
}

/**
 * Normalises cell values read back from Google Sheets.
 */
function normalizeReadCell_(value) {
  if (value instanceof Date) {
    return value.toISOString();
  }
  return value;
}

/**
 * Normalises boolean values read from Google Sheets.
 */
function toBool_(value) {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const lower = value.trim().toLowerCase();
    return lower === 'true' || lower === '1' || lower === 'yes';
  }
  return Boolean(value);
}

/**
 * Reads all data rows from a sheet object as keyed JS objects.
 */
function getAllRowsFromSheet_(sheet, headers) {
  if (!sheet) return [];
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];

  const numCols = headers.length;
  const raw = sheet.getRange(2, 1, lastRow - 1, numCols).getValues();
  const results = [];

  for (let i = 0; i < raw.length; i++) {
    const rowArr = raw[i];
    let hasContent = false;
    const obj = { _rowIndex: i + 2 };

    for (let c = 0; c < numCols; c++) {
      const val = normalizeReadCell_(rowArr[c]);
      if (val !== '' && val !== null && val !== undefined) {
        hasContent = true;
      }
      obj[headers[c]] = val;
    }

    if (hasContent) {
      results.push(obj);
    }
  }
  return results;
}

/**
 * Public repository reader for a named sheet.
 */
function getAllRows_(sheetName) {
  const headers = SHEET_HEADERS[sheetName];
  if (!headers) {
    throw new Error('Unknown sheet name: ' + sheetName);
  }
  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(sheetName);
  return getAllRowsFromSheet_(sheet, headers);
}

/**
 * Finds the first row matching field === value.
 */
function findRowByField_(sheetName, field, value) {
  const rows = getAllRows_(sheetName);
  const target = String(value);
  for (let i = 0; i < rows.length; i++) {
    if (String(rows[i][field]) === target) {
      return rows[i];
    }
  }
  return null;
}

/**
 * Finds all rows matching field === value.
 */
function findRowsByField_(sheetName, field, value) {
  const rows = getAllRows_(sheetName);
  const target = String(value);
  return rows.filter(function (row) {
    return String(row[field]) === target;
  });
}

/**
 * Appends a single record to a sheet under ScriptLock.
 */
function appendRow_(sheetName, recordObj) {
  const headers = SHEET_HEADERS[sheetName];
  if (!headers) throw new Error('Unknown sheet name: ' + sheetName);

  return withScriptLock_(function () {
    const ss = getSpreadsheet_();
    const sheet = ss.getSheetByName(sheetName);
    const orderedRow = headers.map(function (col) {
      return sanitizeCell_(recordObj[col]);
    });
    sheet.appendRow(orderedRow);
    return recordObj;
  });
}

/**
 * Updates an existing row matched by idField === idValue under ScriptLock.
 * Returns the merged object, or null if not found.
 */
function updateRowById_(sheetName, idField, idValue, updatesObj) {
  const headers = SHEET_HEADERS[sheetName];
  if (!headers) throw new Error('Unknown sheet name: ' + sheetName);

  return withScriptLock_(function () {
    const ss = getSpreadsheet_();
    const sheet = ss.getSheetByName(sheetName);
    const rows = getAllRowsFromSheet_(sheet, headers);
    const target = String(idValue);

    for (let i = 0; i < rows.length; i++) {
      if (String(rows[i][idField]) === target) {
        const merged = Object.assign({}, rows[i], updatesObj);
        const orderedRow = headers.map(function (col) {
          return sanitizeCell_(merged[col]);
        });
        sheet.getRange(rows[i]._rowIndex, 1, 1, headers.length).setValues([orderedRow]);
        delete merged._rowIndex;
        return merged;
      }
    }
    return null;
  });
}

/**
 * Deletes a single row matched by idField === idValue under ScriptLock.
 */
function deleteRowById_(sheetName, idField, idValue) {
  const headers = SHEET_HEADERS[sheetName];
  if (!headers) throw new Error('Unknown sheet name: ' + sheetName);

  return withScriptLock_(function () {
    const ss = getSpreadsheet_();
    const sheet = ss.getSheetByName(sheetName);
    const rows = getAllRowsFromSheet_(sheet, headers);
    const target = String(idValue);

    for (let i = rows.length - 1; i >= 0; i--) {
      if (String(rows[i][idField]) === target) {
        sheet.deleteRow(rows[i]._rowIndex);
        return true;
      }
    }
    return false;
  });
}

/**
 * Deletes all rows matching a predicate (iterating bottom-up) under ScriptLock.
 * Returns count of deleted rows.
 */
function deleteRowsWhere_(sheetName, predicateFn) {
  const headers = SHEET_HEADERS[sheetName];
  if (!headers) throw new Error('Unknown sheet name: ' + sheetName);

  return withScriptLock_(function () {
    const ss = getSpreadsheet_();
    const sheet = ss.getSheetByName(sheetName);
    const rows = getAllRowsFromSheet_(sheet, headers);
    let deleted = 0;

    for (let i = rows.length - 1; i >= 0; i--) {
      if (predicateFn(rows[i])) {
        sheet.deleteRow(rows[i]._rowIndex);
        deleted++;
      }
    }
    return deleted;
  });
}

/**
 * Reads SystemSettings as a key-value map with ScriptCache caching.
 */
function getSettingsMap_() {
  const cache = CacheService.getScriptCache();
  const cached = cache.get(CACHE_KEYS.SETTINGS_MAP);
  if (cached) {
    const parsed = safeJsonParse_(cached, null);
    if (parsed) return parsed;
  }

  const rows = getAllRows_(SHEETS.SYSTEM_SETTINGS);
  const map = {};
  DEFAULT_SETTINGS.forEach(function (entry) {
    map[entry[0]] = entry[1];
  });
  rows.forEach(function (row) {
    if (row.settingKey) {
      map[String(row.settingKey)] = row.settingValue !== undefined ? String(row.settingValue) : '';
    }
  });

  cache.put(CACHE_KEYS.SETTINGS_MAP, JSON.stringify(map), APP_CONFIG.CACHE_TTL_SECONDS);
  return map;
}

/**
 * Updates or inserts a SystemSettings entry and invalidates cache.
 */
function upsertSetting_(key, value, updatedBy, description) {
  return withScriptLock_(function () {
    const ss = getSpreadsheet_();
    const sheet = ss.getSheetByName(SHEETS.SYSTEM_SETTINGS);
    const headers = SHEET_HEADERS.SystemSettings;
    const rows = getAllRowsFromSheet_(sheet, headers);
    const ts = nowIso_();

    for (let i = 0; i < rows.length; i++) {
      if (String(rows[i].settingKey) === String(key)) {
        const merged = {
          settingKey: key,
          settingValue: String(value),
          description: description !== undefined ? description : rows[i].description,
          updatedBy: updatedBy || 'ADMIN',
          updatedAt: ts
        };
        const ordered = headers.map(function (col) {
          return sanitizeCell_(merged[col]);
        });
        sheet.getRange(rows[i]._rowIndex, 1, 1, headers.length).setValues([ordered]);
        invalidateCache_(CACHE_KEYS.SETTINGS_MAP);
        return merged;
      }
    }

    const newRow = {
      settingKey: key,
      settingValue: String(value),
      description: description || '',
      updatedBy: updatedBy || 'ADMIN',
      updatedAt: ts
    };
    sheet.appendRow(headers.map(function (col) {
      return sanitizeCell_(newRow[col]);
    }));
    invalidateCache_(CACHE_KEYS.SETTINGS_MAP);
    return newRow;
  });
}

/**
 * Removes a cache entry safely.
 */
function invalidateCache_(key) {
  try {
    CacheService.getScriptCache().remove(key);
  } catch (err) {
    // Non-fatal cache invalidation error
  }
}

/**
 * Safely writes runtime errors to ErrorLogs sheet without throwing.
 */
function logErrorSafe_(sourceFunction, err, contextObj) {
  try {
    const msg = err && err.message ? err.message : String(err);
    const stack = err && err.stack ? err.stack : '';
    appendRow_(SHEETS.ERROR_LOGS, {
      errorId: generateId_('ERR'),
      sourceFunction: String(sourceFunction || 'unknown'),
      errorMessage: msg,
      contextJson: JSON.stringify({
        context: contextObj || null,
        stack: String(stack).substring(0, 1500)
      }),
      resolved: false,
      timestamp: nowIso_()
    });
  } catch (loggingErr) {
    console.error('ErrorLogs failure:', loggingErr);
  }
}
