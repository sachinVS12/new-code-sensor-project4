# API reference

Base path `/api`. Every route except `/api/auth/*` needs the login session cookie (`401 Not logged in` without it). All bodies and replies are JSON. Errors are always `{ "error": "message" }` with a matching status
(400 bad input, 404 unknown id, 409 duplicate, 502 ChirpStack not reachable / refused).

## IDs

Everything is referenced by an ID, never by a name. Names are only for display and are looked up from the ID.

| What | ID | Format | Where it comes from |
|---|---|---|---|
| Device (node) | `_id` | 24 hex (MongoDB) | this dashboard |
| Device on the LoRaWAN side | `devEui` | 16 hex, lower case | the device; it is also the ID in ChirpStack |
| Gateway | `_id` | 24 hex (MongoDB) | this dashboard (`gatewayEui` is its ID in ChirpStack) |
| Downlink | `_id` | 24 hex (MongoDB) | this dashboard |
| Application | `id` | UUID | ChirpStack |
| Device profile | `id` | UUID | ChirpStack |

A malformed ID in the URL (`/api/nodes/xyz`) is a `400 Invalid id`, never a server error.

DevEUIs travel in query strings (`?devEui=...`); the UI sends them lower case and URL-encoded, and the server lower-cases them.
The addresses of the web screens (`/admin/dashboard`, ...) are listed in the README, "Web addresses".

How things point to each other:

```
Device ── applicationId ──▶ Application (ChirpStack)
       ── deviceProfileId ─▶ Device profile (ChirpStack)
       ── gatewayId ───────▶ Gateway (this dashboard, optional)
Downlink / Feed data / Uplink data ── devEui ──▶ Device
```

* Creating or editing a device checks every ID it points to: `gatewayId` must be an existing gateway; with ChirpStack
  sync on, `applicationId` and `deviceProfileId` must exist in ChirpStack. Nothing is created for a bad reference.
* Replies that contain a device also contain `gatewayName` (looked up from `gatewayId`), so renaming a gateway never
  leaves a stale name on a device. Downlink and feed-data replies show the device's **current** name.
* A device can carry an optional `joinEui` (16 hex characters, stored lower case, `""` = none); with ChirpStack sync on it is sent as the device's Join EUI. The Application Key (`appKey`, 32 hex) is write-only: sent to ChirpStack, never stored or returned here.
* Editing a device's `devEui` moves its feed data, downlinks and saved uplinks to the new DevEUI (so the Queue still finds its
  Frame Ports and the Task page keeps its history); the uplinks keep the device name they were saved with.
* Deleting a gateway clears `gatewayId` on its devices (reply: `nodesUnlinked`).
  Deleting an application deletes its devices in ChirpStack and in the dashboard (reply: `devicesRemoved`).
* Devices saved by an older version (gateway stored by name) are converted to `gatewayId` when the server starts.

## Devices  `/api/nodes`

| Method | Path | Body / query | Reply |
|---|---|---|---|
| GET | `/nodes` | | list of devices |
| GET | `/nodes/:id` | | one device |
| POST | `/nodes` | `deviceName`, `devEui`, `applicationId`, optional `mode` (OTAA/ABP), `gatewayId`, `deviceProfileId`, `appKey` | 201 `{ node, chirpstack }` |
| PUT | `/nodes/:id` | same as POST (no `deviceProfileId` = keep the current one) | `{ node, chirpstack }` |
| DELETE | `/nodes/:id` | | `{ chirpstack }` |

Device: `{ _id, deviceName, devEui, applicationId, deviceProfileId, gatewayId, gatewayName, mode, mqttTopic, createdAt }`
(`gatewayId` is `""` when there is no gateway; `mqttTopic` is generated from `applicationId` and `devEui`).

## Gateways  `/api/gateways`

| Method | Path | Body | Reply |
|---|---|---|---|
| GET | `/gateways` | | list |
| GET | `/gateways/:id` | | one gateway |
| POST | `/gateways` | `gatewayName`, `gatewayEui`, `destinationIp`, `port`, `mode` (local/cloud), optional `regionId` | 201 `{ gateway, chirpstack }` |
| PUT | `/gateways/:id` | same as POST | `{ gateway, chirpstack }` |
| DELETE | `/gateways/:id` | | `{ nodesUnlinked, chirpstack }` |

