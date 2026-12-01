/**
 * DriveService.gs
 * Google Drive folder management, validated file uploads, private document retrieval,
 * and automated Drive backups with retention cleanup.
 */

const DRIVE_SUBFOLDERS = Object.freeze({
  SPACE_PHOTOS: 'SpacePhotos',
  KYC_OWNERSHIP: 'KycAndOwnership',
  PAYMENT_PROOFS: 'PaymentProofs',
  BACKUPS: '_Backups'
});

/**
 * Finds or creates a subfolder inside a parent Drive folder.
 */
function getOrCreateSubfolder_(parentFolder, folderName) {
  const iter = parentFolder.getFoldersByName(folderName);
  if (iter.hasNext()) {
    return iter.next();
  }
  return parentFolder.createFolder(folderName);
}

/**
 * Ensures the root Drive folder and all 4 structured subfolders exist.
 */
function ensureDriveFolders_() {
  let rootId = getScriptProp_(PROP_KEYS.DRIVE_ROOT_FOLDER_ID, '');
  let rootFolder = null;

  if (rootId) {
    try {
      rootFolder = DriveApp.getFolderById(rootId);
    } catch (err) {
      rootFolder = null;
    }
  }

  if (!rootFolder) {
    rootFolder = DriveApp.createFolder(APP_CONFIG.APP_NAME + ' - Files');
    rootId = rootFolder.getId();
    setScriptProp_(PROP_KEYS.DRIVE_ROOT_FOLDER_ID, rootId);
  }

  return {
    root: rootFolder,
    spacePhotos: getOrCreateSubfolder_(rootFolder, DRIVE_SUBFOLDERS.SPACE_PHOTOS),
    kycOwnership: getOrCreateSubfolder_(rootFolder, DRIVE_SUBFOLDERS.KYC_OWNERSHIP),
    paymentProofs: getOrCreateSubfolder_(rootFolder, DRIVE_SUBFOLDERS.PAYMENT_PROOFS),
    backups: getOrCreateSubfolder_(rootFolder, DRIVE_SUBFOLDERS.BACKUPS)
  };
}

/**
 * Validates and uploads a base64-encoded file into the appropriate Drive subfolder.
 * Enforces MIME allowlists, 2.5 MB max size, and privacy isolation.
 */
function uploadBase64File_(category, rawFileName, mimeType, base64Input, uploaderUserId) {
  if (!base64Input || typeof base64Input !== 'string') {
    const err = new Error('File payload is empty.');
    err.code = 'VALIDATION_ERROR';
    throw err;
  }

  let allowedMimes;
  let targetFolderKey;
  let makePublicRead = false;

  const folders = ensureDriveFolders_();

  if (category === 'SPACE_PHOTO') {
    allowedMimes = APP_CONFIG.ALLOWED_IMAGE_MIMES;
    targetFolderKey = 'spacePhotos';
    makePublicRead = true;
  } else if (category === 'KYC_DOC' || category === 'OWNERSHIP_DOC') {
    allowedMimes = APP_CONFIG.ALLOWED_DOC_MIMES;
    targetFolderKey = 'kycOwnership';
    makePublicRead = false;
  } else if (category === 'PAYMENT_PROOF') {
    allowedMimes = APP_CONFIG.ALLOWED_DOC_MIMES;
    targetFolderKey = 'paymentProofs';
    makePublicRead = false;
  } else {
    const err = new Error('Unsupported upload category: ' + category);
    err.code = 'VALIDATION_ERROR';
    throw err;
  }

  if (allowedMimes.indexOf(mimeType) === -1) {
    const err = new Error('Unsupported file type (' + mimeType + '). Allowed: ' + allowedMimes.join(', '));
    err.code = 'VALIDATION_ERROR';
    throw err;
  }

  const cleanBase64 = base64Input.indexOf('base64,') !== -1
    ? base64Input.split('base64,')[1]
    : base64Input;

  const decodedBytes = Utilities.base64Decode(cleanBase64);
  if (decodedBytes.length === 0 || decodedBytes.length > APP_CONFIG.MAX_UPLOAD_BYTES) {
    const err = new Error('File size must be between 1 byte and 2.5 MB.');
    err.code = 'VALIDATION_ERROR';
    throw err;
  }

  const safeBaseName = String(rawFileName || 'upload')
    .replace(/[^A-Za-z0-9._-]/g, '_')
    .substring(0, 60);
  const stampedName = category + '_' + (uploaderUserId || 'USR') + '_' + Date.now() + '_' + safeBaseName;

  const blob = Utilities.newBlob(decodedBytes, mimeType, stampedName);
  const file = folders[targetFolderKey].createFile(blob);

  if (makePublicRead) {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } else {
    file.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);
  }

  const fileId = file.getId();
  return {
    driveFileId: fileId,
    fileName: stampedName,
    mimeType: mimeType,
    sizeBytes: decodedBytes.length,
    thumbnailUrl: makePublicRead
      ? 'https://drive.google.com/thumbnail?id=' + fileId + '&sz=w1200'
      : ''
  };
}

