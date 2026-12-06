
/**
 * RoboBOM — Google Sheets + Google Drive Backend
 *
 * Database: Google Sheets
 * Image Storage: Google Drive
 *
 * Sheets:
 *   1. Projects
 *   2. Components
 *
 * Drive folder:
 *   RoboBOM_Photos
 */

// ==========================================
// CONFIGURATION
// ==========================================

const COMP_SHEET_NAME = "Components";
const PROJ_SHEET_NAME = "Projects";
const FOLDER_NAME = "RoboBOM_Photos";

// Legacy demo records to remove.
// Only records with these exact IDs are deleted.
const LEGACY_DEMO_PROJECT_IDS = [
  "proj-rover",
  "proj-drone"
];

const LEGACY_DEMO_COMPONENT_IDS = [
  "comp-bts7960",
  "comp-esp32s3",
  "comp-speedybee"
];

// Google Sheets column headers
const COMP_HEADERS = [
  "id",
  "name",
  "qty",
  "project",
  "notes",
  "storesJson",
  "photosJson",
  "updatedAt"
];

const PROJ_HEADERS = [
  "id",
  "name",
  "notes",
  "color",
  "createdAt"
];


// ==========================================
// SPREADSHEET HELPERS
// ==========================================

function getSpreadsheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  if (!ss) {
    throw new Error(
      "Spreadsheet not found. Open Apps Script from your Google Sheet using Extensions > Apps Script."
    );
  }

  return ss;
}


function getOrCreateSheet_(name, headers) {
  const ss = getSpreadsheet_();

  let sheet = ss.getSheetByName(name);

  if (!sheet) {
    sheet = ss.insertSheet(name);
  }

  if (sheet.getLastRow() === 0) {
    sheet.appendRow(headers);
    sheet.getRange(1, 1, 1, headers.length)
      .setFontWeight("bold");

    sheet.setFrozenRows(1);
  }

  return sheet;
}


// ==========================================
// REMOVE OLD DEMO RECORDS
// ==========================================

function removeLegacyDemoRows_() {
  const ss = getSpreadsheet_();

  const sheetConfigs = [
    [PROJ_SHEET_NAME, LEGACY_DEMO_PROJECT_IDS],
    [COMP_SHEET_NAME, LEGACY_DEMO_COMPONENT_IDS]
  ];

  sheetConfigs.forEach(function(spec) {
    const sheet = ss.getSheetByName(spec[0]);

    if (!sheet || sheet.getLastRow() < 2) {
      return;
    }

    const ids = sheet
      .getRange(2, 1, sheet.getLastRow() - 1, 1)
      .getValues();

    // Delete from bottom to top so row indexes remain valid.
    for (let i = ids.length - 1; i >= 0; i--) {
      const currentId = String(ids[i][0]);

      if (spec[1].indexOf(currentId) !== -1) {
        sheet.deleteRow(i + 2);
      }
    }
  });
}


// ==========================================
// GOOGLE DRIVE HELPERS
// ==========================================

function getOrCreateFolder_() {
  const folders = DriveApp.getFoldersByName(FOLDER_NAME);

  if (folders.hasNext()) {
    return folders.next();
  }

  return DriveApp.createFolder(FOLDER_NAME);
}


function uploadPhotosToDrive_(photos, compId) {
  if (!Array.isArray(photos) || photos.length === 0) {
    return [];
  }

  let folder = null;

  return photos.map(function(photo, index) {

    // Upload only Base64 image data.
    if (
      typeof photo === "string" &&
      photo.indexOf("data:image/") === 0 &&
      photo.indexOf("base64,") !== -1
    ) {

      if (!folder) {
        folder = getOrCreateFolder_();
      }

      const parts = photo.split("base64,");

      const mimeType = parts[0]
        .replace("data:", "")
        .replace(";", "") || "image/jpeg";

      const ext = mimeType.split("/")[1] || "jpg";

      const bytes = Utilities.base64Decode(parts[1]);

      const fileName =
        "robobom_" +
        compId +
        "_" +
        Date.now() +
        "_" +
        index +
        "." +
        ext;

      const blob = Utilities.newBlob(
        bytes,
        mimeType,
        fileName
      );

      const file = folder.createFile(blob);

      // Enable anyone-with-link viewing.
      // Your Google Workspace administrator may restrict this.
      try {
        file.setSharing(
          DriveApp.Access.ANYONE_WITH_LINK,
          DriveApp.Permission.VIEW
        );
      } catch (sharingError) {
        throw new Error(
          "Image uploaded, but public link sharing was blocked by Google Drive settings: " +
          sharingError.message
        );
      }

      return (
        "https://drive.google.com/thumbnail?id=" +
        file.getId() +
        "&sz=w1200"
      );
    }

    // Preserve existing image URLs.
    return photo;
  });
}


// ==========================================
// JSON RESPONSE
// ==========================================

function jsonOutput_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}


// ==========================================
// GET: READ DATA FROM GOOGLE SHEETS
// ==========================================

