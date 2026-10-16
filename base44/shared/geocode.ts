// Venue geocoding through OpenStreetMap's Nominatim service.
//
// Only used when an event's source supplied no venue coordinates. A match is
// never stored raw: the function that calls this checks it against the City of
// Toronto boundary and against the postal code already on the address, so a
// wrong pin can never reach the map. Results are cached on the event record
// itself (lat/lng present means "already resolved"), so no address is ever
// looked up twice.

const ENDPOINT = 'https://nominatim.openstreetmap.org/search';

// Nominatim asks callers to identify themselves.
const USER_AGENT = 'RaveUp/1.0 (https://cooperative-rave-crew-link.base44.app)';

// First three characters of a Canadian postal code: the area a match must share
// with the address on file.
export function postalFsa(value: string): string {
  const match = String(value || '').match(/[A-Za-z]\d[A-Za-z]/);
  return match ? match[0].toUpperCase() : '';
}

export type GeocodeMatch = {
  lat: number;
  lng: number;
  postcode: string;
  label: string;
};

export async function geocodeAddress(query: string): Promise<GeocodeMatch | null> {
  const params = new URLSearchParams({
    q: query,
    format: 'jsonv2',
    limit: '1',
    countrycodes: 'ca',
    addressdetails: '1',
  });

  try {
    const response = await fetch(`${ENDPOINT}?${params.toString()}`, {
      headers: { 'user-agent': USER_AGENT, accept: 'application/json' },
      signal: AbortSignal.timeout(12000),
      redirect: 'follow',
    });
    if (!response.ok) return null;
    const data = await response.json().catch(() => null);
    const hit = Array.isArray(data) ? data[0] : null;
    if (!hit) return null;

    const lat = Number(hit.lat);
    const lng = Number(hit.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

    return {
      lat,
      lng,
      postcode: String(hit?.address?.postcode || ''),
      label: String(hit.display_name || ''),
    };
  } catch {
    return null;
  }
}

// The address string handed to the geocoder: the venue name in front of the
// verified street address, which is what resolves most reliably.
export function geocodeQueryFor(event: any): string {
  const venue = typeof event?.venue === 'string' ? event.venue.trim() : '';
  const address = typeof event?.address === 'string' ? event.address.trim() : '';

  // Some venues are listed under their own street address, and handing the same
  // street to the geocoder twice only makes the query harder to resolve.
  if (address && venue && address.toLowerCase().includes(venue.toLowerCase())) return address;

  const parts = [venue, address].filter(Boolean);
  if (parts.length) return parts.join(', ').trim();
  return [event?.city, event?.province, event?.country].filter(Boolean).join(', ').trim();
}