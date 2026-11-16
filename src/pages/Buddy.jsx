import StandaloneCompass from "@/components/compass/StandaloneCompass";

// BUDDY — the standalone compass, and nothing else.
//
// No crew, no crew chat, no event, no map, no pins, no GPS and no location
// sharing. It reads this phone's motion sensor and works offline. Crew maps and
// buddy locations stay inside the crew chat's event map, where they already live.
export default function Buddy() {
  return <StandaloneCompass embedded />;
}