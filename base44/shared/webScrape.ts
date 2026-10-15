// Shared web-scraping helpers used by the functions that pull an event's
// official artwork and its official venue map off the organiser's own site.

export function absoluteUrl(base: string, url: string): string | null {
  try { return new URL(url, base).href; } catch { return null; }
}

export function hostName(url: string): string {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; }
}

// Meta social-preview images, in priority order.
export function extractMetaImages(html: string): string[] {
  const out: string[] = [];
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

const ARTWORK_KEYWORDS = ['poster', 'flyer', 'hero', 'banner', 'lineup', 'line-up', 'cover', 'share', 'featured', 'header', 'key-art', 'keyart'];
const MAP_PATTERN = /(floor[\s_-]?plan|site[\s_-]?map|siteplan|venue[\s_-]?map|grounds[\s_-]?map|festival[\s_-]?map|seating|layout|\bmap\b)/i;
const NOISE_PATTERN = /(icon|logo|sprite|avatar|favicon|pixel|tracker|beacon|gravatar)/i;

// <img> srcs likely to be the artwork (keyword match first), then other content
// images. Skips obvious icons/logos/sprites/trackers.
export function extractImgCandidates(html: string, keywords: string[] = ARTWORK_KEYWORDS): string[] {
  const out: string[] = [];
  const re = /<img[^>]+src=["']([^"']+)["']/gi;
  const keywordRe = new RegExp(`(${keywords.join('|')})`, 'i');
  let m;
  const keywordHits: string[] = [];
  const others: string[] = [];
  while ((m = re.exec(html)) !== null) {
    const src = m[1];
    if (!src || src.startsWith('data:') || src.startsWith('//')) continue;
    if (/\.(svg|gif)$/i.test(src)) continue;
    if (NOISE_PATTERN.test(src)) continue;
    if (keywordRe.test(src)) {
      keywordHits.push(src);
    } else {
      others.push(src);
    }
  }
  return [...keywordHits, ...others].slice(0, 8);
}

// Images that are plausibly a published map: the image URL or its alt text says
// so. Alt text matters here, because venues often name a floor plan in the alt
// attribute rather than in the file name.
export function extractMapImageCandidates(html: string): string[] {
  const out: string[] = [];
  const re = /<img[^>]+>/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    const tag = m[0];
    const src = tag.match(/src=["']([^"']+)["']/i)?.[1];
    if (!src || src.startsWith('data:') || src.startsWith('//')) continue;
    if (/\.(svg|gif)$/i.test(src)) continue;
    if (NOISE_PATTERN.test(src)) continue;
    const alt = tag.match(/alt=["']([^"']*)["']/i)?.[1] || '';
    if (!MAP_PATTERN.test(`${src} ${alt}`)) continue;
    out.push(src);
  }
  return [...new Set(out)].slice(0, 8);
}

export async function fetchHtml(url: string): Promise<string | null> {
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
  } catch {
    return null;
  }
}

export async function probeImage(url: string): Promise<{ valid: boolean; size: number }> {
  try {
    const r = await fetch(url, {
      headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36' },
      signal: AbortSignal.timeout(8000),
      redirect: 'follow',
    });
    const ct = r.headers.get('content-type') || '';
    const size = Number(r.headers.get('content-length') || 0);
    return { valid: r.ok && ct.startsWith('image/'), size };
  } catch {
    return { valid: false, size: 0 };
  }
}

// True only when the URL really serves image bytes, so a broken or dead link is
// never stored as an event's image.
export async function validateImage(url: string | null | undefined): Promise<boolean> {
  if (!url || typeof url !== 'string' || !url.startsWith('http')) return false;
  const probe = await probeImage(url);
  return probe.valid;
}