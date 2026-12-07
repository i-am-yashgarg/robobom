/**
 * RoboBOM — Google Sheets + Google Drive Backend (Code.gs)
 * Syncs "Projects" tab, "Components" tab & "RoboBOM_Photos" Drive folder.
 */
const COMP_SHEET_NAME = "Components";
const PROJ_SHEET_NAME = "Projects";
const FOLDER_NAME = "RoboBOM_Photos";
const TRASH_SHEET_NAME = "Trash";
const TRASH_HEADERS = ["id", "type", "recordJson", "deletedAt"];
const COMP_HEADERS = ["id", "name", "qty", "project", "notes", "storesJson", "photosJson", "updatedAt"];
const PROJ_HEADERS = ["id", "name", "notes", "color", "createdAt"];
// Exact legacy demo IDs only; unrelated user records are preserved.
const LEGACY_DEMO_PROJECT_IDS = ["proj-rover", "proj-drone"];
const LEGACY_DEMO_COMPONENT_IDS = ["comp-bts7960", "comp-esp32s3", "comp-speedybee"];

function getOrCreateSheet_(name, headers) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(headers);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight("bold");
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function removeLegacyDemoRows_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  [[PROJ_SHEET_NAME, LEGACY_DEMO_PROJECT_IDS], [COMP_SHEET_NAME, LEGACY_DEMO_COMPONENT_IDS]].forEach(function(spec) {
    const sheet = ss.getSheetByName(spec[0]);
    if (!sheet || sheet.getLastRow() < 2) return;
    const ids = sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getValues();
    for (let i = ids.length - 1; i >= 0; i--) {
      if (spec[1].indexOf(String(ids[i][0])) !== -1) sheet.deleteRow(i + 2);
    }
  });
}

function getOrCreateFolder_() {
  const folders = DriveApp.getFoldersByName(FOLDER_NAME);
  if (folders.hasNext()) return folders.next();
  const folder = DriveApp.createFolder(FOLDER_NAME);
  return folder;
}

function uploadPhotosToDrive_(photos, compId) {
  if (!Array.isArray(photos) || photos.length === 0) return [];
  let folder = null;
  return photos.map(function(photo, index) {
    if (typeof photo === "string" && photo.indexOf("data:image/") === 0 && photo.indexOf("base64,") !== -1) {
      if (!folder) folder = getOrCreateFolder_();
      const parts = photo.split("base64,");
      const mimeType = parts[0].replace("data:", "").replace(";", "") || "image/jpeg";
      const ext = mimeType.split("/")[1] || "jpg";
      const bytes = Utilities.base64Decode(parts[1]);
      const fileName = "robobom_" + compId + "_" + Date.now() + "_" + index + "." + ext;
      const file = folder.createFile(Utilities.newBlob(bytes, mimeType, fileName));
      // Public image setting selected for this deployment: anyone with the link can view.
      // This does NOT make the spreadsheet itself public.
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      return "https://drive.google.com/thumbnail?id=" + file.getId() + "&sz=w1200";
    }
    return photo;
  });
}

function trashDrivePhotos_(photos) {
  if (!Array.isArray(photos)) return 0;
  let trashedCount = 0;
  const seen = {};
  photos.forEach(function(photoUrl) {
    if (typeof photoUrl !== "string") return;
    // Only delete files hosted on Google Drive; leave pasted external URLs alone.
    let fileId = "";
    const queryMatch = photoUrl.match(/[?&]id=([a-zA-Z0-9_-]+)/);
    const pathMatch = photoUrl.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (queryMatch) fileId = queryMatch[1];
    else if (pathMatch) fileId = pathMatch[1];
    if (!fileId || seen[fileId]) return;
    seen[fileId] = true;
    // If Drive refuses access, throw so the component row remains and deletion can be retried.
    const file = DriveApp.getFileById(fileId);
    if (!file.isTrashed()) {
      file.setTrashed(true);
      trashedCount++;
    }
  });
  return trashedCount;
}

