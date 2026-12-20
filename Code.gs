/**
 * Cinephile — Google Apps Script Backend (Code.gs)
 *
 * SETUP:
 * 1. Open your Google Sheet -> Extensions -> Apps Script.
 * 2. Paste this entire file into Code.gs (replacing any starter code).
 * 3. In Project Settings -> Script Properties, add:
 *      Key:   SHEETS_TOKEN
 *      Value: <a strong random secret string, matching VITE_SHEETS_TOKEN>
 * 4. Run `bootstrapSheet()` once from the editor toolbar to grant permissions,
 *    create the Wishlist tab if missing, and add Date Watched / Rating / Progress columns.
 * 5. Click Deploy -> New deployment -> Web app:
 *      Execute as: Me
 *      Who has access: Anyone
 * 6. Copy the deployed Web App URL into VITE_SHEETS_API_URL in your frontend .env file.
 */

var DEFAULT_LIST_TABS = ['MCU', 'DCU', 'Star Wars', 'Hollywood', 'Korean'];
var WISHLIST_TAB = 'Wishlist';
var HEADER_ROW = 2;
var DATA_START_ROW = 3;
var START_COL = 2; // Column B

var DEFAULT_LIST_HEADERS = [
  'SL No',
  'Title',
  'Format',
  'Details',
  'Release Date',
  'Duration',
  'Era / Phase',
  'Notes',
  'Status',
  'Date Started',
  'Date Watched',
  'Rating',
  'Progress',
  'Downloaded',
  'Queue Order',
  'Tags',
  'Rewatches',
  'Season Logs',
];

var REQUIRED_EXTRA_HEADERS = [
  'Date Started',
  'Date Watched',
  'Rating',
  'Progress',
  'Downloaded',
  'Queue Order',
  'Tags',
  'Rewatches',
  'Season Logs',
];
var WISHLIST_HEADERS = [
  'Title',
  'Media Type',
  'Year',
  'TMDB ID',
  'Poster Path',
  'Backdrop Path',
  'Overview',
  'Where to Watch',
  'Notes',
  'Added At',
  'Priority',
];

function getSecretToken_() {
  var prop = PropertiesService.getScriptProperties().getProperty('SHEETS_TOKEN');
  if (prop && prop.trim().length > 0) {
    return prop.trim();
  }
  return '';
}

