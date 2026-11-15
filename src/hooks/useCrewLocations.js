import { useCallback, useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";

const POLL_MS = 20000;

// The crew's shared positions. Reads go through the record's access rules, so
// only people actually in the crew can load them; the live subscription is the
// fast path and the timed re-read covers a dropped subscription or a phone that
// just came back into signal.
export default function useCrewLocations(crewId, { enabled = true } = {}) {
  const [locations, setLocations] = useState([]);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    if (!crewId) {
      setLocations([]);
      setLoaded(true);
      return;
    }
    try {
      const res = await base44.entities.CrewLocation.filter({ crew_id: crewId }, { limit: 50 });
      setLocations(Array.isArray(res?.items) ? res.items : []);
    } catch {
      /* offline or no longer permitted: keep the last positions we saw */
    } finally {
      setLoaded(true);
    }
  }, [crewId]);

  useEffect(() => {
    setLoaded(false);
    load();
  }, [load]);

  useEffect(() => {
    if (!crewId || !enabled) return undefined;

    let unsubscribe = () => {};
    try {
      unsubscribe = base44.entities.CrewLocation.subscribe(() => load());
    } catch {
      /* subscription unavailable: the timer below still refreshes */
    }

    const timer = setInterval(() => {
      if (navigator.onLine) load();
    }, POLL_MS);

    return () => {
      unsubscribe();
      clearInterval(timer);
    };
  }, [crewId, enabled, load]);

  return { locations, loaded, refresh: load };
}