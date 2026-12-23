// Supabase Edge Function: link-preview
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

// Block internal addresses (SSRF protection)
const privateIp = (ip: string) =>
  /^(0\.|10\.|127\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|22[4-9]\.|2[3-5]\d\.)/.test(ip) ||
  /^(::|f[cd]|fe[89ab])/i.test(ip);

async function check(u: URL) {
  if (!/^https?:$/.test(u.protocol) || u.port || u.username || u.password) throw new Error("URL not allowed");
  const host = u.hostname;
  if (host.startsWith("[")) throw new Error("URL not allowed");
  const ips = /^[\d.]+$/.test(host) ? [host] : (await Promise.all(
    (["A", "AAAA"] as const).map((t) => Deno.resolveDns(host, t).catch(() => [] as string[])),
  )).flat();
  if (!ips.length || ips.some(privateIp)) throw new Error("URL not allowed");
}

async function getHtml(start: string) {
  let url = new URL(start);
  const signal = AbortSignal.timeout(8000);
  for (let hop = 0; hop < 5; hop++) {
    await check(url);
    const res = await fetch(url, {
      redirect: "manual", signal,
      headers: { "User-Agent": "Mozilla/5.0 (compatible; LinkPreviewBot/1.0; facebookexternalhit/1.1)", Accept: "text/html" },
    });
    const next = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && next) { await res.body?.cancel(); url = new URL(next, url); continue; }
    if (!res.ok || !res.body || !(res.headers.get("content-type") || "").includes("text/html")) throw new Error("No HTML");
    const reader = res.body.getReader(), decoder = new TextDecoder();
    let html = "", size = 0;
    while (size < 500_000) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      html += decoder.decode(value, { stream: true });
      if (/<\/head>/i.test(html)) break;
    }
    await reader.cancel().catch(() => {});
    return { html, url };
  }
  throw new Error("Too many redirects");
}

const unescape = (s: string) => s.replace(/&(#x?[0-9a-f]+|amp|lt|gt|quot|apos);/gi, (m, e) => {
  if (e[0] === "#") {
    const n = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : Number(e.slice(1));
    return n <= 0x10ffff ? String.fromCodePoint(n) : m;
  }
  return ({ amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" } as Record<string, string>)[e.toLowerCase()];
});

function parse(html: string, base: URL) {
  const meta: Record<string, string> = {};
  for (const [tag] of html.matchAll(/<meta\b(?:"[^"]*"|'[^']*'|[^'">])*>/gi)) {
    const a: Record<string, string> = {};
    for (const m of tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)) a[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4];
    const key = (a.property || a.name || "").toLowerCase();
    if (key && a.content && !meta[key]) meta[key] = unescape(a.content.trim());
  }
  const title = meta["og:title"] || meta["twitter:title"] || unescape(html.match(/<title[^>]*>([^<]*)/i)?.[1]?.trim() || "");
  let image = meta["og:image:secure_url"] || meta["og:image"] || meta["twitter:image"] || "";
  try { if (image) image = new URL(image, base).href; } catch { image = ""; }
  return {
    title: title.slice(0, 200),
    description: (meta["og:description"] || meta["twitter:description"] || meta["description"] || "").slice(0, 300),
    image,
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const { url } = await req.json();
    const page = await getHtml(String(url));
    return json({ url: String(url), ...parse(page.html, page.url) });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Preview failed" }, 400);
  }
});
