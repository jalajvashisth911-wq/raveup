// The ticketing provider's own record of a venue.
//
// Before any web research, the provider is asked what it publishes about the
// venue an event is held at. What comes back is authoritative: the venue's
// stable provider id, its verified address and coordinates, and the venue's
// official page. The provider publishes no floor plans of its own, so what this
// is used for is identifying the venue reliably and handing the automation the
// official page worth scanning for a published map.
//
// Nothing is invented here: a venue the provider does not know returns null and
// the caller falls back to web research.

const TM_VENUES_ENDPOINT = 'https://app.ticketmaster.com/discovery/v2/venues.json';

export type ProviderVenue = {
  id: string;
  name: string;
  url: string;
  address: string;
  city: string;
  province: string;
  lat?: number;
  lng?: number;
};

function normalise(value: any): string {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export async function lookupProviderVenue({
  apiKey,
  name,
  city,
  country,
}: {
  apiKey?: string;
  name?: string;
  city?: string;
  country?: string;
}): Promise<ProviderVenue | null> {
  const wanted = normalise(name);
  if (!apiKey || !wanted) return null;

  const params = new URLSearchParams({
    apikey: apiKey,
    keyword: String(name || '').trim(),
    size: '10',
  });
  if (city) params.set('city', String(city));
  if (country) params.set('countryCode', String(country).slice(0, 2).toUpperCase());

  const response = await fetch(`${TM_VENUES_ENDPOINT}?${params.toString()}`, {
    signal: AbortSignal.timeout(15000),
  }).catch(() => null);
  if (!response || !response.ok) return null;

  const data = await response.json().catch(() => null);
  const venues = data?._embedded?.venues;
  if (!Array.isArray(venues)) return null;

  const wantedCity = normalise(city);
  const candidates = venues.filter((venue: any) => {
    const venueCity = normalise(venue?.city?.name);
    return !wantedCity || !venueCity || venueCity === wantedCity;
  });

  const match =
    candidates.find((venue: any) => normalise(venue?.name) === wanted) ||
    candidates.find((venue: any) => normalise(venue?.name).includes(wanted) || wanted.includes(normalise(venue?.name)));
  if (!match) return null;

  const lat = Number(match?.location?.latitude);
  const lng = Number(match?.location?.longitude);

  return {
    id: String(match?.id || ''),
    name: String(match?.name || ''),
    url: typeof match?.url === 'string' ? match.url : '',
    address: [match?.address?.line1, match?.city?.name, match?.state?.stateCode]
      .filter(Boolean)
      .join(', '),
    city: String(match?.city?.name || ''),
    province: String(match?.state?.stateCode || ''),
    lat: Number.isFinite(lat) ? lat : undefined,
    lng: Number.isFinite(lng) ? lng : undefined,
  };
}