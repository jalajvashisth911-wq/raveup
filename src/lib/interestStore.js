import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";

// One shared source for event interest in the app: the unique count per event,
// which events this account already pressed, and which ones are trending.
//
// Every card on a screen asks for its own event, the requests are batched into a
// single server call, and the answers are kept for the session so scrolling a
// list does not re-ask for the same numbers. The server is the only place the
// counts come from.

const state = {
  counts: {},
  mine: new Set(),
  trending: new Set(),
};

const listeners = new Set();
let pending = new Set();
let timer = null;

function emit() {
  for (const listener of listeners) listener();
}

async function flush() {
  const ids = [...pending];
  pending = new Set();
  if (!ids.length) return;
  try {
    const res = await base44.functions.invoke("eventInterest", {
      action: "summary",
      event_ids: ids,
    });
    const data = res.data || {};
    Object.assign(state.counts, data.counts || {});
    for (const id of data.mine || []) state.mine.add(id);
    for (const id of data.trending || []) state.trending.add(id);
    // Events with no records still get an answer, so the card stops waiting.
    for (const id of ids) if (state.counts[id] === undefined) state.counts[id] = 0;
  } catch {
    /* the next screen asks again; nothing here should block the app */
  } finally {
    emit();
  }
}

function schedule() {
  if (timer) return;
  timer = setTimeout(() => {
    timer = null;
    flush();
  }, 60);
}

export function useEventInterest(eventId) {
  const [, bump] = useState(0);

  useEffect(() => {
    const listener = () => bump((value) => value + 1);
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, []);

  useEffect(() => {
    if (eventId && state.counts[eventId] === undefined) {
      pending.add(eventId);
      schedule();
    }
  }, [eventId]);

  return {
    count: state.counts[eventId] || 0,
    interested: state.mine.has(eventId),
    trending: state.trending.has(eventId),
    loaded: state.counts[eventId] !== undefined,
  };
}

// Opening an event counts as interest. It is the same server rule as pressing
// the pill — one record per account per event — and it stays quiet: no error
// shown, no click logged, so a card tap never breaks navigation.
export async function registerInterest(eventId) {
  if (!eventId || state.mine.has(eventId)) return null;
  try {
    const res = await base44.functions.invoke("eventInterest", {
      action: "register",
      event_id: eventId,
      quiet: true,
    });
    const data = res.data || {};
    if (typeof data.count === "number") state.counts[eventId] = data.count;
    state.mine.add(eventId);
    emit();
    return data;
  } catch {
    return null;
  }
}

export async function markInterested(eventId) {
  const res = await base44.functions.invoke("eventInterest", {
    action: "register",
    event_id: eventId,
  });
  const data = res.data || {};
  if (typeof data.count === "number") state.counts[eventId] = data.count;
  state.mine.add(eventId);
  emit();
  return data;
}