function jsonResponse_(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function normalizeHeader_(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function isReservedTab_(name) {
  return String(name || '').trim().toLowerCase() === WISHLIST_TAB.toLowerCase();
}

function sanitizeTabName_(name) {
  return String(name || '')
    .trim()
    .replace(/[\\\/?*\[\]:]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 90);
}

function formatCellValue_(value) {
  if (value instanceof Date) {
    var year = value.getFullYear();
    var month = String(value.getMonth() + 1).padStart(2, '0');
    var day = String(value.getDate()).padStart(2, '0');
    return year + '-' + month + '-' + day;
  }
  if (value === null || value === undefined) {
    return '';
  }
  return value;
}

function ensureListTabHeaders_(sheet) {
  var lastCol = Math.max(sheet.getLastColumn(), START_COL);
  var numCols = Math.max(lastCol - START_COL + 1, 1);
  var headers = sheet.getRange(HEADER_ROW, START_COL, 1, numCols).getValues()[0];

  var hasAnyHeader = headers.some(function (h) {
    return String(h || '').trim() !== '';
  });

  if (!hasAnyHeader) {
    sheet
      .getRange(HEADER_ROW, START_COL, 1, DEFAULT_LIST_HEADERS.length)
      .setValues([DEFAULT_LIST_HEADERS])
      .setFontWeight('bold');
    return;
  }

  var lastUsedOffset = -1;
  for (var i = headers.length - 1; i >= 0; i--) {
    if (String(headers[i] || '').trim() !== '') {
      lastUsedOffset = i;
      break;
    }
  }

  var normalized = headers.map(normalizeHeader_);
  var nextCol = START_COL + lastUsedOffset + 1;

  REQUIRED_EXTRA_HEADERS.forEach(function (extraHeader) {
    var target = normalizeHeader_(extraHeader);
    if (normalized.indexOf(target) === -1) {
      sheet.getRange(HEADER_ROW, nextCol).setValue(extraHeader).setFontWeight('bold');
      normalized.push(target);
      nextCol++;
    }
  });
}

function ensureListSheet_(ss, tabName) {
  var clean = sanitizeTabName_(tabName);
  if (!clean || isReservedTab_(clean)) {
    return null;
  }
  var sheet = ss.getSheetByName(clean);
  if (!sheet) {
    sheet = ss.insertSheet(clean);
  }
  ensureListTabHeaders_(sheet);
  return sheet;
}

function getAllListSheets_(ss) {
  return ss.getSheets().filter(function (s) {
    return !isReservedTab_(s.getName());
  });
}

/**
 * Ensures default tabs & Wishlist exist, and adds missing Date Watched, Rating,
 * and Progress columns on Row 2 of every list tab (including custom user-created tabs).
 */
function bootstrapSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();

  DEFAULT_LIST_TABS.forEach(function (tabName) {
    ensureListSheet_(ss, tabName);
  });

  // Also ensure any custom user tabs have the required extra columns
  getAllListSheets_(ss).forEach(function (sheet) {
    ensureListTabHeaders_(sheet);
  });

  var wishlistSheet = ss.getSheetByName(WISHLIST_TAB);
  if (!wishlistSheet) {
    wishlistSheet = ss.insertSheet(WISHLIST_TAB);
    wishlistSheet
      .getRange(HEADER_ROW, START_COL, 1, WISHLIST_HEADERS.length)
      .setValues([WISHLIST_HEADERS])
      .setFontWeight('bold');
  } else {
    var wLastCol = Math.max(wishlistSheet.getLastColumn(), START_COL);
    var wNumCols = Math.max(wLastCol - START_COL + 1, 1);
    var wHeaders = wishlistSheet.getRange(HEADER_ROW, START_COL, 1, wNumCols).getValues()[0];
    var hasAny = wHeaders.some(function (h) {
      return String(h || '').trim() !== '';
    });
    if (!hasAny) {
      wishlistSheet
        .getRange(HEADER_ROW, START_COL, 1, WISHLIST_HEADERS.length)
        .setValues([WISHLIST_HEADERS])
        .setFontWeight('bold');
    } else {
      ensureHeaderCol_(wishlistSheet, 'Priority', ['tier', 'wishlist priority']);
    }
  }
}

/**
 * Reads a sheet dynamically using Row 2 headers starting at column B.
 */
function readTab_(sheet) {
  if (!sheet) {
    return { headers: [], rows: [] };
  }

  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();
  if (lastCol < START_COL) {
    return { headers: [], rows: [] };
  }

  var numCols = lastCol - START_COL + 1;
  var rawHeaders = sheet.getRange(HEADER_ROW, START_COL, 1, numCols).getValues()[0];

  var headerMap = [];
  for (var c = 0; c < rawHeaders.length; c++) {
    var label = String(rawHeaders[c] || '').trim();
    if (label !== '') {
      headerMap.push({ index: c, label: label, key: normalizeHeader_(label) });
    }
  }

  if (lastRow < DATA_START_ROW || headerMap.length === 0) {
    return {
      headers: headerMap.map(function (h) {
        return h.label;
      }),
      rows: [],
    };
  }

  var numRows = lastRow - DATA_START_ROW + 1;
  var values = sheet.getRange(DATA_START_ROW, START_COL, numRows, numCols).getValues();

  var rows = [];
  for (var r = 0; r < values.length; r++) {
    var rowValues = values[r];
    var hasContent = false;
    var record = { sheetRow: DATA_START_ROW + r };

    for (var h = 0; h < headerMap.length; h++) {
      var entry = headerMap[h];
      var formatted = formatCellValue_(rowValues[entry.index]);
      record[entry.label] = formatted;
      if (String(formatted).trim() !== '') {
        hasContent = true;
      }
    }

    if (hasContent) {
      rows.push(record);
    }
  }

  return {
    headers: headerMap.map(function (h) {
      return h.label;
    }),
    rows: rows,
  };
}

function findHeaderCol_(sheet, aliases) {
  var lastCol = Math.max(sheet.getLastColumn(), START_COL);
  var numCols = Math.max(lastCol - START_COL + 1, 1);
  var headers = sheet.getRange(HEADER_ROW, START_COL, 1, numCols).getValues()[0];
  var normalizedAliases = aliases.map(normalizeHeader_);

  for (var i = 0; i < headers.length; i++) {
    var key = normalizeHeader_(headers[i]);
    if (normalizedAliases.indexOf(key) !== -1) {
      return START_COL + i;
    }
  }
  return -1;
}

function ensureHeaderCol_(sheet, label, aliases) {
  var existing = findHeaderCol_(sheet, [label].concat(aliases || []));
  if (existing !== -1) {
    return existing;
  }

  var lastCol = Math.max(sheet.getLastColumn(), START_COL);
  var numCols = Math.max(lastCol - START_COL + 1, 1);
  var headers = sheet.getRange(HEADER_ROW, START_COL, 1, numCols).getValues()[0];
  var lastUsedOffset = -1;
  for (var i = headers.length - 1; i >= 0; i--) {
    if (String(headers[i] || '').trim() !== '') {
      lastUsedOffset = i;
      break;
    }
  }
  var targetCol = START_COL + lastUsedOffset + 1;
  sheet.getRange(HEADER_ROW, targetCol).setValue(label).setFontWeight('bold');
  return targetCol;
}

function getFieldAliases_(field) {
  switch (String(field || '').toLowerCase()) {
    case 'notes':
      return { label: 'Notes', aliases: ['note', 'comments', 'thoughts'] };
    case 'rating':
      return { label: 'Rating', aliases: ['my rating', 'score', 'stars'] };
    case 'datestarted':
    case 'date started':
      return { label: 'Date Started', aliases: ['start date', 'started watching', 'watch start'] };
    case 'datewatched':
    case 'date watched':
      return { label: 'Date Watched', aliases: ['watched date', 'completed date', 'date finished', 'end date'] };
    case 'progress':
      return { label: 'Progress', aliases: ['episodes watched', 'ep progress', 'current ep'] };
    case 'status':
      return { label: 'Status', aliases: ['watch status', 'state'] };
    case 'downloaded':
    case 'download':
      return { label: 'Downloaded', aliases: ['download', 'offline', 'downloaded status'] };
    case 'queueorder':
    case 'queue order':
      return { label: 'Queue Order', aliases: ['to watch order', 'priority', 'precedence', 'queue rank'] };
    case 'tags':
    case 'moods':
      return { label: 'Tags', aliases: ['tag', 'moods', 'labels'] };
    case 'rewatches':
      return { label: 'Rewatches', aliases: ['rewatch dates', 'rewatch log'] };
    case 'seasonlogs':
    case 'season logs':
      return { label: 'Season Logs', aliases: ['season status', 'seasons log'] };
    default:
      return null;
  }
}

function getNextSlNo_(sheet) {
  var slCol = findHeaderCol_(sheet, ['SL No', 'SL', 'No', '#', 'Order', 'Serial']);
  var lastRow = sheet.getLastRow();
  if (slCol === -1 || lastRow < DATA_START_ROW) {
    return Math.max(lastRow - DATA_START_ROW + 2, 1);
  }
  var vals = sheet.getRange(DATA_START_ROW, slCol, lastRow - DATA_START_ROW + 1, 1).getValues();
  var maxNo = 0;
  for (var i = 0; i < vals.length; i++) {
    var num = parseInt(String(vals[i][0] || '').trim(), 10);
    if (!isNaN(num) && num > maxNo) {
      maxNo = num;
    }
  }
  return maxNo + 1;
}

function renumberSlNo_(sheet) {
  var slCol = findHeaderCol_(sheet, ['SL No', 'SL', 'No', '#', 'Order', 'Serial']);
  var lastRow = sheet.getLastRow();
  if (slCol !== -1 && lastRow >= DATA_START_ROW) {
    var rowCount = lastRow - DATA_START_ROW + 1;
    var seq = [];
    for (var s = 1; s <= rowCount; s++) {
      seq.push([s]);
    }
    sheet.getRange(DATA_START_ROW, slCol, rowCount, 1).setValues(seq);
  }
}

function writeRowToSheet_(sheet, item, insertBeforeRow) {
  ensureListTabHeaders_(sheet);
  var lastCol = Math.max(sheet.getLastColumn(), START_COL);
  var numCols = Math.max(lastCol - START_COL + 1, 1);
  var headers = sheet.getRange(HEADER_ROW, START_COL, 1, numCols).getValues()[0];
  var lastRow = sheet.getLastRow();
  var appendRow = Math.max(lastRow + 1, DATA_START_ROW);
  var beforeRow = Number(insertBeforeRow);
  var insertedInMiddle = beforeRow && beforeRow >= DATA_START_ROW && beforeRow <= lastRow;

  var targetRow = insertedInMiddle ? beforeRow : appendRow;
  var slNo = insertedInMiddle ? beforeRow - DATA_START_ROW + 1 : getNextSlNo_(sheet);

  if (insertedInMiddle) {
    sheet.insertRowBefore(targetRow);
  }

  var values = headers.map(function (h) {
    var key = normalizeHeader_(h);
    if (key === 'sl no' || key === 'sl' || key === 'no' || key === 'order' || key === 'serial') {
      return slNo;
    }
    if (key === 'title' || key === 'name') {
      return String(item.title || '').trim();
    }
    if (key === 'format' || key === 'type') {
      return String(item.format || 'Movie').trim();
    }
    if (key === 'details' || key === 'episodes' || key === 'season') {
      return String(item.details || 'N/A').trim();
    }
    if (key === 'release date' || key === 'year' || key === 'release' || key === 'release year') {
      return String(item.releaseDate || 'TBD').trim();
    }
    if (key === 'duration' || key === 'runtime' || key === 'length') {
      return String(item.duration || 'TBD').trim();
    }
    if (key === 'era phase' || key === 'era' || key === 'phase' || key === 'saga' || key === 'category') {
      return String(item.era || '').trim();
    }
    if (key === 'notes' || key === 'note' || key === 'comments') {
      return String(item.notes || '').trim();
    }
    if (key === 'status' || key === 'watch status' || key === 'state') {
      return String(item.status || 'Unwatched').trim();
    }
    if (key === 'date started' || key === 'start date' || key === 'started watching' || key === 'watch start') {
      return String(item.dateStarted || '').trim();
    }
    if (key === 'date watched' || key === 'watched date' || key === 'date finished' || key === 'end date') {
      return String(item.dateWatched || '').trim();
    }
    if (key === 'rating' || key === 'my rating' || key === 'score') {
      return item.rating ? Number(item.rating) : '';
    }
    if (key === 'progress' || key === 'episodes watched') {
      return item.progress ? Number(item.progress) : '';
    }
    if (key === 'downloaded' || key === 'download' || key === 'offline' || key === 'downloaded status') {
      return String(item.downloaded || '').trim();
    }
    if (key === 'queue order' || key === 'to watch order' || key === 'priority' || key === 'precedence' || key === 'queue rank') {
      return item.queueOrder ? Number(item.queueOrder) : '';
    }
    if (key === 'tags' || key === 'tag' || key === 'moods' || key === 'labels') {
      return String(item.tags || '').trim();
    }
    if (key === 'rewatches' || key === 'rewatch dates' || key === 'rewatch log') {
      return String(item.rewatches || '').trim();
    }
    if (key === 'season logs' || key === 'season status' || key === 'seasons log') {
      return String(item.seasonLogs || '').trim();
    }
    return '';
  });

  sheet.getRange(targetRow, START_COL, 1, numCols).setValues([values]);

  if (insertedInMiddle) {
    renumberSlNo_(sheet);
    slNo = targetRow - DATA_START_ROW + 1;
  }

  return { sheetRow: targetRow, slNo: slNo, renumbered: Boolean(insertedInMiddle) };
}

function doGet() {
  try {
    bootstrapSheet();
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var tabs = {};

    // Dynamically return every non-Wishlist tab (including custom user lists)
    getAllListSheets_(ss).forEach(function (sheet) {
      tabs[sheet.getName()] = readTab_(sheet);
    });

    var wishlist = readTab_(ss.getSheetByName(WISHLIST_TAB));

    return jsonResponse_({
      ok: true,
      updatedAt: new Date().toISOString(),
      tabs: tabs,
      wishlist: wishlist,
    });
  } catch (err) {
    return jsonResponse_({
      ok: false,
      error: err && err.message ? err.message : String(err),
    });
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);

    var rawBody = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    var body = JSON.parse(rawBody);

    var expectedToken = getSecretToken_();
    if (!expectedToken) {
      return jsonResponse_({
        ok: false,
        error: 'Server token is not configured. Set Script Property SHEETS_TOKEN.',
      });
    }
    if (String(body.token || '') !== expectedToken) {
      return jsonResponse_({ ok: false, error: 'Unauthorized: invalid token.' });
    }

    bootstrapSheet();
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var action = String(body.action || '').trim();

    if (action === 'createList') {
      var listName = sanitizeTabName_(body.name);
      if (!listName) {
        return jsonResponse_({ ok: false, error: 'List name is required.' });
      }
      if (isReservedTab_(listName)) {
        return jsonResponse_({ ok: false, error: 'Wishlist is reserved.' });
      }
      var createdSheet = ensureListSheet_(ss, listName);
      return jsonResponse_({
        ok: true,
        action: action,
        name: createdSheet.getName(),
      });
    }

    if (action === 'renameList') {
      var oldName = String(body.oldName || '').trim();
      var newName = sanitizeTabName_(body.newName);
      if (!oldName || !newName) {
        return jsonResponse_({ ok: false, error: 'Old and new list names are required.' });
      }
      if (isReservedTab_(oldName) || isReservedTab_(newName)) {
        return jsonResponse_({ ok: false, error: 'Wishlist is reserved.' });
      }
      var renameSheet = ss.getSheetByName(oldName);
      if (!renameSheet) {
        return jsonResponse_({ ok: false, error: 'List tab not found: ' + oldName });
      }
      if (oldName !== newName && ss.getSheetByName(newName)) {
        return jsonResponse_({ ok: false, error: 'A list named "' + newName + '" already exists.' });
      }
      if (oldName !== newName) {
        renameSheet.setName(newName);
      }
      return jsonResponse_({ ok: true, action: action, oldName: oldName, newName: newName });
    }

    if (action === 'deleteList') {
      var delListName = String(body.name || '').trim();
      if (!delListName || isReservedTab_(delListName)) {
        return jsonResponse_({ ok: false, error: 'Invalid list name.' });
      }
      var targetDelSheet = ss.getSheetByName(delListName);
      if (!targetDelSheet) {
        return jsonResponse_({ ok: false, error: 'List tab not found: ' + delListName });
      }
      if (targetDelSheet.getLastRow() >= DATA_START_ROW) {
        var existingRows = readTab_(targetDelSheet).rows;
        if (existingRows.length > 0) {
          return jsonResponse_({ ok: false, error: 'Cannot delete a non-empty list. Move or delete its titles first.' });
        }
      }
      if (ss.getSheets().length <= 1) {
        return jsonResponse_({ ok: false, error: 'Cannot delete the last remaining sheet.' });
      }
      ss.deleteSheet(targetDelSheet);
      return jsonResponse_({ ok: true, action: action, name: delListName });
    }

    if (action === 'updateStatus') {
      var tab = String(body.tab || '').trim();
      var row = Number(body.sheetRow);
      var status = String(body.status || '').trim();
      var allowed = ['Unwatched', 'To-Watch', 'Watching', 'Watched'];
      var statusSheet = ss.getSheetByName(tab);
      if (!statusSheet || isReservedTab_(tab)) {
        return jsonResponse_({ ok: false, error: 'Invalid list tab: ' + tab });
      }
      if (!row || row < DATA_START_ROW) {
        return jsonResponse_({ ok: false, error: 'Invalid sheetRow.' });
      }
      if (allowed.indexOf(status) === -1) {
        return jsonResponse_({ ok: false, error: 'Invalid status value.' });
      }

      var statusCol = ensureHeaderCol_(statusSheet, 'Status', ['watch status', 'state']);
      statusSheet.getRange(row, statusCol).setValue(status);

      if (body.dateStarted !== undefined) {
        var dsCol = ensureHeaderCol_(statusSheet, 'Date Started', ['start date', 'started watching', 'watch start']);
        statusSheet.getRange(row, dsCol).setValue(String(body.dateStarted || ''));
      }
      if (body.dateWatched !== undefined) {
        var dwCol = ensureHeaderCol_(statusSheet, 'Date Watched', ['watched date', 'completed date', 'date finished', 'end date']);
        statusSheet.getRange(row, dwCol).setValue(String(body.dateWatched || ''));
      }
      if (body.progress !== undefined) {
        var progCol = ensureHeaderCol_(statusSheet, 'Progress', ['episodes watched']);
        statusSheet.getRange(row, progCol).setValue(body.progress === '' ? '' : Number(body.progress));
      }
      if (body.queueOrder !== undefined) {
        var qCol = ensureHeaderCol_(statusSheet, 'Queue Order', ['to watch order', 'priority', 'precedence', 'queue rank']);
        statusSheet.getRange(row, qCol).setValue(body.queueOrder === '' || Number(body.queueOrder) <= 0 ? '' : Number(body.queueOrder));
      }

      return jsonResponse_({ ok: true, action: action, tab: tab, sheetRow: row, status: status });
    }

    if (action === 'updateField') {
      var fTab = String(body.tab || '').trim();
      var fRow = Number(body.sheetRow);
      var field = String(body.field || '').trim();
      var meta = getFieldAliases_(field);
      var fieldSheet = ss.getSheetByName(fTab);

      if (!fieldSheet || isReservedTab_(fTab)) {
        return jsonResponse_({ ok: false, error: 'Invalid list tab: ' + fTab });
      }
      if (!fRow || fRow < DATA_START_ROW) {
        return jsonResponse_({ ok: false, error: 'Invalid sheetRow.' });
      }
      if (!meta) {
        return jsonResponse_({ ok: false, error: 'Unsupported field: ' + field });
      }

      var fieldCol = ensureHeaderCol_(fieldSheet, meta.label, meta.aliases);
      var val = body.value;
      var lowerField = field.toLowerCase();
      if (lowerField === 'rating' || lowerField === 'progress' || lowerField === 'queueorder' || lowerField === 'queue order') {
        val = val === '' || val === null || val === undefined || (lowerField.indexOf('queue') !== -1 && Number(val) <= 0) ? '' : Number(val);
      } else {
        val = val === null || val === undefined ? '' : String(val);
      }
      fieldSheet.getRange(fRow, fieldCol).setValue(val);

      return jsonResponse_({ ok: true, action: action, tab: fTab, sheetRow: fRow, field: field, value: val });
    }

    if (action === 'addTitle') {
      var addTab = sanitizeTabName_(body.tab);
      var item = body.item || {};
      if (!addTab || isReservedTab_(addTab)) {
        return jsonResponse_({ ok: false, error: 'Invalid list tab: ' + addTab });
      }
      if (!item.title || String(item.title).trim() === '') {
        return jsonResponse_({ ok: false, error: 'Title is required.' });
      }

      var addSheet = ensureListSheet_(ss, addTab);
      var inserted = writeRowToSheet_(addSheet, item, body.insertBeforeSheetRow);

      return jsonResponse_({
        ok: true,
        action: action,
        tab: addSheet.getName(),
        sheetRow: inserted.sheetRow,
        slNo: inserted.slNo,
        renumbered: inserted.renumbered,
      });
    }

    if (action === 'moveTitle') {
      var fromTab = String(body.fromTab || '').trim();
      var fromRow = Number(body.sheetRow);
      var toTab = sanitizeTabName_(body.toTab);
      var moveItem = body.item || {};

      var sourceSheet = ss.getSheetByName(fromTab);
      if (!sourceSheet || isReservedTab_(fromTab)) {
        return jsonResponse_({ ok: false, error: 'Invalid source list: ' + fromTab });
      }
      if (!fromRow || fromRow < DATA_START_ROW || fromRow > sourceSheet.getLastRow()) {
        return jsonResponse_({ ok: false, error: 'Invalid source sheetRow.' });
      }
      if (!toTab || isReservedTab_(toTab)) {
        return jsonResponse_({ ok: false, error: 'Invalid destination list: ' + toTab });
      }

      var destSheet = ensureListSheet_(ss, toTab);
      var movedResult = writeRowToSheet_(destSheet, moveItem, body.insertBeforeSheetRow);

      if (sourceSheet.getName() !== destSheet.getName()) {
        sourceSheet.deleteRow(fromRow);
        renumberSlNo_(sourceSheet);
      }

      return jsonResponse_({
        ok: true,
        action: action,
        fromTab: sourceSheet.getName(),
        toTab: destSheet.getName(),
        sheetRow: movedResult.sheetRow,
        slNo: movedResult.slNo,
      });
    }

    if (action === 'updateMeta') {
      var mTab = String(body.tab || '').trim();
      var mRow = Number(body.sheetRow);
      var metaPatch = body.item || {};
      var metaSheet = ss.getSheetByName(mTab);

      if (!metaSheet || isReservedTab_(mTab)) {
        return jsonResponse_({ ok: false, error: 'Invalid list tab: ' + mTab });
      }
      if (!mRow || mRow < DATA_START_ROW || mRow > metaSheet.getLastRow()) {
        return jsonResponse_({ ok: false, error: 'Invalid sheetRow.' });
      }
      if (metaPatch.title !== undefined && String(metaPatch.title).trim() === '') {
        return jsonResponse_({ ok: false, error: 'Title is required.' });
      }

      if (metaPatch.title !== undefined) {
        var titleCol = ensureHeaderCol_(metaSheet, 'Title', ['name']);
        metaSheet.getRange(mRow, titleCol).setValue(String(metaPatch.title).trim());
      }
      if (metaPatch.format !== undefined) {
        var fmtCol = ensureHeaderCol_(metaSheet, 'Format', ['type']);
        metaSheet.getRange(mRow, fmtCol).setValue(String(metaPatch.format).trim());
      }
      if (metaPatch.details !== undefined) {
        var detCol = ensureHeaderCol_(metaSheet, 'Details', ['episodes', 'season']);
        metaSheet.getRange(mRow, detCol).setValue(String(metaPatch.details || 'N/A').trim());
      }
      if (metaPatch.releaseDate !== undefined) {
        var rdCol = ensureHeaderCol_(metaSheet, 'Release Date', ['year', 'release', 'release year']);
        metaSheet.getRange(mRow, rdCol).setValue(String(metaPatch.releaseDate || 'TBD').trim());
      }
      if (metaPatch.duration !== undefined) {
        var durCol = ensureHeaderCol_(metaSheet, 'Duration', ['runtime', 'length']);
        metaSheet.getRange(mRow, durCol).setValue(String(metaPatch.duration || 'TBD').trim());
      }
      if (metaPatch.era !== undefined) {
        var eraCol = ensureHeaderCol_(metaSheet, 'Era / Phase', ['era', 'phase', 'saga', 'category']);
        metaSheet.getRange(mRow, eraCol).setValue(String(metaPatch.era || '').trim());
      }

      return jsonResponse_({ ok: true, action: action, tab: mTab, sheetRow: mRow });
    }

    if (action === 'deleteTitle') {
      var dtTab = String(body.tab || '').trim();
      var dtRow = Number(body.sheetRow);
      var dtSheet = ss.getSheetByName(dtTab);

      if (!dtSheet || isReservedTab_(dtTab)) {
        return jsonResponse_({ ok: false, error: 'Invalid list tab: ' + dtTab });
      }
      if (!dtRow || dtRow < DATA_START_ROW || dtRow > dtSheet.getLastRow()) {
        return jsonResponse_({ ok: false, error: 'Invalid sheetRow.' });
      }

      dtSheet.deleteRow(dtRow);
      renumberSlNo_(dtSheet);

      return jsonResponse_({ ok: true, action: action, tab: dtTab, sheetRow: dtRow });
    }

    if (action === 'reorderTitle') {
      var rTab = String(body.tab || '').trim();
      var fromR = Number(body.sheetRow);
      var targetPos = Number(body.targetPosition);
      var rSheet = ss.getSheetByName(rTab);

      if (!rSheet || isReservedTab_(rTab)) {
        return jsonResponse_({ ok: false, error: 'Invalid list tab: ' + rTab });
      }
      var rLastRow = rSheet.getLastRow();
      if (!fromR || fromR < DATA_START_ROW || fromR > rLastRow) {
        return jsonResponse_({ ok: false, error: 'Invalid sheetRow.' });
      }
      var maxPos = rLastRow - DATA_START_ROW + 1;
      var clampedPos = Math.max(1, Math.min(maxPos, targetPos || 1));
      var targetR = DATA_START_ROW + clampedPos - 1;

      if (targetR !== fromR) {
        var destIdx = targetR < fromR ? targetR : targetR + 1;
        rSheet.moveRows(rSheet.getRange(fromR, 1), destIdx);
        renumberSlNo_(rSheet);
      }

      return jsonResponse_({ ok: true, action: action, tab: rTab, targetPosition: clampedPos });
    }

    if (action === 'addToWishlist') {
      var wItem = body.item || {};
      if (!wItem.title || String(wItem.title).trim() === '') {
        return jsonResponse_({ ok: false, error: 'Wishlist title is required.' });
      }
      var wSheet = ss.getSheetByName(WISHLIST_TAB);
      ensureHeaderCol_(wSheet, 'Priority', ['tier', 'wishlist priority']);
      var wNextRow = Math.max(wSheet.getLastRow() + 1, DATA_START_ROW);
      var wLastCol = Math.max(wSheet.getLastColumn(), START_COL);
      var wNumCols = Math.max(wLastCol - START_COL + 1, 1);
      var wHeaders = wSheet.getRange(HEADER_ROW, START_COL, 1, wNumCols).getValues()[0];

      var rowVals = wHeaders.map(function (h) {
        var key = normalizeHeader_(h);
        if (key === 'title' || key === 'name') return String(wItem.title || '').trim();
        if (key === 'media type' || key === 'type' || key === 'format') return String(wItem.mediaType || 'movie').trim();
        if (key === 'year' || key === 'release date') return String(wItem.year || '').trim();
        if (key === 'tmdb id') return wItem.tmdbId ? Number(wItem.tmdbId) : '';
        if (key === 'poster path') return String(wItem.posterPath || '').trim();
        if (key === 'backdrop path') return String(wItem.backdropPath || '').trim();
        if (key === 'overview') return String(wItem.overview || '').trim();
        if (key === 'where to watch' || key === 'platform') return String(wItem.whereToWatch || '').trim();
        if (key === 'notes') return String(wItem.notes || '').trim();
        if (key === 'added at') return String(wItem.addedAt || new Date().toISOString().slice(0, 10));
        if (key === 'priority' || key === 'tier' || key === 'wishlist priority') return String(wItem.priority || 'normal').trim();
        return '';
      });

      wSheet.getRange(wNextRow, START_COL, 1, wNumCols).setValues([rowVals]);
      return jsonResponse_({ ok: true, action: action, sheetRow: wNextRow });
    }

    if (action === 'updateWishlistPriority') {
      var wpRow = Number(body.sheetRow);
      var wpVal = String(body.priority || 'normal').trim();
      var wpSheet = ss.getSheetByName(WISHLIST_TAB);
      if (!wpRow || wpRow < DATA_START_ROW || wpRow > wpSheet.getLastRow()) {
        return jsonResponse_({ ok: false, error: 'Invalid wishlist sheetRow.' });
      }
      var wpCol = ensureHeaderCol_(wpSheet, 'Priority', ['tier', 'wishlist priority']);
      wpSheet.getRange(wpRow, wpCol).setValue(wpVal);
      return jsonResponse_({ ok: true, action: action, sheetRow: wpRow, priority: wpVal });
    }

    if (action === 'removeFromWishlist') {
      var delRow = Number(body.sheetRow);
      if (!delRow || delRow < DATA_START_ROW) {
        return jsonResponse_({ ok: false, error: 'Invalid wishlist sheetRow.' });
      }
      var delSheet = ss.getSheetByName(WISHLIST_TAB);
      if (delRow <= delSheet.getLastRow()) {
        delSheet.deleteRow(delRow);
      }
      return jsonResponse_({ ok: true, action: action, sheetRow: delRow });
    }

    return jsonResponse_({ ok: false, error: 'Unknown action: ' + action });
  } catch (err) {
    return jsonResponse_({
      ok: false,
      error: err && err.message ? err.message : String(err),
    });
  } finally {
    lock.releaseLock();
  }
}