function jsonOutput_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  try {
    const compSheet = getOrCreateSheet_(COMP_SHEET_NAME, COMP_HEADERS);
    const projSheet = getOrCreateSheet_(PROJ_SHEET_NAME, PROJ_HEADERS);
    const trashSheet = getOrCreateSheet_(TRASH_SHEET_NAME, TRASH_HEADERS);
    removeLegacyDemoRows_();

    const projLastRow = projSheet.getLastRow();
    const projects = projLastRow > 1
      ? projSheet.getRange(2, 1, projLastRow - 1, PROJ_HEADERS.length).getValues()
          .filter(function(r) { return String(r[0] || "").trim() !== ""; })
          .map(function(r) {
            return {
              id: String(r[0]),
              name: String(r[1] || "Untitled Project"),
              notes: String(r[2] || ""),
              color: String(r[3] || "#4f46e5"),
              createdAt: Number(r[4]) || Date.now()
            };
          })
      : [];

    const compLastRow = compSheet.getLastRow();
    const components = compLastRow > 1
      ? compSheet.getRange(2, 1, compLastRow - 1, COMP_HEADERS.length).getValues()
          .filter(function(r) { return String(r[0] || "").trim() !== ""; })
          .map(function(r) {
            let stores = [];
            let photos = [];
            try { stores = JSON.parse(r[5] || "[]"); } catch (err) {}
            try { photos = JSON.parse(r[6] || "[]"); } catch (err) {}
            return {
              id: String(r[0]),
              name: String(r[1] || ""),
              qty: Math.max(1, Number(r[2]) || 1),
              projectName: String(r[3] || "General Build"),
              notes: String(r[4] || ""),
              stores: Array.isArray(stores) ? stores : [],
              photos: Array.isArray(photos) ? photos : [],
              updatedAt: Number(r[7]) || Date.now()
            };
          })
      : [];

    const trashLastRow = trashSheet.getLastRow();
    const trash = trashLastRow > 1
      ? trashSheet.getRange(2, 1, trashLastRow - 1, TRASH_HEADERS.length).getValues()
          .filter(function(r) { return String(r[0] || "").trim() !== ""; })
          .map(function(r) {
            let record = {};
            try { record = JSON.parse(r[2] || "{}"); } catch (err) {}
            return { id: String(r[0]), type: String(r[1]), record: record, deletedAt: Number(r[3]) || Date.now() };
          })
      : [];
    return jsonOutput_({ ok: true, projects: projects, components: components, trash: trash });
  } catch (err) {
    return jsonOutput_({ ok: false, error: err.message });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const payload = JSON.parse(e.postData.contents || "{}");
    const action = payload.action || "upsert_component";
    const compSheet = getOrCreateSheet_(COMP_SHEET_NAME, COMP_HEADERS);
    const projSheet = getOrCreateSheet_(PROJ_SHEET_NAME, PROJ_HEADERS);
    const trashSheet = getOrCreateSheet_(TRASH_SHEET_NAME, TRASH_HEADERS);
    removeLegacyDemoRows_();

    const compLastRow = compSheet.getLastRow();
    const compIds = compLastRow > 1 ? compSheet.getRange(2, 1, compLastRow - 1, 1).getValues().map(function(r) { return String(r[0]); }) : [];
    const projLastRow = projSheet.getLastRow();
    const projIds = projLastRow > 1 ? projSheet.getRange(2, 1, projLastRow - 1, 1).getValues().map(function(r) { return String(r[0]); }) : [];

    if (action === "soft_delete_component" || action === "soft_delete_project") {
      const isProject = action === "soft_delete_project";
      const sheet = isProject ? projSheet : compSheet;
      const ids = isProject ? projIds : compIds;
      const id = String(payload.id || "");
      const idx = ids.indexOf(id);
      if (idx !== -1) {
        const rowNumber = idx + 2;
        const values = sheet.getRange(rowNumber, 1, 1, isProject ? PROJ_HEADERS.length : COMP_HEADERS.length).getValues()[0];
        let record;
        if (isProject) {
          record = { id: String(values[0]), name: String(values[1] || "Untitled Project"), notes: String(values[2] || ""), color: String(values[3] || "#4f46e5"), createdAt: Number(values[4]) || Date.now() };
        } else {
          let stores = [], photos = [];
          try { stores = JSON.parse(values[5] || "[]"); } catch (err) {}
          try { photos = JSON.parse(values[6] || "[]"); } catch (err) {}
          record = { id: String(values[0]), name: String(values[1] || ""), qty: Math.max(1, Number(values[2]) || 1), projectName: String(values[3] || "General Build"), notes: String(values[4] || ""), stores: stores, photos: photos, updatedAt: Number(values[7]) || Date.now() };
        }
        trashSheet.appendRow([id, isProject ? "project" : "component", JSON.stringify(record), Date.now()]);
        sheet.deleteRow(rowNumber);
      }
      return jsonOutput_({ ok: true });
    }

    if (action === "restore_trash") {
      const trashLast = trashSheet.getLastRow();
      const trashRows = trashLast > 1 ? trashSheet.getRange(2, 1, trashLast - 1, TRASH_HEADERS.length).getValues() : [];
      const tIdx = trashRows.findIndex(function(r) { return String(r[0]) === String(payload.id || ""); });
      if (tIdx !== -1) {
        const row = trashRows[tIdx];
        const record = JSON.parse(row[2] || "{}");
        if (String(row[1]) === "project") upsertProjectRow_(projSheet, projIds, record);
        else upsertComponentRow_(compSheet, compIds, record);
        trashSheet.deleteRow(tIdx + 2);
      }
      return jsonOutput_({ ok: true });
    }

    if (action === "permanent_delete_trash") {
      const trashLast = trashSheet.getLastRow();
      const trashRows = trashLast > 1 ? trashSheet.getRange(2, 1, trashLast - 1, TRASH_HEADERS.length).getValues() : [];
      const tIdx = trashRows.findIndex(function(r) { return String(r[0]) === String(payload.id || ""); });
      let deletedPhotos = 0;
      if (tIdx !== -1) {
        const row = trashRows[tIdx];
        const record = JSON.parse(row[2] || "{}");
        if (String(row[1]) === "component") deletedPhotos = trashDrivePhotos_(record.photos || []);
        trashSheet.deleteRow(tIdx + 2);
      }
      return jsonOutput_({ ok: true, deletedPhotos: deletedPhotos });
    }

    // Backward compatibility for older clients still sending hard-delete actions.
    if (action === "delete" || action === "delete_component") {
      const idx = compIds.indexOf(String(payload.id || ""));
      if (idx !== -1) {
        const rowNumber = idx + 2;
        let photos = [];
        try { photos = JSON.parse(compSheet.getRange(rowNumber, 7).getValue() || "[]"); } catch (err) {}
        const deletedPhotos = trashDrivePhotos_(photos);
        compSheet.deleteRow(rowNumber);
        return jsonOutput_({ ok: true, deletedPhotos: deletedPhotos });
      }
      return jsonOutput_({ ok: true, deletedPhotos: 0 });
    }

    if (action === "delete_project") {
      const idx = projIds.indexOf(String(payload.id || ""));
      if (idx !== -1) projSheet.deleteRow(idx + 2);
      return jsonOutput_({ ok: true });
    }

    if (action === "upsert_project" && payload.project) {
      upsertProjectRow_(projSheet, projIds, payload.project);
      return jsonOutput_({ ok: true, project: payload.project });
    }

    if (action === "bulk_upsert") {
      if (Array.isArray(payload.projects)) {
        payload.projects.forEach(function(p) { upsertProjectRow_(projSheet, projIds, p); });
      }
      const savedList = Array.isArray(payload.components)
        ? payload.components.map(function(c) { return upsertComponentRow_(compSheet, compIds, c); })
        : [];
      return jsonOutput_({ ok: true, components: savedList });
    }

    if ((action === "upsert" || action === "upsert_component") && payload.component) {
      const saved = upsertComponentRow_(compSheet, compIds, payload.component);
      return jsonOutput_({ ok: true, component: saved });
    }

    return jsonOutput_({ ok: false, error: "Invalid action" });
  } catch (err) {
    return jsonOutput_({ ok: false, error: err.message });
  } finally {
    lock.releaseLock();
  }
}

