import L from "leaflet";

const divIcon = (html, size, anchor) =>
  L.divIcon({ className: "", html, iconSize: size, iconAnchor: anchor });

export const eventIcon = divIcon(
  '<div style="background: hsl(290 85% 60%); width: 26px; height: 26px; border-radius: 50% 50% 50% 0; transform: rotate(-45deg); border: 3px solid white; box-shadow: 0 0 16px hsl(290 85% 60%);"></div>',
  [26, 26],
  [13, 26]
);

// The event whose preview is open: same marker, ringed and slightly larger, so
// the selected event always reads as selected.
export const selectedEventIcon = divIcon(
  '<div style="position:relative;width:34px;height:34px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:hsl(290 85% 62%);border:3px solid white;box-shadow:0 0 22px hsl(290 85% 65%);"><div style="position:absolute;inset:6px;border-radius:50%;background:white;opacity:0.85;"></div></div>',
  [34, 34],
  [17, 34]
);

// How many events sit under one marker when they would otherwise overlap.
export const clusterIcon = (count) => {
  const size = count >= 10 ? 46 : count >= 5 ? 42 : 38;
  return divIcon(
    `<div style="display:flex;align-items:center;justify-content:center;width:${size}px;height:${size}px;border-radius:50%;background:hsl(270 40% 10% / 0.92);border:2px solid hsl(290 85% 60%);color:#fff;font-weight:700;font-size:14px;box-shadow:0 0 18px hsl(290 85% 60% / 0.75);">${count}</div>`,
    [size, size],
    [size / 2, size / 2]
  );
};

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

// The crew's designated meetup point, called out in gold so it is never confused
// with the venue's own markers.
export const meetupIcon = divIcon(
  '<div style="display:flex;align-items:center;justify-content:center;font-size:15px;width:32px;height:32px;border-radius:50%;background:hsl(270 25% 12%);border:3px solid hsl(45 95% 60%);box-shadow:0 0 16px hsl(45 95% 60%);">📍</div>',
  [32, 32],
  [16, 16]
);

// Single source of truth for venue categories: legends, pin pickers and marker
// styles. Only the categories a given venue actually has are ever displayed.
export const VENUE_CATEGORIES = [
  { key: "stage", label: "Stages", emoji: "🎵", color: "hsl(290 85% 60%)" },
  { key: "entrance", label: "Entrances", emoji: "🚪", color: "hsl(140 65% 50%)" },
  { key: "exit", label: "Exits", emoji: "↩️", color: "hsl(30 90% 55%)" },
  { key: "bathroom", label: "Washrooms", emoji: "🚻", color: "hsl(200 80% 60%)" },
  { key: "medical", label: "Medical", emoji: "✚", color: "hsl(0 80% 55%)" },
  { key: "water", label: "Water", emoji: "💧", color: "hsl(190 90% 55%)" },
  { key: "food", label: "Food", emoji: "🍔", color: "hsl(40 90% 55%)" },
  { key: "bar", label: "Bars", emoji: "🍸", color: "hsl(330 80% 60%)" },
  { key: "meeting", label: "Meeting Points", emoji: "📍", color: "hsl(270 60% 65%)" },
  { key: "info", label: "Security & info", emoji: "🛡️", color: "hsl(220 80% 62%)" },
  { key: "coat_check", label: "Coat check", emoji: "🧥", color: "hsl(20 80% 60%)" },
  { key: "accessible", label: "Accessible entrance", emoji: "♿", color: "hsl(210 90% 65%)" },
  { key: "assembly", label: "Assembly point", emoji: "🆘", color: "hsl(0 75% 62%)" },
];

const CATEGORY_MAP = Object.fromEntries(VENUE_CATEGORIES.map((c) => [c.key, c]));

export const venueEmoji = (type) => CATEGORY_MAP[type]?.emoji || "📌";
export const venueColor = (type) => CATEGORY_MAP[type]?.color || "hsl(190 90% 50%)";
export const venueLabel = (type) => CATEGORY_MAP[type]?.label || "Other";

export const venueIcon = (type) => {
  const color = venueColor(type);
  return divIcon(
    `<div style="display:flex;align-items:center;justify-content:center;font-size:15px;width:28px;height:28px;border-radius:50%;background:hsl(270 25% 12%);border:2px solid ${color};box-shadow:0 0 10px ${color};">${venueEmoji(type)}</div>`,
    [28, 28],
    [14, 14]
  );
};