## Applications  `/api/applications`  (ChirpStack, needs sync on)

| Method | Path | Body | Reply |
|---|---|---|---|
| GET | `/applications` | | `[ { id, name, description, createdAt, updatedAt } ]` |
| GET | `/applications/:id` | | `{ id, name, description }` |
| POST | `/applications` | `name`, optional `description` | 201 `{ id, name }` |
| PUT | `/applications/:id` | `name`, optional `description` | `{ id, name }` |
| DELETE | `/applications/:id` | | `{ devicesRemoved }` |

## Device profiles  `/api/device-profiles`  (ChirpStack, needs sync on)

| Method | Path | Body | Reply |
|---|---|---|---|
| GET | `/device-profiles` | | list |
| GET | `/device-profiles/:id` | | one profile (form fields) |
| POST | `/device-profiles` | `name`, `region`, `macVersion`, `regParamsRevision`, `uplinkInterval`, ... | 201 `{ id, name }` |
| PUT | `/device-profiles/:id` | same as POST | `{ id, name }` |
| DELETE | `/device-profiles/:id` | | `{ message }` |

## Downlinks, feed data, other

| Method | Path | Notes |
|---|---|---|
| GET | `/downlinks?devEui=&status=` | the device is given by `devEui` |
| POST | `/downlinks` | body has `devEui` (the application is taken from the device) |
| DELETE | `/downlinks/:id` | removes the entry from the list only |
| GET / POST / DELETE | `/feed-data?devEui=` | rows per device (`devEui` is required) |
| GET | `/latest` | last saved uplink of every device |
| GET | `/dashboard` | gateway status and chart data |
| GET | `/chirpstack/status` | `{ enabled, defaultDeviceProfileId, deviceProfiles }` |

Live data: WebSocket `/socket` sends every uplink as `{ deviceName, devEui, topic, ... }`; the screens filter by `devEui`.

## Login  `/api/auth`

| Method | Path | Body | Reply |
|---|---|---|---|
| POST | `/auth/login` | `username`, `password` | `{ user: { username } }` and a session cookie; 401 for a wrong login, 429 after 10 attempts in 15 minutes |
| GET | `/auth/me` | | `{ user }`, or 401 when not logged in |
| POST | `/auth/logout` | | clears the cookie |
| POST | `/auth/forgot` | `{ identifier }` (username or email) | emails a reset link; always the same answer (`503` if email is not set up) |
| POST | `/auth/reset/code` | `{ token }` (from the link) | emails a 6-digit code (`429` while waiting, `400` if the link is invalid or expired) |
| POST | `/auth/reset` | `{ token, code, password }` | changes the password (`400` wrong code / weak password; 5 wrong codes cancel the link) |

## User settings  `/api/preferences`

The settings of the signed-in user, stored per username in MongoDB (collection `userpreferences`), so they follow the user to every browser and device.

| Method | Path | Body | Reply |
|---|---|---|---|
| GET | `/preferences` | | `{ theme }`: the theme id the user chose (e.g. `midnight-dark`), or `null` if none yet |
| PUT | `/preferences` | `{ theme }` | `{ theme }`; `400 Invalid theme` unless it is a short lower-case slug |

## Admin Profile  `/api/profile`

The profile of the signed-in user (Settings > Admin Profile), stored per username in the same MongoDB record as the theme (collection `userpreferences`).

| Method | Path | Body | Reply |
|---|---|---|---|
| GET | `/profile` | | `{ fullName, email, addressLabel, address, photo }`; empty strings until the first save. `photo` is a `data:image/...;base64,...` URL or `""` |
| PUT | `/profile` | `{ fullName, email, addressLabel, address, photo }` | the saved profile. `400` when the full name or email is missing, the email is not valid, a text is too long (name 100, label 100, address 300, email 254), or the photo is not a JPG / PNG / GIF data URL of at most 1 MB. Saving without `photo` removes the photo |

## Database Backup  `/api/backup`

