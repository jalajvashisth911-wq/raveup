# Native build spec — offline buddy tracking (Bluetooth / UWB)

The web app ships the honest fallback: crew positions are cached on the device and the compass
points at the last known spot, always labelled **LAST KNOWN**, never as live. This spec covers the
native iOS and Android build that can add real peer-to-peer tracking with no internet.

## 1. Why this cannot be done in the web app

- **Web Bluetooth** (Chromium and Chrome on Android only) connects to one device the user picks in a
  chooser. It offers no scanning for peers, no advertising, no continuous ranging, and no background
  operation.
- **iOS Safari and Firefox** expose no Bluetooth API at all. No browser exposes a UWB ranging API.
- A browser cannot keep a scan alive once the screen locks, which is exactly when a crew needs it.
- Result in the shipped app: `raveup:last-known-positions` on the device, plus GPS and the compass
  sensor. Nothing about it claims to be live.

## 2. What the native app adds

1. Peer discovery with no internet (BLE advertising plus scanning).
2. Approximate proximity: BLE signal bands, upgraded to real distance and direction with UWB where
   both phones support it.
3. Store-and-forward sync: readings are buffered offline and merged when the network returns.

## 3. Platform APIs

### iOS

- `CBPeripheralManager` to advertise, `CBCentralManager` to scan, with the `bluetooth-central` and
  `bluetooth-peripheral` background modes and `CBCentralManagerOptionRestoreIdentifierKey` so a scan
  survives app suspension.
- **Nearby Interaction** (UWB, iPhone 11 and later) for centimetre distance and direction in the last
  few metres.
- CoreLocation **iBeacon ranging** as the background discovery fallback (requires Always location).

### Android

- `BluetoothLeAdvertiser` plus `BluetoothLeScanner`: low-latency scan while in the foreground, a
  balanced scan window when backgrounded.
- `androidx.core.uwb` where the hardware supports it.
- Nearby Connections is an acceptable alternative transport if a managed mesh is preferred over a
  custom BLE payload.

## 4. Broadcast protocol

- Service data payload, 24 bytes maximum: `crew_token[6] | member_short[2] | flags[1]`.
- `crew_token = HMAC-SHA256(crew_secret, floor(now / 300s))[0..5]`. It rotates every five minutes, so
  two phones only match inside the same crew and the same window.
- **No user id, name, avatar or event id is ever broadcast.** A member's identity is resolved only
  after a matched token is verified against the crew secret the server holds and the device has
  cached.
- Members who blocked each other never resolve: blocked ids are compared on the device before a
  reading leaves it.

## 5. Proximity model

- RSSI maps to a **band**, never a precise distance in a crowd: `near ≤ 3 m`, `close 3–15 m`,
  `far > 15 m`, and `last seen N min ago` after three minutes with no reading.
- Path-loss calibration per phone model, five-sample median smoothing, any jump over 20 dB dropped.
- UWB, when both ends support it, upgrades the band to metres plus a direction arrow.

## 6. Privacy and consent

- Off by default. Opt in per event, once per crew, revocable from the same control.
- Advertising stops at crew lock (one hour before the event ends), after 30 minutes backgrounded,
  and immediately when a member leaves the crew.
- Keys are per crew, rotate every five minutes, and are discarded when the crew ends. Nothing
  persists across events.
- Permission copy must say Bluetooth is used to find crew members nearby, not to track a person.
- Android 12+: `BLUETOOTH_SCAN` and `BLUETOOTH_ADVERTISE`, `neverForLocation` where possible; the
  iBeacon fallback needs fine location. iOS: `NSBluetoothAlwaysUsageDescription`, plus When In Use
  location only if iBeacon discovery is used.

## 7. Power budget

- Foreground: continuous scan, roughly one reading per second.
- Background: 30 s scan window every 3 minutes, stops after 2 hours.
- Hard stop below 15% battery or once the event has ended.
- Target under 4% battery per hour of background tracking.

## 8. Sync and data model

- Reading: `{ crew_id, subject_short, band, distance_m?, rssi, seen_at, source: "ble" | "uwb" }`,
  queued locally.
- On reconnect the queue is posted to the existing `crewMap` server function; the server writes
  `CrewLocation` with `source` and `seen_at`, so the web app can label it LIVE or LAST KNOWN with the
  same rules it already uses.
- Merge rule: a BLE reading never overwrites a newer GPS position from the same member. Newest
  timestamp wins.

## 9. UX states (must match the web states)

| State | Native surface |
| --- | --- |
| No permission | Explain once, then a button into Settings |
| Bluetooth off | Prompt to enable it |
| Scanning, no match | "Looking for your crew" with elapsed time |
| Band known | Band plus direction arrow, never a made-up metre figure |
| UWB available | Live distance and arrow |
| Lost over 3 minutes | "Last seen N min ago" |
| Crew locked or event over | Tracking stops, notice shown |

## 10. Acceptance criteria

- Two phones in airplane mode, same crew: each shows the other's band within 60 s at 10 m outdoors.
- No broadcast payload contains a user id or a name, verified by packet capture.
- Tokens from another crew never resolve, in any five-minute window.
- Battery drain under 4% per hour across a two-hour background session.
- After the network returns, queued readings appear in the crew map with correct LIVE / LAST KNOWN
  labels.
- Blocked members are never surfaced, offline or online.
