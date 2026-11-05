import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Admin-only venue research. The AI call that spends integration credits runs here,
// on the server, behind an admin check, instead of from the browser: a signed-in
// member can no longer trigger paid research from their own devtools.
//
// It only fills fields the admin can already edit by hand, and never invents an
// indoor layout: an address or a normal map is not a floor plan.

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Admin only' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const eventId = String(body?.event_id || '').trim();
    if (!eventId) return Response.json({ error: 'event_id is required' }, { status: 400 });

    const event = await base44.asServiceRole.entities.Event.get(eventId)
      .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
    if (!event) return Response.json({ error: 'Event not found' }, { status: 404 });

    const prompt = `You are a venue research assistant for a Canadian electronic music events app.
Research this event and its venue using reliable web sources, then return accurate factual data ONLY.

Event title: "${event.title}"
City: ${event.city}, ${event.province || ''} Canada
Venue name on file: ${event.venue || 'unknown'}

Return a JSON object with:
- venue: the official venue name (string)
- address: the full street address of the venue (string)
- lat: venue latitude (number)
- lng: venue longitude (number)
- venue_map_url: the official venue or festival site-map URL if one is published (string, else "")
- floor_plan_image_url: a public URL to an official floor-plan or site-map IMAGE if one is published (string, else "")

Rules:
- Do NOT invent data. If a value is unknown, return "" (or 0 for lat/lng).
- A street address or a normal map is NOT an indoor floor plan. Only set floor_plan_image_url to an actual published floor-plan/site-map image.
- Coordinates must be the real venue location.`;

    const res = await base44.asServiceRole.integrations.Core.InvokeLLM({
      prompt,
      add_context_from_internet: true,
      model: 'gemini_3_flash',
      response_json_schema: {
        type: 'object',
        properties: {
          venue: { type: 'string' },
          address: { type: 'string' },
          lat: { type: 'number' },
          lng: { type: 'number' },
          venue_map_url: { type: 'string' },
          floor_plan_image_url: { type: 'string' },
        },
      },
    });

    const updates: Record<string, any> = {};
    if (res?.venue && res.venue !== event.venue) updates.venue = res.venue;
    if (res?.address) updates.address = res.address;
    if (typeof res?.lat === 'number' && res.lat) updates.lat = res.lat;
    if (typeof res?.lng === 'number' && res.lng) updates.lng = res.lng;
    if (res?.venue_map_url) updates.venue_map_url = res.venue_map_url;
    if (res?.floor_plan_image_url) updates.floor_plan_image_url = res.floor_plan_image_url;

    if (Object.keys(updates).length === 0) {
      return Response.json({ updated: false, fields: [] });
    }

    updates.map_source = 'Web research';
    updates.map_updated_date = new Date().toISOString();
    await base44.asServiceRole.entities.Event.update(event.id, updates);

    return Response.json({ updated: true, fields: Object.keys(updates) });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}