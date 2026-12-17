# HRX LMS Admin Portal – Blank Figma Make Preview Diagnostic Report

- **Date / Time:** 2026-12-16 19:55 IST
- **Figma Make URL:** `https://www.figma.com/make/KzObEaiZF1MdAXTmS1R4ur/HRX-LMS-Admin-Portal`
- **File Key:** `KzObEaiZF1MdAXTmS1R4ur`
- **Internal File ID / Git Repo:** `_id: "2433602657454323080"`, `editorType: "figmake"`, `linkAccess: "view"`, git repo `0d6bf2ad-7638-404b-b39e-e6d253ebd764.git` (`main`)
- **Mode:** Strictly Read-Only (zero Figma edits/regeneration/publishing; zero HRX LMS frontend/backend/database/API/route changes)

---

## Executive Root-Cause Summary

1. **Observed Blocker in Automated Browser Inspection (Verified):**
   - A cached preview build record **does exist** on Figma's backend (`latest_cached_preview.id: "2249881d-af17-45ff-bd7d-188cdc4dc799"`, `commit_sha: "c9e3fa985c6313cff554c399b9d7be53726b289b"`).
   - However, when the browser loads `https://www.figma.com/make/KzObEaiZF1MdAXTmS1R4ur/HRX-LMS-Admin-Portal`, the embedded preview subframe document request (`GET https://2249881d-af17-45ff-bd7d-188cdc4dc799-figmacachedpreview.figma.site/`) fails with **HTTP `401`** (and `BROWSER_HOST_FACTS` also lists `https://2249881d-af17-45ff-bd7d-188cdc4dc799-figmacachedpreview.figma.site` in `blocked_origins`).
   - As a result, HTML/JS from the built Make bundle never loads into the iframe, Make displays **`Couldn't load Make. — Try checking your network connection or refreshing the page. (M8)`** and **`Dev server · Webpage unavailable`**, and the Make **Console** drawer remains completely empty.
2. **Classification (Auth / Preview-Origin Restriction vs. Project Build Problem):**
   - **Verified cause of `(M8)` here:** **Figma preview authentication + preview-origin (`*.figma.site`) restriction** (`HTTP 401` on preview document + `blocked_origins` in browser sandbox + `HTTP 401` on Make workspace auth endpoints + login-gated chat/code).
   - **Cannot verify from external/unauthenticated tools:** Whether the compiled bundle itself *also* has a React/Vite runtime error or blank root mount when viewed by a signed-in user (if your own signed-in browser receives `HTTP 200` on `figmacachedpreview.figma.site/` yet renders an empty canvas), and whether `App.tsx` contains completed LMS screens.

---

## Detailed Findings by Investigation Item

### 1. Latest Cached Preview Build & Commit
Inspected via `GET https://www.figma.com/api/make/KzObEaiZF1MdAXTmS1R4ur/0%3A6/generic_cached_preview` (`HTTP 200`) and `OpenEditorFileData` LiveGraph payload:
- **`latest_cached_preview.id`:** `2249881d-af17-45ff-bd7d-188cdc4dc799`
- **`latest_cached_preview.commit_sha`:** `c9e3fa985c6313cff554c399b9d7be53726b289b`
- **`resolved_latest_commit_sha`:** `c9e3fa985c6313cff554c399b9d7be53726b289b`
- **`fallback_cached_preview`:** `null`
- **`latest_cached_preview.url`:** `https://2249881d-af17-45ff-bd7d-188cdc4dc799-figmacachedpreview.figma.site?__figma_cached_preview_token=...` (signed query parameters ending `20261213T120000Z`, `X-Amz-Expires=604800`)
- **`OpenEditorFileData` timestamps:** `createdAt: 2026-12-16T13:58:19.141Z`, `updatedAt: 2026-12-16T14:09:42.463Z`, `linkAccess: "view"`, `hasFileLinkPassword: false`, `hasProtoLinkPassword: false`

