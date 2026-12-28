// AI call-ku munnaadi cache. Env: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
const RULES_VERSION = '1'; // AI model / prompt maathina number-ah koottunga
const DAYS = { check: 30, ask: 1 };

export function normalize(t = '') {
  return t.normalize('NFKC').toLowerCase()
    .replace(/[\p{Cf}\p{P}\p{Z}\s_~^`|+=<>]/gu, '') // hidden char, space, dot, symbol tricks
    .replace(/(\p{L})\1{2,}/gu, '$1');              // sooooper -> soper
}

async function sha256(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}

/** kind: 'check' (post moderation) | 'ask' (podhu kelvi). run() = unga AI call */
export async function cached(env, kind, { text = '', image = null }, run) {
  const t = normalize(text);
  // kaalam / sondha vishayam ulla kelvi-ku cache venam
  if (kind === 'ask' && /\b(today|now|my|innaiku|inniku|ippo|enakku|en)\b|இன்று|இன்னைக்கு|இப்போ|(^|\s)என் /i.test(text)) return run();
  if (!t && !image) return run();
  const img = image ? await sha256([...new Uint8Array(image)].join(',')) : '';
  const key = await sha256([RULES_VERSION, kind, t || text, img].join('|'));
  const url = env.SUPABASE_URL + '/rest/v1/yau_ai_cache';
  const h = { apikey: env.SUPABASE_SERVICE_ROLE_KEY, authorization: 'Bearer ' + env.SUPABASE_SERVICE_ROLE_KEY, 'content-type': 'application/json' };
  try {
    const since = new Date(Date.now() - DAYS[kind] * 864e5).toISOString();
    const r = await fetch(`${url}?key=eq.${key}&created_at=gte.${since}&select=result`, { headers: h });
    const rows = r.ok ? await r.json() : [];
    if (rows.length) return rows[0].result;
  } catch { /* cache fail aana AI-ke pogum */ }
  const result = await run(); // error aana save aagathu
  try {
    await fetch(url, { method: 'POST', headers: { ...h, prefer: 'resolution=merge-duplicates' },
      body: JSON.stringify({ key, result, created_at: new Date().toISOString() }) });
  } catch {}
  return result;
}
