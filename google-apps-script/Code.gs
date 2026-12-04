/**
 * BenbyBooth → Google Drive uploader.
 *
 * Saves every finished BenbyBooth photo into one Google Drive folder.
 * Setup (about 5 minutes) is in the README under "Event album (Google Drive)".
 *
 * 1. FOLDER_ID: open the Drive folder; it's the part of the address after /folders/
 * 2. SECRET: any long random text. Put the same text in DRIVE_UPLOAD_SECRET on Vercel.
 */
const FOLDER_ID = "PASTE_THE_DRIVE_FOLDER_ID_HERE";
const SECRET = "PASTE_A_LONG_RANDOM_SECRET_HERE";

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents);
    if (body.secret !== SECRET) return reply({ ok: false, error: "wrong secret" });
    if (!body.data) return reply({ ok: false, error: "no photo" });

    const name = String(body.filename || "BenbyBooth_" + Date.now() + ".jpg").replace(/[^\w.-]+/g, "_");
    const bytes = Utilities.base64Decode(body.data);
    const blob = Utilities.newBlob(bytes, body.mimeType || "image/jpeg", name);
    const file = DriveApp.getFolderById(FOLDER_ID).createFile(blob);
    return reply({ ok: true, id: file.getId() });
  } catch (err) {
    return reply({ ok: false, error: String(err) });
  }
}

/** Open the web app URL in a browser to check it's deployed: it should say ok. */
function doGet() {
  return reply({ ok: true, service: "BenbyBooth uploader" });
}

/** Run this once from the editor to grant Drive access and test the folder. */
function testSetup() {
  const folder = DriveApp.getFolderById(FOLDER_ID);
  Logger.log("Photos will be saved to: " + folder.getName());
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
