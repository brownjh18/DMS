# Windows FreeShow Bridge

The bridge runs on the same Windows computer as FreeShow. It polls DMS over HTTPS using an individual device token, then calls FreeShow's local API. No inbound port or VPN is required on the church network.

## 1. Register the computer

1. Sign in to DMS as a church administrator.
2. Open **FreeShow → Register device**.
3. Enter a recognisable name, such as `Sanctuary Presentation PC`.
4. Copy the one-time token immediately. DMS stores only its hash.

## 2. Configure FreeShow

1. Open FreeShow **Settings → Connections**.
2. Enable the **WebSocket/REST API**.
3. Confirm the REST endpoint is `http://127.0.0.1:5506` (or note the custom port).
4. If an API password is configured, keep it available for the bridge configuration.

Reference: [FreeShow API documentation](https://freeshow.app/api).

## 3. Configure the bridge

1. Install Node.js 22 LTS on the Windows computer.
2. Copy the entire `bridge-windows` folder to the presentation computer.
3. Copy `config.example.json` to `config.json`.
4. Edit the values:

```json
{
  "dmsUrl": "https://dms.your-church.org",
  "token": "paste-the-one-time-dms-token",
  "freeshowHost": "127.0.0.1",
  "freeshowPort": 5506,
  "freeshowAuth": "",
  "pollInterval": 5000
}
```

Environment variables with the same names described in `bridge.js` can be used instead of a config file. Restrict access to `config.json`; it contains a secret.

## 4. Start and test

Double-click **`start-bridge.cmd`**, or run:

```powershell
node bridge.js
```

The console reports polling, completed commands, and failures. In DMS, create a draft with text-based items, submit it for approval, approve it, and publish it. Confirm that:

- The DMS device shows a recent **last seen** time.
- A sync command appears as delivered, then completed.
- FreeShow contains a project named `DMS — <program> — <date>` with items in the same order.
- No show was started automatically on the audience display.

Run the included offline tests from the main project:

```powershell
npm run bridge:test
```

These tests use a mock FreeShow REST server. Final validation against your installed FreeShow version on the Windows PC is still required.

## 5. Run at logon

Use Windows Task Scheduler with:

- **Trigger:** at the presentation account's logon.
- **Action:** start `start-bridge.cmd`.
- **Start in:** the bridge folder.
- Run only when the same interactive user is signed in, because the bridge must reach that user's FreeShow API.

Do not expose port 5506 to the internet. Keep the DMS HTTPS URL exact and do not disable TLS verification.

## 6. Failure and recovery behaviour

- Polling failure: the bridge logs the error and retries on the next interval.
- FreeShow failure: the bridge reports `FAILED`; DMS can redeliver after five minutes, up to ten attempts.
- Device revocation: the next request receives `401`; pending commands are cancelled.
- Token loss: revoke the old device and register a new one. DMS cannot recover a raw token.
- Ambiguous network failure: inspect FreeShow before manually redelivering, because delivery is at least once.

The Version 1 bridge creates **text-based FreeShow shows**. It does not import licensed song media, videos, stage layouts, or sermon files, and it does not control live output. Existing FreeShow show IDs can be entered on DMS program items to reuse those shows.
