import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Admin only' }, { status: 403 });

    let body;
    try {
      body = await req.json();
    } catch {
      return Response.json({ error: 'Invalid JSON body' }, { status: 400 });
    }
    const eventId = String(body?.event_id || '').trim();
    const force = !!body?.force;
    if (!eventId) return Response.json({ error: 'event_id is required' }, { status: 400 });

    const event = await base44.asServiceRole.entities.Event.get(eventId);
    if (!event) return Response.json({ error: 'Event not found' }, { status: 404 });

    // Avoid re-searching when an image is already saved and verified, unless forced.
    if (!force && event.image_status === 'found' && event.image_url) {
      return Response.json({
        found: true,
        skipped: true,
        image_url: event.image_url,
        image_source_url: event.image_source_url || '',
        image_attribution: event.image_attribution || '',
      });
    }

    const dateStr = event.date
      ? new Date(event.date).toLocaleDateString('en-CA', { year: 'numeric', month: 'long', day: 'numeric' })
      : 'unknown date';

    const prompt = `You are an image-research assistant for a Canadian electronic music events app called RaveUp.
Find the OFFICIAL promotional poster or cover artwork for this SPECIFIC event, using web search.

Event title: "${event.title}"
Date: ${dateStr}
Venue: ${event.venue || 'unknown'}
City: ${event.city}, ${event.province || ''} Canada
${event.subtitle ? `Subtitle: ${event.subtitle}` : ''}

Search the event organizer's official website, the official ticketing page (Ticketmaster, Eventbrite, Resident Advisor, Bandsintown, AXS, etc.), or another authorized event listing.

Return a JSON object with exactly these fields:
- found: boolean — true ONLY if you found an image that is clearly the official promotional artwork for THIS specific event, matched by title + date + venue. Never true for a generic, stock, or unrelated image.
- image_url: a direct URL to the image file (string). Empty string if not found.
- image_source_url: the URL of the page where you found the image (string). Empty string if not found.
- image_attribution: any credit/attribution text the source requires to display the image (string). Empty string if none required.
- confidence: one of "high", "medium", "low".

Rules:
- Only return image_url when you are confident it is the official artwork for THIS event. When unsure, set found=false and leave the URLs empty.
- Do NOT invent or guess URLs. Only return URLs you actually found.
- Prefer images the organizer publishes for promotional use. Do not assume an image is free to reuse just because it is online; include attribution when the source asks for it.
- A direct image_url should point to the actual image file, not a page.`;

    const res = await base44.asServiceRole.integrations.Core.InvokeLLM({
      prompt,
      add_context_from_internet: true,
      model: 'gemini_3_flash',
      response_json_schema: {
        type: 'object',
        properties: {
          found: { type: 'boolean' },
          image_url: { type: 'string' },
          image_source_url: { type: 'string' },
          image_attribution: { type: 'string' },
          confidence: { type: 'string' },
        },
      },
    });

    const found = !!res?.found;
    const rawUrl = typeof res?.image_url === 'string' ? res.image_url.trim() : '';
    const imageUrl =
      found && rawUrl.startsWith('http') && !/\.(html?|php|aspx)(\?|$)/i.test(rawUrl) ? rawUrl : '';

    const updates = {};
    if (imageUrl) {
      updates.image_url = imageUrl;
      updates.image_source_url = (typeof res.image_source_url === 'string' ? res.image_source_url : '').trim();
      updates.image_attribution = (typeof res.image_attribution === 'string' ? res.image_attribution : '').trim();
      updates.image_status = 'found';
    } else if (!event.image_url) {
      // Only mark not_found when there is no existing image to fall back on.
      // A failed retry must never hide an image that is already saved and working.
      updates.image_status = 'not_found';
    }

    if (Object.keys(updates).length > 0) {
      await base44.asServiceRole.entities.Event.update(eventId, updates);
    }

    return Response.json({
      found: !!imageUrl,
      image_url: imageUrl,
      image_source_url: updates.image_source_url || '',
      image_attribution: updates.image_attribution || '',
      confidence: res?.confidence || '',
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}