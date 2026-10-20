import { useEffect, useRef } from "react";
import { base44 } from "@/api/base44Client";

// Keeps a screen in step with the event feed.
//
// When an admin adds, edits, publishes or removes an event, the given refresh
// callback runs on its own, so people already looking at the app see the change
// without reloading anything. Bursts of changes are folded into one refresh.
export default function useLiveEvents(refresh) {
  const latest = useRef(refresh);
  latest.current = refresh;

  useEffect(() => {
    let timer = null;
    const unsubscribe = base44.entities.Event.subscribe(() => {
      clearTimeout(timer);
      timer = setTimeout(() => latest.current?.(), 600);
    });

    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, []);
}