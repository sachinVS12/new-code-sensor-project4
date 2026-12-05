# LoRaWAN Sensor Dashboard

Two separate apps in one repo:

```
sensors/
├── backend/                 Node.js API + MQTT + WebSocket + MongoDB
│   ├── src/
│   │   ├── server.js        entry point (start-up, shutdown)
│   │   ├── app.js           Express app (API routes, serves frontend/dist in production)
│   │   ├── config/          env.js (.env loading/validation), db.js (MongoDB)
│   │   ├── routes/          URL -> controller mapping (/api/...)
│   │   ├── controllers/     request handlers (nodes, gateways, downlinks, feed-data, dashboard, latest)
│   │   ├── services/        mqtt, websocket, uplink message handling, downlink status, device registry
│   │   ├── decoders/        payload decoders (chunked dataset, RAK5146)
│   │   ├── models/          Mongoose models
│   │   └── utils/           small helpers (EUI)
│   ├── scripts/sender.js    test publisher (npm run sender -- chunk | batch | packed | probe | rak)
│   ├── certs/               MQTT CA certificate (ca.pem), not committed
│   └── .env.example
└── frontend/                React 19 + Vite 6 UI
    ├── index.html           entry page (loads src/main.jsx)
    ├── public/              static files copied as they are (e.g. a login photo)
    ├── vite.config.js       build + dev proxy: /api and /socket -> backend
    └── src/
        ├── main.jsx         entry
        ├── App.jsx          page switching + live WebSocket data
        ├── pages/           Dashboard, Gateway, Device Creation, Tabular, Graph, Payload view, Downlink, Task
        ├── components/
        │   ├── layout/      Sidebar, Navbar
        │   └── charts/      SimpleLineChart, PayloadSamples charts
        ├── utils/           payload.js
        └── styles/          tailwind.css (the only stylesheet: Tailwind + reset + animations)
```

## Setup

Needs **Node.js 18, 20 or 22+** (a Vite 6 requirement; check with `node --version`).

```bash
npm install                         # installs backend + frontend dependencies (Vite 6 and the React plugin are in package.json)
cp backend/.env.example backend/.env   # then fill in MQTT / MongoDB values
```

## Development (two terminals)

```bash
npm run dev:backend      # http://localhost:3000  (API + WebSocket at /socket)
npm run dev:frontend     # http://localhost:5173  (open this one; Vite dev server with hot reload)
```

The dev server sends `/api` and `/socket` to the backend on `http://localhost:3000`; if the backend runs elsewhere, start the frontend with `BACKEND_URL=http://host:port npm run dev:frontend`.

## Web addresses (URLs)

Every screen has its own address, so a reload, a bookmark or a link opens the same screen. In development they start with `http://localhost:5173`, in production with the address of the server (`APP_URL`).

| Address | Screen |
|---|---|
| `/` , `/admin` | opens the dashboard (or the login page when signed out) |
| `/login`, `/forgot-password`, `/reset-password` | sign in, Forgot password, new password (from the e-mailed link) |
| `/admin/dashboard` | Dashboard |
| `/admin/gateway` | Gateway |
| `/admin/device-creation` | Device Creation |
| `/admin/device-profile` | Device Profile |
| `/admin/application` | Application |
| `/admin/tabular-view` | Tabular View |
| `/admin/tabular-view/<devEui>/history` , `.../latest` | Payload History / Payload Latest of one device (by DevEUI) |
| `/admin/graph-view` | Graph View |
| `/admin/downlink` | Downlink |
| `/admin/task` | Task |
| `/admin/analysis` | Analysis |

* Signed out on an `/admin/...` address: the login page is shown there and, after signing in, the same screen opens.
* Any other address (for example `/admin/dashbord`) is a real `404` with a "Page not found" screen.
* The addresses are defined once in `frontend/src/utils/routes.js`; the server keeps the same list in `backend/src/config/routes.js` and `npm test` fails if the two differ. To add a screen, add it to both.
* The development server runs on port **5173** only (`strictPort`): if that port is busy it stops instead of moving to 5174, because the reset link (`APP_URL`) and bookmarks point to 5173.

