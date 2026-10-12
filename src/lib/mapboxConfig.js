// Mapbox public-token configuration for RAVEUP.
//
// Easy to update: paste your Mapbox PUBLIC token (starts with "pk.") into
// MAPBOX_TOKEN below. This is a PUBLIC token — safe for the browser. Never
// put a secret (sk.) token here.
//
// After you deploy, restrict this token to your app's domains in the Mapbox
// dashboard: Account → API access tokens → edit this token → URL restrictions
// → add your domains (e.g. your-app.base44.app and your custom domain).
export const MAPBOX_TOKEN = "pk.eyJ1IjoiamFsYWotMTIzIiwiYSI6ImNtdjVuNW5ybDAwMmkyeW9zam8weDlkZWoifQ.Qt2rFc-JV5O75wIW0MKK3w";

export const MAPBOX_STYLE = "mapbox/dark-v11"; // dark style fits RAVEUP
export const MAPBOX_TILE_URL = `https://api.mapbox.com/styles/v1/${MAPBOX_STYLE}/tiles/{z}/{x}/{y}?access_token=${MAPBOX_TOKEN}`;
export const MAPBOX_ATTRIBUTION = "© Mapbox © OpenStreetMap";

export const isMapboxConfigured = () =>
  typeof MAPBOX_TOKEN === "string" && MAPBOX_TOKEN.startsWith("pk.");