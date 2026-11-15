# Phase 5 — physical device testing matrix

The navigation, sensor and offline features cannot be proven in a desktop preview. This is the
handset pass. Mark **P** (pass), **F** (fail, with the case number in a note) or **N/A**.

Run it twice: once as a normal member, and once alongside a second account in the same crew so the
outsider rules can be checked at the same time.

## 1. Devices to cover

| # | Device class | Why it is in the matrix |
| --- | --- | --- |
| D1 | iPhone 12 or newer, iOS 17+, Safari | Only place the iOS compass permission gesture and heading exist |
| D2 | iPhone SE / small screen, iOS 16 | Smallest layout, no UWB |
| D3 | Android mid-range (Pixel 6a or similar), Chrome | Android heading path, absolute orientation |
| D4 | Samsung Galaxy S22, Samsung Internet | Second browser engine on Android |
| D5 | Desktop Chrome | Control: no compass sensor, Bluetooth API present |
| D6 | Desktop Safari | Control: no compass, no Bluetooth API |

## 2. Navigation and sensors

| ID | Case | Expected result | D1 | D2 | D3 | D4 | D5 | D6 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| S1 | Open Compass, tap "Turn on compass" | iOS asks for motion permission; dial turns after the tap | | | n/a | n/a | n/a | n/a |
| S2 | Deny the motion permission | Clear message, dial stays north-up, arrow still shows the true bearing | | | | | | |
| S3 | No sensor at all | "No compass sensor" notice, arrow still correct | | | | | | |
| S4 | Walk 20 m towards a buddy, phone held flat | Arrow stays within about 15° of the direction you walk | | | | | | |
| S5 | Hold the phone upright (screen facing you) | Arrow still usable, no wild spinning | | | | | | |
| S6 | Tap a buddy row, then switch to Compass | The same person stays the destination | | | | | | |
| S7 | Tap a meetup pin, then switch views | Pin stays the destination, distance matches the map | | | | | | |
| S8 | Two people 50 m apart, compare both phones | Distances agree within ~10 m | | | | | | |

## 3. Offline behaviour

| ID | Case | Expected result | D1 | D2 | D3 | D4 | D5 | D6 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| O1 | Load the compass with signal, then turn on airplane mode | Card shows NO SIGNAL, saved count and freshness listed | | | | | | |
| O2 | With airplane mode on, navigate to a buddy | Arrow and distance still work from the saved position, labelled LAST KNOWN | | | | | | |
| O3 | Fresh install, airplane mode, open compass | "No positions saved" copy, nothing invented | | | | | | |
| O4 | Drop a pin offline | Pin appears as PENDING, not as shared | | | | | | |
| O5 | Reconnect | Pending pin uploads, becomes a normal pin, no duplicate | | | | | | |
| O6 | Drop a pin offline, leave the crew, reconnect | Nothing uploads; queued pin is gone | | | | | | |
| O7 | Leave a crew, reopen the compass | That crew's saved positions are gone | | | | | | |
| O8 | Block a member, open the compass, select them | No cached position remains for them | | | | | | |
| O9 | Background the app for 10 minutes, return | Positions refresh, LIVE labels return | | | | | | |

## 4. Crew rules and the outsider check

| ID | Case | Expected result | D1 | D2 | D3 | D4 | D5 | D6 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| C1 | Second account not in the crew calls the map function | Rejected 403, no pins or positions returned | | | | | | |
| C2 | Second account requests to join | Leader sees the request; requester sees PENDING, no map access | | | | | | |
| C3 | Crew lock, one hour before the event | Chat and map actions explain the lock, no silent failure | | | | | | |
| C4 | Remove a member mid-event | Their position disappears from the map at once | | | | | | |
| C5 | Share location off | Others see LAST KNOWN for you, and the row says so | | | | | | |
| C6 | Block someone from crew chat | Their messages hide immediately and stay hidden after reload | | | | | | |

## 5. Chat, media and layout

| ID | Case | Expected result | D1 | D2 | D3 | D4 | D5 | D6 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| M1 | Send a photo to crew chat | Uploads and renders for the other member, private file link resolves | | | | | | |
| M2 | Take a photo with the camera inside the chat | Camera opens, image sends | | | | | | |
| M3 | Avatars on the map and in the roster | Same chosen character in both places, crisp at small size | | | | | | |
| M4 | Read a long chat thread | Text legible at the 17px mobile base size, no horizontal scroll | | | | | | |
| M5 | Keyboard open in chat | Composer stays above the keyboard and the nav bar is not overlapped | | | | | | |
| M6 | Bottom nav on a notched phone | No content under the home indicator | | | | | | |
| M7 | Deep link to `/events/<id>/map?crew=<id>` | Opens the right crew's map, no login loop | | | | | | |

## 6. Sign-off

| Field | Value |
| --- | --- |
| Build tested (date, version) | |
| Devices covered | |
| Failures found (case IDs) | |
| Blocking issues | |
| Signed off by | |

A case only counts as passed if it was run on that device class listed above; a desktop preview
result never stands in for a handset.