### 2. Source Files (`App.tsx` and Project Tree) Accessibility
- **Figma MCP (`yogieswaribongu@gmail.com`):**
  - `create_session` (`6fad9b6d-4d3d-47f7-9d6d-a094b5d22903`) and `get_design_context` (`nodeId: "0:1"`) confirmed file access permission, returning:
    > `"This contains the resource links for all the source files in the Figma Make. Start with App.tsx to understand the code, if it exists."`
  - However, this MCP client does not expose the `resource_link` URIs returned by `get_design_context`, `list_resources` only shows static Figma docs/skills (`file://figma/docs/*`, `skill://figma/*`), and `read_resource` returns `calling "resources/read": Method not found.`
- **Browser UI / DOM / API:**
  - `hasAppTsx: false`, `hasAppTsxInApi: false`. No Code tab or file explorer exists in the public viewer (`consoleText: ""`), and `POST /api/make/context_extraction/status` and `GET /api/plans/.../scm/connections/lookup` both return `HTTP 401`.
- **Verdict:** **`App.tsx` and the rest of the Make source tree cannot be read or inspected** via either path (`Cannot be verified`).

### 3. React, Vite, Dependency, Compilation, or Runtime Errors
- **Make Console Drawer (`final_step_112.png`):** Opened and verified completely empty (`""`).
- **Browser Console (`www.figma.com`):** `0` `console.error` messages and `0` uncaught JS exceptions reported.
- **Limitation:** Because the preview subframe `GET /` returned `HTTP 401` (never delivering HTML/JS to execute React or Vite inside the iframe), **no React/Vite compilation or runtime errors could be observed (`Cannot be verified`)**. *(Note: If the preview is blank in your own signed-in browser even when `GET /` returns `200`, check your own browser DevTools Console for client-side React/Vite runtime errors inside `*.figmacachedpreview.figma.site`.)*

### 4. Browser Console & Network Failures
Observed network calls on `https://www.figma.com/make/KzObEaiZF1MdAXTmS1R4ur/HRX-LMS-Admin-Portal`:
- `GET https://www.figma.com/api/make/KzObEaiZF1MdAXTmS1R4ur/0%3A6/generic_cached_preview?...` -> **HTTP `200`** (populated `latest_cached_preview`)
- `GET https://2249881d-af17-45ff-bd7d-188cdc4dc799-figmacachedpreview.figma.site/__figma__/api/preview_status` -> Initially `status: 0` during load, then **HTTP `200`** (cross-origin body omitted by browser sandbox)
- `GET https://2249881d-af17-45ff-bd7d-188cdc4dc799-figmacachedpreview.figma.site/` (`document`, multiple attempts + Retry) -> **HTTP `401`** (cross-origin headers/body omitted by browser sandbox)
- `GET https://www.figma.com/api/user/plans` -> **HTTP `401`** (`{"error":true,"status":401,"reason":"missing_authentication"}`)
- `POST https://www.figma.com/api/make/context_extraction/status` -> **HTTP `401`** (`missing_authentication`)
- `GET https://www.figma.com/api/plans/ef2d34ec-e926-45bc-a615-8578cc1c7255/scm/connections/lookup?...` -> **HTTP `401`** (`missing_authentication`)

### 5. Why the Preview Iframe Returns HTTP 401
1. **Unauthenticated Session + Auth Token Requirement on Cached Preview Gateway:**
   - The preview subframe serves from a separate host (`2249881d-af17-45ff-bd7d-188cdc4dc799-figmacachedpreview.figma.site`).
   - Although `/__figma__/api/preview_status` responded `200`, the document root `GET /` returned **`HTTP 401`** across every attempt without a logged-in Figma session / third-party preview cookie handshake.
   - Note also an observable detail in the returned signed URL query params: `X-Amz-Date=20261213T120000Z` / `X-Amz-Credential=.../20261213/...` with `X-Amz-Expires=604800` (valid for 7 days from `2026-12-13`, while `createdAt`/`updatedAt` is `2026-12-16` — meaning Figma stamps those weekly cached-preview signing windows internally), while the cross-origin document endpoint rejects unauthenticated/cookie-blocked requests with `401`.
