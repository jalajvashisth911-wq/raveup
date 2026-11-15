// Pins dropped with no internet are kept on the device and uploaded once the
// connection comes back. They carry a `pending` flag so the map can show them
// as PENDING rather than pretending the crew can already see them.
//
// Only this crew's own pins live here, and the server still checks membership
// when they are finally sent — the queue is a holding area, not a shortcut.

const KEY = "raveup:pending-pins";

// A pin queued on a dead connection is only useful for the night it was dropped,
// so anything older is discarded instead of sitting on the device.
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

function readAll() {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    const cutoff = Date.now() - MAX_AGE_MS;
    return (Array.isArray(parsed) ? parsed : []).filter((entry) => {
      const time = entry && entry.queued_at ? new Date(entry.queued_at).getTime() : NaN;
      return Number.isFinite(time) && time >= cutoff;
    });
  } catch {
    return [];
  }
}

function writeAll(list) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    /* storage full or blocked: the pin is simply not kept */
  }
}

export function pendingPinId(pin) {
  return `pending:${pin.client_id}`;
}

export function readPendingPins(crewId) {
  if (!crewId) return [];
  return readAll()
    .filter((entry) => entry.crew_id === crewId)
    .map((entry) => ({ ...entry, id: pendingPinId(entry), pending: true }));
}

export function queuePin(crewId, pin) {
  const client_id = `p${Date.now()}${Math.random().toString(16).slice(2, 7)}`;
  const entry = { ...pin, crew_id: crewId, client_id, queued_at: new Date().toISOString() };
  writeAll([...readAll(), entry]);
  return { ...entry, id: pendingPinId(entry), pending: true };
}

export function dropPendingPin(clientId) {
  writeAll(readAll().filter((entry) => entry.client_id !== clientId));
}

// Leaving a crew or disbanding it leaves queued pins with nowhere to go.
export function clearPendingPins(crewId) {
  if (!crewId) return;
  writeAll(readAll().filter((entry) => entry.crew_id !== crewId));
}

export function clientIdOf(pinId) {
  return typeof pinId === "string" && pinId.startsWith("pending:") ? pinId.slice(8) : null;
}

// Sends every queued pin for this crew. Anything that fails stays queued for the
// next attempt; the pins that made it are returned so the map can swap them in.
export async function flushPendingPins(crewId, send) {
  const queued = readAll().filter((entry) => entry.crew_id === crewId);
  const created = [];
  for (const entry of queued) {
    try {
      const pin = await send(entry);
      if (pin) created.push(pin);
      dropPendingPin(entry.client_id);
    } catch {
      /* still no connection, or the crew changed: leave it queued */
    }
  }
  return created;
}