/**
 * Retrieves a private Drive document as a data URI for authorised viewing
 * (Admin/Ops or the verified file owner).
 */
function getPrivateFileDataUri_(driveFileId, actorUser) {
  if (!driveFileId) {
    const err = new Error('File ID is required.');
    err.code = 'VALIDATION_ERROR';
    throw err;
  }

  const folders = ensureDriveFolders_();
  const allowedParentIds = [
    folders.kycOwnership.getId(),
    folders.paymentProofs.getId(),
    folders.spacePhotos.getId()
  ];

  const file = DriveApp.getFileById(String(driveFileId).trim());
  const parents = file.getParents();
  let belongsToApp = false;
  while (parents.hasNext()) {
    if (allowedParentIds.indexOf(parents.next().getId()) !== -1) {
      belongsToApp = true;
      break;
    }
  }

  if (!belongsToApp) {
    const err = new Error('Requested file is outside marketplace storage.');
    err.code = 'FORBIDDEN';
    throw err;
  }

  // Authorisation: Admin/Ops can view any marketplace doc; regular users only files whose name carries their userId
  const isPrivileged = actorUser.role === ROLES.ADMIN || actorUser.role === ROLES.OPS;
  const fileName = file.getName();
  const isOwnerByTag = fileName.indexOf('_' + actorUser.userId + '_') !== -1;

  if (!isPrivileged && !isOwnerByTag) {
    const err = new Error('You do not have permission to view this document.');
    err.code = 'FORBIDDEN';
    throw err;
  }

  const blob = file.getBlob();
  const mime = blob.getContentType();
  const base64 = Utilities.base64Encode(blob.getBytes());

  return {
    driveFileId: driveFileId,
    fileName: fileName,
    mimeType: mime,
    dataUri: 'data:' + mime + ';base64,' + base64
  };
}

/**
 * Converts a 2D array into RFC-4180 compliant CSV text.
 */
function toCsvString_(headers, rows, rowMapperFn) {
  const escapeCell = function (val) {
    const s = val === null || val === undefined ? '' : String(val);
    if (/[",\n\r]/.test(s)) {
      return '"' + s.replace(/"/g, '""') + '"';
    }
    return s;
  };

  const lines = [headers.map(escapeCell).join(',')];
  rows.forEach(function (r) {
    const arr = rowMapperFn ? rowMapperFn(r) : headers.map(function (h) { return r[h]; });
    lines.push(arr.map(escapeCell).join(','));
  });
  return lines.join('\r\n');
}

/**
 * Exports a full CSV snapshot of all database sheets into Google Drive _Backups
 * and prunes backup folders older than APP_CONFIG.BACKUP_RETENTION_DAYS.
 */
function runBackupToDrive_(actorUserId) {
  const folders = ensureDriveFolders_();
  const stamp = nowIso_().replace(/[:.]/g, '-').substring(0, 19);
  const snapshotFolder = folders.backups.createFolder('Backup_' + stamp);

  const sheetNames = Object.keys(SHEET_HEADERS);
  const summary = [];

  sheetNames.forEach(function (name) {
    const headers = SHEET_HEADERS[name];
    const rows = getAllRows_(name);
    const csv = toCsvString_(headers, rows);
    snapshotFolder.createFile(name + '.csv', csv, MimeType.CSV);
    summary.push({ sheet: name, rows: rows.length });
  });

  // Retention cleanup
  const cutoffMs = Date.now() - APP_CONFIG.BACKUP_RETENTION_DAYS * 86400000;
  const subIter = folders.backups.getFolders();
  let pruned = 0;
  while (subIter.hasNext()) {
    const f = subIter.next();
    if (f.getId() !== snapshotFolder.getId() && f.getDateCreated().getTime() < cutoffMs) {
      f.setTrashed(true);
      pruned++;
    }
  }

  writeAuditLog_(
    actorUserId || 'SYSTEM_TRIGGER',
    actorUserId ? 'ADMIN' : 'SYSTEM',
    'DRIVE_BACKUP',
    'SYSTEM',
    snapshotFolder.getId(),
    { sheetsBackedUp: summary.length, oldFoldersPruned: pruned }
  );

  return {
    backupFolderId: snapshotFolder.getId(),
    backupFolderName: snapshotFolder.getName(),
    sheets: summary,
    prunedOldBackups: pruned
  };
}
