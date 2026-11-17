import { useRef } from "react";
import { useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";

const depthOf = (pathname) => pathname.split("/").filter(Boolean).length;

/**
 * Native-style screen pushes inside the app shell: a screen that sits deeper in
 * the path slides in from the right, and going back slides it out the same way.
 * Only the page content moves — the top bar, the bottom bar and their safe areas
 * stay put, so nothing shifts under the thumb.
 */
export default function RouteTransition({ children }) {
  const location = useLocation();
  const depth = depthOf(location.pathname);
  const previousDepth = useRef(depth);
  const goingDeeper = depth >= previousDepth.current;
  previousDepth.current = depth;

  const offset = goingDeeper ? 30 : -30;

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={location.pathname + location.search}
        initial={{ opacity: 0, x: offset }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: -offset }}
        transition={{ duration: 0.22, ease: [0.22, 0.61, 0.36, 1] }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}