function upsertProjectRow_(sheet, ids, proj) {
  const id = String(proj.id || ("proj-" + Date.now()));
  const row = [
    id,
    String(proj.name || "Untitled Project"),
    String(proj.notes || ""),
    String(proj.color || "#4f46e5"),
    Number(proj.createdAt) || Date.now()
  ];
  const idx = ids.indexOf(id);
  if (idx !== -1) {
    sheet.getRange(idx + 2, 1, 1, PROJ_HEADERS.length).setValues([row]);
  } else {
    sheet.appendRow(row);
    ids.push(id);
  }
}

function upsertComponentRow_(sheet, ids, comp) {
  const id = String(comp.id || ("comp-" + Date.now()));
  const driveUrls = uploadPhotosToDrive_(comp.photos || [], id);
  const row = [
    id,
    String(comp.name || ""),
    Math.max(1, Number(comp.qty) || 1),
    String(comp.projectName || comp.build || "General Build"),
    String(comp.notes || ""),
    JSON.stringify(comp.stores || []),
    JSON.stringify(driveUrls),
    Number(comp.updatedAt) || Date.now()
  ];
  const idx = ids.indexOf(id);
  if (idx !== -1) {
    sheet.getRange(idx + 2, 1, 1, COMP_HEADERS.length).setValues([row]);
  } else {
    sheet.appendRow(row);
    ids.push(id);
  }
  return Object.assign({}, comp, { id: id, photos: driveUrls });
}