Settings > Database Backup. Both routes need the login session. A backup holds only the items below; the login password
(collection `credentials`) and the password-reset records are never part of it.

| Item (`include` name) | MongoDB collection | Holds |
|---|---|---|
| `gateways` | `gateways` | registered gateways |
| `devices` | `nodes` | registered devices |
| `admin` | `userpreferences` | admin profile (name, e-mail, address, photo) and theme |
| `receivedData` | `sensordatas` | every saved uplink |

| Method | Path | Query | Reply |
|---|---|---|---|
| GET | `/backup/summary` | | `{ generatedAt, windowDays, items: [{ key, label, count, sizeBytes, latest }], receivedPerDay: [{ day, count }], receivedPerGateway: [{ label, value }], receivedPerDevice: [{ label, value }] }`. `sizeBytes` is the data size in MongoDB (`null` if MongoDB cannot tell), `latest` the newest entry (ISO time or `null`). The three `receivedPer...` lists cover the last 14 days (`receivedPerDay` has one zero-filled entry per UTC day; the other two the top 8) |
| GET | `/backup/download` | `include` = comma-separated item names (default: all four); `format` = `json` (default) or `csv` | the backup as a file, streamed record by record, so a large `receivedData` never has to fit in memory. `400` for an unknown item name, an empty `include` or an unknown `format`. If the database fails while the file is being sent, the connection is cut, so the browser reports a failed download instead of keeping a half file |

Formats:

* **`json`**: one file `sensors-backup-YYYYMMDD-HHMMSS.json`: `{ app, format: 1, exportedAt, note, data: { <item>: [records] }, counts: { <item>: n } }`. Keeps every field.
* **`csv`, one item**: one file `sensors-<item>-YYYYMMDD-HHMMSS.csv`.
* **`csv`, several items**: one file `sensors-backup-YYYYMMDD-HHMMSS.zip` with one `<item>.csv` per item (compressed while it is sent; a file or archive over 4 GB is refused, use JSON then).
* A CSV has fixed columns, starts with a UTF-8 byte order mark (Excel shows non-English text correctly) and uses CRLF line ends. The admin photo is not in the CSV (only a `hasPhoto` column); `decodedPayload` is written as JSON text and `decodedKind` is its `kind`. Text that a spreadsheet would run as a formula (starting with `=`, `+`, `-` or `@`) gets a leading `'`, so opening a backup in Excel can never run something a device or user typed; the raw `data` column is kept exactly. Excel cuts a cell at 32,767 characters, so a very large `decodedPayload` can be shortened there (use JSON for a complete copy).

The file is a copy for safekeeping and for reading elsewhere. There is no restore route: IDs and dates are written as text (`_id` as its 24-character hex string, dates as ISO times).

### Analysis (ChirpStack LoRaWAN frames)

| Method | Path | Query | What it does |
|---|---|---|---|
| GET | `/analysis/frames` | `applicationId` (and optional `devEui`) | live LoRaWAN frames from ChirpStack (gRPC-web `StreamFrames`) as server-sent events: `frame` (one frame: time, uplink/downlink, type, the ChirpStack chips such as DevAddr / DevEUI, FCnt, FPort, gateways with RSSI/SNR, frequency, SF, the ChirpStack JSON body), `status` (per device: listening / retrying / failed), `notice`, `devices`. Without `devEui`, every device of the application (the first 50, `ANALYSIS_MAX_DEVICES`). `503` if `CHIRPSTACK_API_URL` / `CHIRPSTACK_API_TOKEN` are not set |

The WebSocket `/socket` also needs the session cookie. Requests that change data are refused (403) when their `Origin` is another website.

## Lists from ChirpStack (cache)

`GET /api/applications` and `GET /api/device-profiles` are answered from the server's memory when they can be, because every
ChirpStack call costs a round trip. A list younger than `CHIRPSTACK_LIST_CACHE_MS` (15 s) is returned as is; an older one is returned
at once with the header `X-Stale: 1` while the server refreshes it in the background (the UI asks again 1.5 s later). Creating,
editing or deleting an application / device profile through this API discards the list, so the next answer is never the old one.
Lists with more than 100 rows are read page by page. The server fills both lists when it starts.
