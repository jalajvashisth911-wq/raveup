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
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => latest.current?.(), 600);
    };

    const unsubscribe = base44.entities.Event.subscribe(refresh);
    // A gentle poll keeps the screen in step even when a browser drops the live
    // connection, so a freshly published event always appears on its own.
    const interval = setInterval(refresh, 20000);

    return () => {
      clearTimeout(timer);
      clearInterval(interval);
      unsubscribe();
    };
  }, []);
}