function doGet(e) {
  try {

    const compSheet = getOrCreateSheet_(
      COMP_SHEET_NAME,
      COMP_HEADERS
    );

    const projSheet = getOrCreateSheet_(
      PROJ_SHEET_NAME,
      PROJ_HEADERS
    );

    removeLegacyDemoRows_();

    // --------------------------------------
    // Read Projects
    // --------------------------------------

    const projLastRow = projSheet.getLastRow();

    const projects = projLastRow > 1
      ? projSheet
          .getRange(
            2,
            1,
            projLastRow - 1,
            PROJ_HEADERS.length
          )
          .getValues()
          .filter(function(r) {
            return String(r[0] || "").trim() !== "";
          })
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

    // --------------------------------------
    // Read Components
    // --------------------------------------

    const compLastRow = compSheet.getLastRow();

    const components = compLastRow > 1
      ? compSheet
          .getRange(
            2,
            1,
            compLastRow - 1,
            COMP_HEADERS.length
          )
          .getValues()
          .filter(function(r) {
            return String(r[0] || "").trim() !== "";
          })
          .map(function(r) {

            let stores = [];
            let photos = [];

            try {
              stores = JSON.parse(r[5] || "[]");
            } catch (err) {}

            try {
              photos = JSON.parse(r[6] || "[]");
            } catch (err) {}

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

    return jsonOutput_({
      ok: true,
      projects: projects,
      components: components
    });

  } catch (err) {

    return jsonOutput_({
      ok: false,
      error: err.message
    });

  }
}


// ==========================================
// POST: SAVE / UPDATE / DELETE DATA
// ==========================================

function doPost(e) {

  const lock = LockService.getScriptLock();

  lock.waitLock(20000);

  try {

    const payload = JSON.parse(
      (e && e.postData && e.postData.contents) || "{}"
    );

    const action = payload.action || "upsert_component";

    const compSheet = getOrCreateSheet_(
      COMP_SHEET_NAME,
      COMP_HEADERS
    );

    const projSheet = getOrCreateSheet_(
      PROJ_SHEET_NAME,
      PROJ_HEADERS
    );

    removeLegacyDemoRows_();

    // Read existing IDs.
    const compLastRow = compSheet.getLastRow();

    const compIds = compLastRow > 1
      ? compSheet
          .getRange(2, 1, compLastRow - 1, 1)
          .getValues()
          .map(function(r) {
            return String(r[0]);
          })
      : [];

    const projLastRow = projSheet.getLastRow();

    const projIds = projLastRow > 1
      ? projSheet
          .getRange(2, 1, projLastRow - 1, 1)
          .getValues()
          .map(function(r) {
            return String(r[0]);
          })
      : [];


    // --------------------------------------
    // Delete Component
    // --------------------------------------

    if (
      action === "delete" ||
      action === "delete_component"
    ) {

      const idx = compIds.indexOf(
        String(payload.id || "")
      );

      if (idx !== -1) {
        compSheet.deleteRow(idx + 2);
      }

      return jsonOutput_({ ok: true });
    }


    // --------------------------------------
    // Delete Project
    // --------------------------------------

    if (action === "delete_project") {

      const idx = projIds.indexOf(
        String(payload.id || "")
      );

      if (idx !== -1) {
        projSheet.deleteRow(idx + 2);
      }

      return jsonOutput_({ ok: true });
    }


    // --------------------------------------
    // Insert / Update Project
    // --------------------------------------

    if (
      action === "upsert_project" &&
      payload.project
    ) {

      upsertProjectRow_(
        projSheet,
        projIds,
        payload.project
      );

      return jsonOutput_({
        ok: true,
        project: payload.project
      });
    }


    // --------------------------------------
    // Bulk Sync
    // --------------------------------------

    if (action === "bulk_upsert") {

      if (Array.isArray(payload.projects)) {

        payload.projects.forEach(function(p) {
          upsertProjectRow_(
            projSheet,
            projIds,
            p
          );
        });

      }

      const savedList = Array.isArray(payload.components)
        ? payload.components.map(function(c) {
            return upsertComponentRow_(
              compSheet,
              compIds,
              c
            );
          })
        : [];

      return jsonOutput_({
        ok: true,
        components: savedList
      });
    }


    // --------------------------------------
    // Insert / Update Component
    // --------------------------------------

    if (
      (
        action === "upsert" ||
        action === "upsert_component"
      ) &&
      payload.component
    ) {

      const saved = upsertComponentRow_(
        compSheet,
        compIds,
        payload.component
      );

      return jsonOutput_({
        ok: true,
        component: saved
      });
    }


    return jsonOutput_({
      ok: false,
      error: "Invalid action"
    });

  } catch (err) {

    return jsonOutput_({
      ok: false,
      error: err.message
    });

  } finally {

    lock.releaseLock();

  }
}


// ==========================================
// PROJECT INSERT / UPDATE
// ==========================================

function upsertProjectRow_(sheet, ids, proj) {

  const id = String(
    proj.id || ("proj-" + Date.now())
  );

  const row = [
    id,
    String(proj.name || "Untitled Project"),
    String(proj.notes || ""),
    String(proj.color || "#4f46e5"),
    Number(proj.createdAt) || Date.now()
  ];

  const idx = ids.indexOf(id);

  if (idx !== -1) {

    sheet
      .getRange(
        idx + 2,
        1,
        1,
        PROJ_HEADERS.length
      )
      .setValues([row]);

  } else {

    sheet.appendRow(row);
    ids.push(id);

  }
}


// ==========================================
// COMPONENT INSERT / UPDATE
// ==========================================

function upsertComponentRow_(sheet, ids, comp) {

  const id = String(
    comp.id || ("comp-" + Date.now())
  );

  const driveUrls = uploadPhotosToDrive_(
    comp.photos || [],
    id
  );

  const row = [
    id,
    String(comp.name || ""),
    Math.max(1, Number(comp.qty) || 1),
    String(
      comp.projectName ||
      comp.build ||
      "General Build"
    ),
    String(comp.notes || ""),
    JSON.stringify(comp.stores || []),
    JSON.stringify(driveUrls),
    Number(comp.updatedAt) || Date.now()
  ];

  const idx = ids.indexOf(id);

  if (idx !== -1) {

    sheet
      .getRange(
        idx + 2,
        1,
        1,
        COMP_HEADERS.length
      )
      .setValues([row]);

  } else {

    sheet.appendRow(row);
    ids.push(id);

  }

  return Object.assign({}, comp, {
    id: id,
    photos: driveUrls
  });

}