## Production (one server)

```bash
npm run build            # Vite builds frontend/dist
npm start                # backend serves the API and the built UI on http://localhost:3000
```

To look at the production build on its own first: `npm --prefix frontend run preview` (http://localhost:4173, also proxies `/api` and `/socket` to the backend).

## ChirpStack sync (optional)

When a gateway or device is created in the dashboard it can be created in ChirpStack at the same time.
Add these to `backend/.env`:

```
CHIRPSTACK_API_URL=http://YOUR_CHIRPSTACK_IP:8090   # the chirpstack-rest-api proxy, not the web UI port 8080
CHIRPSTACK_API_TOKEN=...                            # API key from the ChirpStack web UI
CHIRPSTACK_TENANT_ID=                               # optional, first tenant is used if empty
CHIRPSTACK_DEVICE_PROFILE_ID=                       # optional default device profile
```

- Devices: the Application must already exist in ChirpStack (its ID is the "Application ID" in the form).
  Pick a Device Profile and enter the AppKey (OTAA) in the form.
- Create, edit and delete are all synced. Delete removes it from ChirpStack too (if it is already gone there, that is fine).
- Edit changes the name (and, for devices, the device profile and AppKey if you fill them in). Fields you leave empty stay as they are in ChirpStack.
- ChirpStack cannot change a device's DevEUI or Application, or a gateway's EUI, on an existing entry. If you edit one of those here, the entry is created again in ChirpStack and the old one removed.
- Device Profile page (sidebar, after Device Creation): the *Device Profile List* shows the profiles in ChirpStack. The small **+ Device Profile** button under the table opens a pop-up window to create a profile (name, description, region, MAC version, regional parameters, uplink interval, OTAA / Class-B / Class-C, payload codec); the orange pencil of a row opens the same window with that profile's values and saves the change to ChirpStack (fields the form does not show stay as they are). The red bin asks for confirmation and removes the profile from ChirpStack; ChirpStack refuses if devices still use it. Profiles are stored only in ChirpStack, not in the dashboard database. A new profile also appears in the Device Profile dropdown of Device Creation after the page is reloaded.
- Gateway Region ID: pick one of EU868, EU433, US915, AU915, AS923, IN865, KR920, CN470, RU864. ChirpStack gateways have no region field, so the choice is saved there as the gateway tag `region_id`.
- Leave the variables empty to turn the sync off.

## API

`/api/nodes`, `/api/gateways`, `/api/downlinks`, `/api/feed-data`, `/api/dashboard`, `/api/latest`, `/api/chirpstack/status`, `/api/device-profiles`
(unchanged from before). Live updates: WebSocket at `/socket`.

## Notifications

Success and error messages are shown as toast notifications (top right, closed by themselves after a few seconds or with the x) instead of browser alert boxes. Use `toast.success / error / warning / info` from `frontend/src/utils/toast.js`; `ToastContainer` is mounted once in `App.jsx`. 

## Pop-up windows

Delete confirmations and other pop-ups use styled windows instead of the browser's own boxes: `confirmDialog({ title, message, confirmText })` from `frontend/src/utils/confirm.js` returns a promise (true / false), and `components/common/Modal.jsx` is the general pop-up window (used for the Task page "Downlink data" popup). Esc or a click outside closes them; `ConfirmDialogHost` is mounted once in `App.jsx`.

## Chunked ADC datasets (STM32 node)

**ADC codec format (default, `CHUNK_FORMAT=adc`).** The node's `adc_codec.c` packets are decoded by `backend/src/decoders/adcCodecDecoder.js`. Every packet has a 4-byte header: byte 0 = `is_last` (bit 7), payload mode (bit 6: 0 = DELTA, 1 = RAW12) and `seq_id` (bits 5..0); bytes 1 to 3 = `start_idx` (12 bits) and `S0` (12 bits, the exact first sample). RAW12 packs the samples after S0 two in every 3 bytes (a last single sample takes 2 bytes). DELTA sends one signed byte per sample (value = previous + 2 x byte, clamped to 0..4095); `0x80` is an escape followed by the exact 12-bit value. Because every packet carries its own `start_idx`, packets may arrive in any order or twice. The burst is complete when the `is_last` packet and every sample before it have arrived (4096 samples = 29 RAW12 packets or about 19 DELTA packets). The node does not send the number of packets, so while a burst is arriving `totalChunks` is an estimate (`totalChunksEstimated: true`); once it is complete it is exact. A packet lost on the way leaves a gap: the burst is then saved as a `partial` whose `missingChunks` lists the missing sample ranges (e.g. `725-869`). **DELTA is not exactly lossless:** the node rounds each step to 2 counts, so rebuilt values are within 1 ADC count of the original (the same values the node tracks; the S0 of every packet is exact). The uplink FPort is `CHUNK_FPORT` (default 2); `CHUNK_ADC_SAMPLES` (default 4096) sets the burst size used for the estimate. Set `CHUNK_FORMAT=legacy` for the older format below. Run `node backend/test/adcCodec.test.js` (it contains a port of the firmware encoder) to check the decoder.

**Legacy format (`CHUNK_FORMAT=legacy`).** Uplinks of the chunked-dataset node start with a 3-byte header (type, total chunks, chunk number, 0-based). Types: `00` single and `01` batch (16-bit little-endian samples), `02` probe (DR test), `03` packed 12-bit dataset (two samples in every 3 bytes; 4096 samples per dataset). Chunks may arrive out of order or twice; the dataset completes when every chunk number has arrived. Settings in `backend/.env`: `CHUNK_DEVICE_EUIS` (extra DevEUIs), `CHUNK_FPORT` (default 2) and `CHUNK_PACK12_LAYOUT` (`msb` by default, which is what the node firmware's Pack12 sends; `lsb` is the other bit order). **Incomplete datasets:** if chunks are lost, the dataset never completes. It is then saved as its own row with `decodedPayload.kind = "partial"`, either when a new dataset starts first or when no chunk arrives for `CHUNK_PARTIAL_TIMEOUT_SECONDS` (default 120, `0` = off). A partial lists `receivedChunks`, `totalChunks` and `missingChunks`, and keeps the samples that did arrive in `partialSamples` with `stats` (min/max/avg). It has no `samples` or `avg` field on purpose, so it is never mistaken for a complete dataset, and it is saved but not broadcast to the live dashboard. Run `node backend/test/chunkDecoder.test.js` to check the decoder.

## Phones and small screens

At 768 px wide or less the layout switches to a phone layout (`hooks/useIsMobile.js` + the `max-[768px]:` variants on `<main>` in `frontend/src/App.jsx`): the sidebar becomes a slide-in menu opened with the menu button in the navbar (tap outside it or pick a page to close it), pages use the full width, two-column forms become one column, and wide tables scroll sideways. Pages are mounted inside `<main className="page-area">` in `App.jsx`; the phone rules apply to everything inside it.

## Application page

Sidebar item after Device Profile. The *Application List* shows the applications in ChirpStack with their Application ID and a Copy button; that ID is the "Application ID" to enter in Device Creation. Applications are stored only in ChirpStack. API: `GET` and `POST /api/applications` (needs `CHIRPSTACK_API_URL` and `CHIRPSTACK_API_TOKEN`).

The Application List also has a **Device** column with an **eye** icon (with the number of devices) and a round **+**. The eye opens a pop-up with the device name and Device EUI of every device in that application (each row has an Edit button that opens the device in Device Creation). The **+** opens Device Creation to add a new device with that application already chosen. In Device Creation the **Application ID** is now a dropdown of the ChirpStack applications (a text box when ChirpStack sync is off).

The Application List has an **Actions** column. **Edit** (orange) opens the application in a pop-up window (the name can be changed) and saves the change to ChirpStack. **Delete** (red) asks for confirmation and deletes the application in ChirpStack; ChirpStack deletes all devices of an application together with it, so the devices of that application saved in the dashboard (and their saved feed data) are removed as well. If ChirpStack refuses the delete, nothing is removed in the dashboard. API: `GET`, `PUT` and `DELETE /api/applications/:id`.

**Adding and editing an application:** the table is never edited in place. A small orange-outlined **+ Application** button (160 x 36 px) sits in the centre under the Application List; it turns green when the mouse is over it and opens a pop-up window with the *Name* field (the list has no Description column; an edited application keeps the description it already has in ChirpStack). **Create** adds the application in ChirpStack and the list refreshes. The orange pencil in a row opens the same pop-up window with that application's values (*Edit application*); **Save** writes the change to ChirpStack. **Cancel**, Esc or a click outside closes the window without saving. The list has no scrollbar on normal screens: the columns share the card width and long text wraps (only windows narrower than 900 px scroll sideways).

**Gateway List:** same layout as the Application List. The table is never edited in place and has no scrollbar on normal screens. A small orange-outlined **+ Gateway** button in the centre under the table (green when the mouse is over it) opens a pop-up window with *Gateway Name*, *Gateway EUI*, *Destination IP*, *Port*, *Mode* and *Region ID*; **Create** adds the gateway (and in ChirpStack when the sync is on). The orange pencil of a row opens the same window with the gateway's values (*Edit gateway*), **Save** stores the change, and the red bin deletes after a confirmation. **Cancel**, Esc or a click outside closes the window without saving.

**Device Creation / Device List and Device Profile List:** same layout as the Application List and the Gateway List: no tabs, a table without a scrollbar on normal screens (columns share the card width, long text wraps), a small orange-outlined **+ Device** / **+ Device Profile** button in the centre under the table (green when the mouse is over it), and a pop-up window for adding and editing. In Device List the window holds Device Name, Mode, the *Device identity and keys* box (Device EUI, Join EUI, Application Key and **Generate Key**), Application ID, Gateway and, when the ChirpStack sync is on, the Device Profile. The pencil of a row (and the **Edit** button in the device pop-up of the Application List) opens the same window with the device's values; the **+** of the Application List opens it with that application already chosen. **Cancel**, Esc or a click outside closes the window without saving.

## API design (IDs)

The whole project is ID based: devices point to their application, device profile and gateway by ID, and everything else points to a device by its `devEui`. Names are only for display. The full list of endpoints, the ID formats and the rules (reference checks, clean-up on delete) are in [`docs/API.md`](docs/API.md). Run all backend tests with `npm test` in `backend/`.

## Production checklist

Done in the code (settings in `backend/.env`, see `.env.example`):

* **Security headers** on every reply (nosniff, frame denial, referrer policy, HSTS behind HTTPS) and a **Content-Security-Policy** on the pages (`DISABLE_CSP=true` turns the CSP off if you need that).
* **Rate limit** on `/api`: `RATE_LIMIT_PER_MINUTE` (default 600 per IP, 0 = off). Behind nginx or a load balancer set `TRUST_PROXY=1`, otherwise every visitor looks like the proxy.
* **Errors are JSON** (invalid JSON body 400, too large 413, anything else 500 without a stack trace); the body limit is `JSON_BODY_LIMIT` (default 2mb).
* **WebSocket origin check**: only the site that serves the UI, localhost, and `ALLOWED_ORIGINS` can open the live connection.
* **Server log is no longer sent to the browsers** (it contained device data). Turn it back on only for debugging with `BROWSER_LOG_STREAM=true`. Uplink payloads are no longer written to the log by the broadcaster.
* **Data retention**: `SENSOR_DATA_RETENTION_DAYS` (e.g. 90) makes MongoDB delete older uplinks automatically. The default 0 keeps everything, so set it before going live; the choice is applied at every start.
* **Spreading factor** is only stored for LoRa uplinks (FSK has none).
* **xlsx** now comes from the SheetJS site (0.20.3). The npm copy (0.18.5) has known vulnerabilities (CVE-2023-30533, CVE-2024-22363) and is no longer updated there. For a build that does not depend on that site, download the `.tgz` into a `vendor/` folder and install it with `file:vendor/xlsx-0.20.3.tgz`.

Still to do before going live (the login is described in the next section):

* **HTTPS.** Terminate TLS in front of the app (nginx, Caddy, a load balancer) and use `mqtts://` for the MQTT broker if it is not on a private network.
* **Packed 12-bit samples** (packet type 3): the decoder now matches the node firmware (`msb`). If your `backend/.env` was copied from an older `.env.example` it may still contain `CHUNK_PACK12_LAYOUT=lsb`; change that line to `msb` or delete it. Then run one full dataset and compare a few samples with the node's serial dump.
* A production build and a click-through of every page, with the real database, MQTT broker and ChirpStack.

## Login

The dashboard needs a login (page with the LoRaWAN illustration on the left, the sign-in form on the right; on narrow screens only the form). One user is set in `backend/.env`:

```
ADMIN_USERNAME=admin
ADMIN_PASSWORD_HASH=...      # make it with: cd backend && npm run hash-password
AUTH_SECRET=...              # long random value that signs the login cookie
SESSION_HOURS=12
```

* The password is stored as a scrypt hash. `ADMIN_PASSWORD` (plain text) works for a quick start but the server warns about it. The server **does not start** without a login setup; for development only, `AUTH_DISABLED=true` turns the login off.
* After a correct login the server sets a session cookie (HttpOnly, SameSite=Strict, Secure on HTTPS). Every `/api` route except `/api/auth/*` and the live WebSocket need that cookie; without it the API answers `401 Not logged in` and the app shows the login page again.
* 10 login attempts per 15 minutes per IP (`429` after that). Changing data from another website is refused (Origin check). Set `AUTH_SECRET`, otherwise everyone is logged out whenever the server restarts.
* Behind HTTPS (nginx, Caddy, a load balancer) also set `TRUST_PROXY=1`, so the cookie gets the Secure flag and the rate limit sees the real client IP.
* Logout is at the bottom of the sidebar, under a card with the signed-in user. The sidebar menu scrolls (with a thin scrollbar) when the window is too low for all items. API: `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout` (see `docs/API.md`).
* The illustration is an SVG drawn in `frontend/src/components/auth/SensorsIllustration.jsx` (no image file, works offline). To use a photo instead, put it in `frontend/public/` and use an `<img>` in `LoginPage.jsx`.

### Top bar: where you are

The left of the top bar is a trail instead of a plain title: **Dashboard** on the dashboard, **Dashboard > Gateway**, **Dashboard > Settings** and so on on every other page, and **Dashboard > Tabular View > Payload History** (or **Payload Latest**) on a device's payload. The earlier items are links: click **Dashboard** to go back to the dashboard (ctrl / cmd click opens it in a new tab). On small phones the middle item is hidden so the open page keeps its room. The trail of every page is built by `breadcrumbsFor()` in `frontend/src/utils/routes.js`.

### Theme per user

The theme chosen in **Settings > Theme Customizer** is saved on the server for the signed-in user (MongoDB collection `userpreferences`, one record per username; API `GET` / `PUT /api/preferences`). After logging out and in again, on any browser or device, the user's own theme is applied before the app is shown.

**Settings > Admin Profile** keeps the photo (JPG, PNG or GIF, up to 1 MB), full name, email, address label and full address of the signed-in user in the same record (API `GET` / `PUT /api/profile`). The name and photo are shown in the sidebar and the greeting in the top bar.

**Settings > Database Backup** (the third tab, after Admin Profile and Theme Customizer) shows what is stored: cards with the number of records and the data size of gateways, devices, admin and received data, plus charts (received data per day, data size by item, received data per gateway, received data per device; last 14 days). Tick the items to include, pick the **Download format** (JSON or CSV) and press **Download Backup**. JSON gives one file (`sensors-backup-<date>.json`) with every field. CSV gives one `.csv` file for a single item, or one `.zip` with a `.csv` per item when several are ticked (opens in Excel). The file is streamed, so a big received-data collection works. The login password is never in a backup. API `GET /api/backup/summary` and `GET /api/backup/download?include=gateways,devices,admin,receivedData&format=json|csv` (see `docs/API.md`). There is no restore function yet.

* The browser also keeps a copy (`localStorage`), only so the login pages and the first frame use the last theme of this browser. After sign-in the server's theme always wins.
* A user who has not chosen a theme on the server yet (for example, right after this update) keeps what their browser shows, and it is saved for them at the next login.
* If the server cannot be reached when a theme is chosen, the theme still changes and a warning says it is kept in this browser only.
* No setup is needed: the collection is created on the first choice.

## Forgot password

The login page has a **Forgot password?** link. It changes the password in two steps, both by email:

1. Enter the username or email. A **reset link** is emailed to `ADMIN_EMAIL` (valid `RESET_LINK_MINUTES`, default 15). The page always answers the same ("if that account exists..."), so it does not reveal whether an account exists.
2. Open the link, press **Send verification code**: a **6-digit code** is emailed (valid 10 minutes, 5 tries, 60 seconds between codes, 3 codes per link). Enter the code and the new password (8 to 128 characters).

Set it up in `backend/.env` (then `npm install` in `backend/`, it adds `nodemailer`):

```
ADMIN_EMAIL=you@example.com
APP_URL=https://dashboard.example.com     # public address of the dashboard, used in the link (dev: http://localhost:5173)
SMTP_HOST=smtp.example.com
SMTP_PORT=587                             # 465 = secure connection
SMTP_USER=...
SMTP_PASS=...
SMTP_FROM="LoRaWAN Dashboard <no-reply@example.com>"
```

* Without `ADMIN_EMAIL`, `APP_URL` and `SMTP_HOST` the feature answers `503 ... not set up`; normal login is not affected.
* The new password is saved as a scrypt hash in MongoDB (collection `credentials`) and **replaces** `ADMIN_PASSWORD` / `ADMIN_PASSWORD_HASH` from `.env` (the server cannot rewrite `.env`). Every older login session ends when the password changes, and a "password was changed" email is sent.
* The link and the code are stored as hashes only; a new link cancels the older one; the link opens `APP_URL/reset-password?token=...` (links sent by earlier versions, `/?reset=...`, still work) and the token is removed from the address bar when the page opens. `APP_URL` is used (not the request's Host header) so nobody can send a link that points to another site.
* Limits per IP: 5 link requests, 10 code requests and 10 password changes per 15 minutes.
* If you lose access and email does not work, set a new `ADMIN_PASSWORD_HASH` **and** delete the `credentials` document in MongoDB, otherwise the saved password still wins.
* API: `POST /api/auth/forgot`, `POST /api/auth/reset/code`, `POST /api/auth/reset` (see `docs/API.md`).

## Analysis page

The **Analysis** page (sidebar) has Gateway, Application and Device dropdowns that narrow each other. When an application is chosen, the page lists the **LoRaWAN frames** ChirpStack records for its devices, in the same style as the "LoRaWAN frames" tab of a device in the ChirpStack web UI: time, a pill with the frame type (UnconfirmedDataUp, JoinRequest, ...) and chips such as `DevAddr: 01d17bf2` and `DevEUI: 50c6c10d19c40cce` (plus FCnt, FPort, gateway, RSSI / SNR, frequency / SF when ChirpStack sends them). Click the pill to see the full ChirpStack JSON of the frame. Choose a device to see only its frames. Choosing a gateway shows only the frames that gateway heard or sent. **Pause**, **Clear**, **Download** (JSON) and an uplink / downlink filter are above the list; the newest 500 frames are kept.

* It needs the ChirpStack connection (`CHIRPSTACK_API_URL` and `CHIRPSTACK_API_TOKEN`, see "ChirpStack sync"). The device list comes from the REST API. **The frames cannot come from the REST API** (ChirpStack's REST proxy has no endpoint for them, it answers "Not Found"): the backend reads them from the ChirpStack **server** itself with gRPC-web, `api.DeviceService/StreamFrames`, the same call the web UI makes. That address is `CHIRPSTACK_GRPC_URL` (for example `http://192.168.1.10:8080`); if it is empty, the host of `CHIRPSTACK_API_URL` with port **8080** is used. Set it when ChirpStack is behind a reverse proxy or uses another port.
* The browser asks the backend (`GET /api/analysis/frames`, server-sent events) and the backend keeps one stream open per device. ChirpStack sends its recent frames first and then new ones as they happen; it keeps only a short history per device, so older frames are not available.
* An application with more than 50 devices shows the first 50 (`ANALYSIS_MAX_DEVICES`, up to 200); choose a device to see another one.
* A stream that breaks is opened again after 3 seconds (doubling up to 30 seconds). A refused API key, a wrong `CHIRPSTACK_GRPC_URL` or a device unknown to ChirpStack is shown above the list and not retried.
* If you serve the dashboard behind nginx, turn off response buffering for `/api/analysis/` (the backend already sends `X-Accel-Buffering: no`).
* Code: `backend/src/services/grpcWeb.js` (gRPC-web framing and the protobuf messages, no extra packages), `frames.service.js` (frame rows), `analysis.controller.js`. Test: `node backend/test/frames.test.js` (uses a fake ChirpStack).

## Tailwind CSS

The whole frontend is styled with **Tailwind CSS 4** utility classes (`tailwindcss` + `@tailwindcss/vite`, plugin in `frontend/vite.config.js`). `frontend/src/styles/tailwind.css` is the **only stylesheet**; there is no `tailwind.config.js` (v4 finds the classes in the source by itself). Run `npm install` in `frontend/` once.

* **Write utilities.** `className="flex items-center gap-2.5 rounded-[6px] bg-[#34495e] px-4 py-2 text-white"`. Colours and sizes that are not on Tailwind's scale are arbitrary values (`bg-[#34495e]`, `w-[250px]`, `[transition:left_0.3s_ease]`). States and screens are variants: `hover:bg-[#e8f0fe]`, `focus:`, `disabled:`, `before:`, `max-[768px]:` (phones, the same limit as `hooks/useIsMobile.js`), `motion-reduce:`. Conditional looks are plain JavaScript: `` className={`... ${active ? 'bg-[#3498db] text-white' : 'bg-white'}`} ``. Write every class in full (never `` `bg-${color}` ``): Tailwind finds classes by reading the source text.
* **Shared looks are constants** next to the components that use them: `components/auth/authClasses.js` (login, forgot password, reset password), `components/common/modalClasses.js` (pop-up windows), and the sidebar / toast constants at the top of their files.
* **`style={{}}` is only for values that exist at run time**: a colour that comes from data, a tooltip position, a table column width. `frontend/test/styles.test.js` fails when a file gets more inline styles than listed there, or when a `.css` file other than `tailwind.css` appears.
* **`tailwind.css`** holds only what classes cannot say: the reset (`* { margin: 0; padding: 0; box-sizing: border-box }` in `@layer base`) and the `@keyframes` of the animations, registered in `@theme` as `--animate-*` and used as `animate-toast-in`, `animate-login-spin`, ... To add an animation: add the variable and its `@keyframes` there, then use `animate-<name>`.
* **Page background, font and the login screen's no-scroll rule** are classes on `<html>`, `<body>` and `#root` in `frontend/index.html`.
* **Phone layout of the pages** is a list of arbitrary variants on `<main>` in `App.jsx` (`PAGE_AREA`): pages use the full width, wide tables scroll sideways, rows of buttons wrap, fields stay 16 px so iPhones do not zoom.
* Only Tailwind's theme and utilities are loaded, **not its "preflight" reset**, so every page keeps the look it had. To get the reset too, change `tailwind.css` to a single `@import "tailwindcss";` and check every page afterwards.

## Frontend stack (Vite 6, React 19)

The frontend moved from Webpack 5 + Babel + React 18 to **Vite 6 + React 19** (`@vitejs/plugin-react` 4). What changed: `webpack.config.js` and `public/index.html` are replaced by `vite.config.js` and `index.html` in the frontend root; `__WS_BASE__` (the WebSocket address the code uses) is now set with Vite's `define` (the backend address in development, the page's own host in production); the build output is still `frontend/dist`, so the backend serves it as before. The React code needed no changes: it uses no APIs that React 19 removed. After upgrading, delete the old `frontend/node_modules` and run `npm install` again.

## Sharing the code with the team

* **Do not copy `node_modules`** (zip, USB or chat). Share the project without it, or use git: `.gitignore` already leaves it out. A copied `node_modules` made on another computer or Node version is what causes broken installs.
* After getting the code, run `npm install` once in the project root. It installs the backend and the frontend, including `vite@6` and `@vitejs/plugin-react@4`, so no extra `npm install -D ...` command is needed. Then copy `backend/.env.example` to `backend/.env` and fill it in.
* Commit `frontend/package-lock.json` (and `backend/package-lock.json`) so everyone gets exactly the same versions. If the frontend one does not exist yet, run `npm install` in `frontend/` once and commit the file it creates.
* If a computer still has problems, delete `node_modules` in the root, `backend/` and `frontend/`, then run `npm install` again.

## Payload History: table and Excel export

Tabular View -> the clock icon of a device opens **Payload History**. Use the **Graph | Table** switch at the top:

* **Table** lists every entry of the history (newest first): date and time, Complete or Chunk, chunks received, number of samples, min, max, average and battery. The **eye icon** at the end of each row opens a popup with a preview of that entry: its type, sample count, min, max, average and battery, a small chart of the samples and **all of its values, chunk by chunk**: every chunk is a column (chunk number, arrival time, samples, min, max) with its values listed underneath, so a 29-chunk dataset shows 29 columns and all 4096 values (scroll right and down; the headers and the first column stay in view). The Excel file has the same layout. The popup has a **Download** button that saves that one entry as an Excel file (`payload_history_<device>_entry-<n>_<date-time>.xlsx`) with two sheets (see *Excel files* below for the look):
  * *Chunk values* (first sheet): the entry's details and totals at the top (**Total chunks** and **Total samples** are formulas), then **every chunk as a column** (Chunk # 1, 2, 3 ... with its arrival time, number of samples, min and max) and **all of its values printed underneath** in the order they were received. A complete 29-chunk dataset shows 29 columns and all 4096 values.
  * *Samples*: every value in one list, with the chunk it came from and its sample number. The popup shows a snapshot taken when the icon was clicked, so it does not change while new uplinks arrive.
* **Export to Excel** downloads `payload_history_<device>_<date-time>.xlsx` with four sheets:
  * *Summary*: one row per entry. **Chunks** is a number: for a complete dataset all the chunks it was built from (29 for a 29-chunk dataset), for a chunk that is still arriving 1. **Progress** shows the same as text (`29/29 chunks`, `3/29 chunks`). The last row, **Total**, uses `=SUM(...)` formulas for Chunks and Samples.
  * *Chunks*: one row per chunk of every entry: chunk number (1, 2, 3 ...), its index as the node sent it (0, 1, 2 ...), when it arrived, how many samples it held, min, max, and which sample numbers it covers. Its **Total** row uses `=COUNT(...)` for the number of chunks and `=SUM(...)` for the samples, so you can check that it agrees with the Summary total.
  * *Samples*: one row per sample value with the **chunk it came from**, the sample number inside the entry, and the value.
  * *Info*: device name, DevEUI, number of entries, total chunks, total samples and the export time.
  Dates are real Excel dates and numbers are real numbers, so sorting and charts work.

The history is kept while the dashboard is open and holds the last 100 entries of the device (a complete dataset replaces its chunks). Run `npm test` in the project root to run the backend and frontend tests.

**How chunks are counted:** a chunk is counted once. When the last chunk of a dataset arrives, its separate chunk rows are replaced by one *Complete* row that keeps the list of its chunks, so a 29-chunk dataset is 29 chunks before and after it completes (never 58). The decoder reports that list for every finished dataset (`decodedPayload.chunks` = `[{ index, sampleCount, receivedAt }]` and `chunkCount`); a resent chunk replaces the earlier copy and is not counted twice.

**Excel files:** both downloads are written by the project itself (`frontend/src/utils/xlsxWriter.js`, no extra package), because the Excel library the project already uses (SheetJS community edition) cannot write colours or fonts. The files use one template: dark header row in the same colour as the dashboard tables, a light label column, a green *Complete* / orange *Chunk* badge, highlighted total rows, banded rows, thin borders, Arial 10, no grid lines, frozen header row / label column, a filter on the Samples sheet and a coloured sheet tab. To change the colours or fonts edit the `ST` styles at the top of `frontend/src/utils/exportPayloadHistory.js`.