2. **Host Browser Sandbox Origin Restriction:**
   - `BROWSER_HOST_FACTS` explicitly flagged `https://2249881d-af17-45ff-bd7d-188cdc4dc799-figmacachedpreview.figma.site` under `blocked_origins`. Because Figma Make renders its app inside an isolated cross-origin `*.figma.site` iframe, both unauthenticated Figma session cookies and browser origin restrictions prevent the iframe document from rendering.
   - Cross-origin response headers/bodies on `401` are masked by browser security boundaries (`responseHeaders: {}`), so the exact gateway JSON/header error text could not be read.

### 6. Determination: Auth vs. Preview-Origin Restriction vs. Project Build Problem
| Hypothesis | Evidence | Conclusion |
|---|---|---|
| **Figma Auth / Session Gate** | Left pane says `Log in to view this chat`; Make APIs and cached preview document `GET /` return `HTTP 401` without login. | **Confirmed active blocker** in unauthenticated inspection. |
| **Preview-Origin (`*.figma.site`) Restriction** | `BROWSER_HOST_FACTS` reports `blocked_origins: https://2249881d-af17-45ff-bd7d-188cdc4dc799-figmacachedpreview.figma.site`, and cross-origin response bodies are masked. | **Confirmed active blocker** in the sandboxed browser inspector. |
| **Project Build / React-Vite Runtime Problem** | `latest_cached_preview` exists (`c9e3fa98...`), `fallback_cached_preview` is `null`, Make Console is `""`, DevTools Console has `0` errors — **only because JS never executed after `HTTP 401`**. | **Cannot be verified here.** If the page is *also* blank for you while signed in to Figma in your own desktop browser, that points to either third-party cookie blocking for `*.figma.site` or an unlogged client error inside your signed-in DevTools Console. |

### 7. Does the Project Contain Actual LMS UI Screens or Incomplete Generation?
- **Cannot be verified** from read-only unauthenticated browser or MCP inspection:
  - Positive signal: `latest_cached_preview` is **non-null** (`commit_sha: c9e3fa985c6313cff554c399b9d7be53726b289b`), unlike a broken/failed build where `latest_cached_preview` is `null` and Figma shows *"Couldn't solve this one"*.
  - Limiting signal: Because `GET /` on the preview iframe returns `HTTP 401`, chat history requires login (`Log in to view this chat`), and MCP `read_resource` / `resource_link` contents cannot be read here, **it is impossible to verify whether complete LMS UI screens were rendered or if the generated app renders a blank screen internally**.

---

## How to Verify & Unblock in 1 Minute (Signed-In Owner Browser)

1. Open `https://www.figma.com/make/KzObEaiZF1MdAXTmS1R4ur/HRX-LMS-Admin-Portal` in your own **signed-in** Chrome/Edge window.
2. Open DevTools (**F12**) → **Network** & **Console**:
   - If you see `401` or blocked cookies on `*.figmacachedpreview.figma.site`, allow third-party cookies for `figma.com` / `figma.site` or click **Publish** (Publish gives a clean standalone `.figma.site` URL).
   - If `GET /` returns `200` and the canvas is still blank, copy any red error shown in the **Console** tab or **Console drawer** here.
3. Once you see the UI (or even using **Copy design** if enabled in your signed-in Make toolbar), **upload screenshots** here or paste the frames into a standard `https://www.figma.com/design/...` file shared with `yogieswaribongu@gmail.com`.

## Verification Evidence
- Screenshot (`final_step_112.png`): `C:/Users/rohit kumar/.gemini/antigravity/brain/f268a8ee-6dbe-4b24-a19e-18773f9d1f86/browser_evidence/639ebcab-a8f2-4feb-bcb0-3b7c7931304d/final_step_112.png`
