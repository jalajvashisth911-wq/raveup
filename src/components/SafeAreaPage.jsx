import { cn } from "@/lib/utils";

/**
 * A full-height page that steps around the iOS status bar and the home indicator.
 *
 * Only the safe-area insets are applied here — the page keeps its own horizontal
 * and vertical spacing inside — so on a device with no notch the insets are 0 and
 * the screen looks exactly as it does in a browser. In the WebView build the same
 * screen keeps its content clear of the status bar instead of sliding under it.
 */
export default function SafeAreaPage({ children, className, center = false }) {
  return (
    <div
      className={cn("min-h-screen bg-background", center && "flex items-center justify-center", className)}
      style={{
        paddingTop: "env(safe-area-inset-top)",
        paddingBottom: "env(safe-area-inset-bottom)",
      }}
    >
      {children}
    </div>
  );
}