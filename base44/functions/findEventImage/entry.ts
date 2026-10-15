import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

function absoluteUrl(base, url) {
  try { return new URL(url, base).href; } catch { return null; }
}

// Meta social-preview images, in priority order.
function extractMetaImages(html) {
  const out = [];
  const patterns = [
    /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i,
    /<meta[^>]+property=["']og:image:url["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+name=["']twitter:image["']/i,
    /<link[^>]+rel=["']image_src["'][^>]+href=["']([^"']+)["']/i,
  ];
  for (const p of patterns) {
    const m = html.match(p);
    if (m && m[1]) out.push(m[1]);
  }
  return out;
}

// Fallback: <img> srcs likely to be the event poster (keyword match first), then
// other content images. Skips obvious icons/logos/sprites/trackers.
function extractImgCandidates(html) {
  const out = [];
  const re = /<img[^>]+src=["']([^"']+)["']/gi;
  let m;
  const keywordHits = [];
  const others = [];
  while ((m = re.exec(html)) !== null) {
    const src = m[1];
    if (!src || src.startsWith('data:') || src.startsWith('//')) continue;
    if (/\.(svg|gif)$/i.test(src)) continue;
    if (/(icon|logo|sprite|avatar|favicon|pixel|tracker|beacon|gravatar)/i.test(src)) continue;
    if (/(poster|flyer|hero|banner|lineup|line-up|cover|share|featured|header|key-art|keyart)/i.test(src)) {
      keywordHits.push(src);
    } else {
      others.push(src);
    }
  }
  return [...keywordHits, ...others].slice(0, 8);
}

async function fetchHtml(url) {
  try {
    const r = await fetch(url, {
      headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36', 'accept': 'text/html' },
      signal: AbortSignal.timeout(10000),
      redirect: 'follow',
    });
    if (!r.ok) return null;
    const ct = r.headers.get('content-type') || '';
    if (!ct.includes('text/html') && !ct.includes('application/xhtml') && !ct.includes('text/plain')) return null;
    return await r.text();
  } catch { return null; }
}

async function probeImage(url) {
  try {
    const r = await fetch(url, {
      headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36' },
      signal: AbortSignal.timeout(8000),
      redirect: 'follow',
    });
    const ct = r.headers.get('content-type') || '';
    const size = Number(r.headers.get('content-length') || 0);
    return { valid: r.ok && ct.startsWith('image/'), size };
  } catch { return { valid: false, size: 0 }; }
}

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    // Two callers: an admin user (manual "Find Image" button) or the Auto Event
    // Image workflow (platform service role, no user token). Non-admin users are
    // rejected. All entity/integration work uses asServiceRole.
    let user = null;
    try { user = await base44.auth.me(); } catch { user = null; }
    if (user && user.role !== 'admin') {
      return Response.json({ error: 'Admin only' }, { status: 403 });
    }

    let body;
    try { body = await req.json(); } catch {
      return Response.json({ error: 'Invalid JSON body' }, { status: 400 });
    }
    const eventId = String(body?.event_id || '').trim();
    const force = !!body?.force;
    if (!eventId) return Response.json({ error: 'event_id is required' }, { status: 400 });

    const event = await base44.asServiceRole.entities.Event.get(eventId);
    if (!event) return Response.json({ error: 'Event not found' }, { status: 404 });

    if (!force && event.image_status === 'found' && event.image_url) {
      return Response.json({
        found: true, skipped: true,
        image_url: event.image_url,
        image_source_url: event.image_source_url || '',
        image_attribution: '',
      });
    }

    const dateStr = event.date
      ? new Date(event.date).toLocaleDateString('en-CA', { year: 'numeric', month: 'long', day: 'numeric' })
      : 'unknown date';

    // Step 1: use web search to find the official page / ticketing URL for this event.
    const prompt = `You are a research assistant for a Canadian electronic music events app.
Use web search to find the official website or ticketing page for this event.

Event title: "${event.title}"
Date: ${dateStr}
Venue: ${event.venue || 'unknown'}
City: ${event.city}, ${event.province || ''} Canada
${event.subtitle ? `Subtitle: ${event.subtitle}` : ''}

Return a JSON object with exactly these fields:
- page_url: the official website or best page URL for this event that you found via search (string). Put the most relevant URL here even if your confidence is low — an empty string is worse than a low-confidence URL.
- ticketing_url: a ticketing/listing URL (Ticketmaster, Eventbrite, Resident Advisor, AXS, Front Gate Tickets, etc.) if you found one and it differs from page_url (string, else empty string).
- confidence: one of "high", "medium", "low".

Return real URLs you actually found via search. Do not invent URLs. Prefer the organizer's official website.`;

    const res = await base44.asServiceRole.integrations.Core.InvokeLLM({
      prompt,
      add_context_from_internet: true,
      model: 'gemini_3_8_flash',
      response_json_schema: {
        type: 'object',
        properties: {
          page_url: { type: 'string' },
          ticketing_url: { type: 'string' },
          confidence: { type: 'string' },
        },
      },
    });

    const candidates = [res?.page_url, res?.ticketing_url]
      .filter((u) => typeof u === 'string' && u.trim().startsWith('http'))
      .map((u) => u.trim());

    // Step 2: fetch each candidate page. Prefer the social preview image
    // (og:image / twitter:image), then fall back to the largest on-page <img>
    // (posters are usually the biggest image). Validate that it actually loads.
    let imageUrl = '';
    let sourceUrl = '';
    for (const pageUrl of candidates) {
      if (imageUrl) break;
      const html = await fetchHtml(pageUrl);
      if (!html) continue;
      const metaCandidates = extractMetaImages(html);
      const imgCandidates = extractImgCandidates(html);
      const all = [...metaCandidates, ...imgCandidates];
      let best = null;
      for (const raw of all) {
        const abs = absoluteUrl(pageUrl, raw);
        if (!abs) continue;
        const probe = await probeImage(abs);
        if (!probe.valid) continue;
        const isMeta = metaCandidates.includes(raw);
        const score = probe.size + (isMeta ? 1000000 : 0);
        if (!best || score > best.score) best = { url: abs, score };
        if (isMeta && probe.size > 0) break;
      }
      if (best) {
        imageUrl = best.url;
        sourceUrl = pageUrl;
      }
    }

    const updates = {};
    if (imageUrl) {
      updates.image_url = imageUrl;
      updates.image_source_url = sourceUrl;
      updates.image_attribution = '';
      updates.image_status = 'found';
    } else if (event.image_url) {
      // Nothing new found: keep an existing image only if it actually loads;
      // clear broken image URLs (e.g. dead stock-photo links) so a placeholder
      // shows honestly instead of a broken box.
      if (await validateImage(event.image_url)) {
        updates.image_status = 'found';
      } else {
        updates.image_url = '';
        updates.image_status = 'not_found';
      }
    } else {
      updates.image_status = 'not_found';
    }

    if (Object.keys(updates).length > 0) {
      await base44.asServiceRole.entities.Event.update(eventId, updates);
    }

    return Response.json({
      found: !!imageUrl,
      image_url: imageUrl,
      image_source_url: sourceUrl,
      confidence: res?.confidence || '',
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}