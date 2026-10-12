import L from "leaflet";

const divIcon = (html, size, anchor) =>
  L.divIcon({ className: "", html, iconSize: size, iconAnchor: anchor });

export const eventIcon = divIcon(
  '<div style="background: hsl(290 85% 60%); width: 26px; height: 26px; border-radius: 50% 50% 50% 0; transform: rotate(-45deg); border: 3px solid white; box-shadow: 0 0 16px hsl(290 85% 60%);"></div>',
  [26, 26],
  [13, 26]
);

export const myLocationIcon = divIcon(
  '<div style="background: hsl(190 90% 50%); width: 18px; height: 18px; border-radius: 50%; border: 3px solid white; box-shadow: 0 0 12px hsl(190 90% 50%);"></div>',
  [18, 18],
  [9, 9]
);

export const buddyIcon = divIcon(
  '<div style="background: hsl(330 85% 60%); width: 22px; height: 22px; border-radius: 50%; border: 3px solid white; box-shadow: 0 0 12px hsl(330 85% 60%);"></div>',
  [22, 22],
  [11, 11]
);

export const VENUE_EMOJI = {
  stage: "🎵",
  bathroom: "🚻",
  medical: "✚",
  water: "💧",
  entrance: "🚪",
  meeting: "📍",
};

export const venueEmoji = (type) => VENUE_EMOJI[type] || "📌";

export const venueIcon = (type) =>
  divIcon(
    `<div style="display:flex;align-items:center;justify-content:center;font-size:15px;width:28px;height:28px;border-radius:50%;background:hsl(270 25% 12%);border:2px solid hsl(190 90% 50%);box-shadow:0 0 10px hsl(190 90% 40%);">${venueEmoji(type)}</div>`,
    [28, 28],
    [14, 14]
  );