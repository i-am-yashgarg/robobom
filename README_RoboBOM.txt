# RoboBOM deployment package

## Files
- `robobom_deployment_ready.html` — static front-end. It starts with an empty workspace and stores data in this browser using IndexedDB.
- `Code.gs` — Google Apps Script backend for the `Projects` and `Components` tabs and optional photo uploads to Drive.

## Connect Google Sheets
1. Create a new Google Sheet in the Google account that will own the data.
2. In that Sheet, open **Extensions → Apps Script**.
3. Replace the editor contents with all of `Code.gs` from this package and save.
4. In Apps Script, choose **Deploy → New deployment**.
5. Select **Web app**. Set **Execute as: Me**. For the simple browser-to-script integration, set **Who has access: Anyone** if that option is available in your account. This exposes the endpoint to anyone who gets its URL; do not use this basic setup for confidential data.
6. Click **Deploy**, complete Google's authorization prompts for Sheets and Drive, and copy the Web app URL ending in `/exec`.
7. Open `robobom_deployment_ready.html`, click **Google Sheets Sync**, paste the `/exec` URL, then click **Save & Sync Now**.
8. Use **Push to Sheet** to upload the browser's current projects/components, or **Pull from Sheet** to replace the local browser data with the sheet data.

The script creates `Projects` and `Components` tabs on first use. Uploaded photos are stored in a `RoboBOM_Photos` Drive folder. Files are private by default; anyone who needs to view those photos must have the required Drive permission.

## Deploy the front-end
This is a static HTML application. Upload `robobom_deployment_ready.html` to any static host such as GitHub Pages, Netlify, or Vercel static hosting. No build step is required. Use HTTPS hosting; IndexedDB and browser storage are tied to the browser and site origin.

## Important limitations
- Local IndexedDB data is per browser/device. Google Sheets is the shared data store when connected.
- The app removes the exact old built-in demo record IDs from this browser and from the connected Sheet during sync. Other records are preserved.\n- The simple Apps Script endpoint has no user authentication or per-user authorization. Anyone who obtains the endpoint URL may be able to read or modify the connected sheet. A public website plus this endpoint is not a secure multi-user architecture.
- For private or multi-user production use, put an authenticated backend (for example, a server-side service with Google OAuth) between the front-end and Google Sheets.
- Drive photos are private by default. The app can store their Drive thumbnail URLs, but users need permission to view them.
- Currency conversion rates are fixed estimates in the front-end, not live exchange rates.

## Validation performed
- HTML parser accepted the document structure.
- Node.js syntax check passed for the application JavaScript.
- Node.js syntax check passed for the embedded Google Apps Script source.
- Inline UI handler names were checked against declared functions.
- A real browser interaction test could not be completed in this environment because browser navigation was blocked by the runtime policy. Google account authorization and live Sheets/Drive synchronization still need to be tested after you deploy your own Apps Script.


TEAM / IMAGE ACCESS NOTE
This configuration is intended for a small team using a shared Apps Script web app. The Apps Script endpoint is not protected by per-user authentication: anyone who obtains the Web App URL may be able to read or modify the connected spreadsheet through the app API. Do not store confidential or personal data. Uploaded images are public to anyone with their direct link. If your Google Workspace administrator blocks public Drive sharing, image uploads may fail.


FIX FOR FIRST SYNC ERROR
The backend now defines the legacy demo ID lists used by cleanup. If you already deployed an earlier Code.gs version, paste this corrected Code.gs into Apps Script, save, then Deploy > Manage deployments > Edit (pencil) > Version: New version > Deploy. Continue using the same /exec URL unless Google gives you a new deployment URL.
