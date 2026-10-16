import L from "leaflet";
import { getCharacter } from "@/lib/characters";

// A crew member's live position on the map is drawn as the character they chose,
// ringed in their crew's colour, so your people are the easiest thing to spot.
export function characterIcon(characterId, { isSelf = false } = {}) {
  const character = getCharacter(characterId);
  const ring = isSelf ? "hsl(190 90% 50%)" : "hsl(330 85% 60%)";

  if (!character) {
    return L.divIcon({
      className: "",
      html: `<div style="width:22px;height:22px;border-radius:50%;background:${ring};border:3px solid white;box-shadow:0 0 12px ${ring};"></div>`,
      iconSize: [22, 22],
      iconAnchor: [11, 11],
    });
  }

  return L.divIcon({
    className: "",
    html: `<div style="position:relative;width:46px;height:46px;">
      <div style="width:46px;height:46px;border-radius:50%;overflow:hidden;border:3px solid ${ring};box-shadow:0 0 16px ${ring};background:#12081c;">
        <img src="${character.image}" style="display:block;width:100%;height:100%;object-fit:cover;" alt="" />
      </div>
      <div style="position:absolute;left:50%;bottom:-4px;width:9px;height:9px;margin-left:-4.5px;border-radius:50%;background:${ring};box-shadow:0 0 8px ${ring};"></div>
    </div>`,
    iconSize: [46, 46],
    iconAnchor: [23, 23],
  });
}