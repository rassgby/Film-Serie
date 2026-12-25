// Client pour frembed (lecteur principal, en français). Sans clé ni compte : on interroge son
// API publique avec l'id TMDB et on intègre son lecteur en iframe.
//
//   GET /api/public/v1/movies/{tmdb} -> { result: { total, items: [{ title, tmdb, version, link, … }] } }
//   GET /api/public/v1/tv/{tmdb}     -> { result: { totalItems, items: [{ sa, epi, version, link, … }] } }
//   Lecteur : /embed/movie/{tmdb}  et  /embed/serie/{tmdb}?sa={saison}&epi={épisode}
//
// frembed propose UNE version par film ou par épisode : « TrueFrench » / « French » / « VF »
// (doublage français) ou rien (le site l'affiche alors comme VOSTFR). Son lecteur ne prend pas
// de paramètre de langue : c'est l'appli qui choisit frembed ou un lecteur de secours selon la
// langue demandée (voir resolvePlayback dans lib/lang.js).
//
// Le domaine change régulièrement (frembed.uno → frembed.cv → frembed.blog…) : NEXT_PUBLIC_FREMBED_HOST
// permet de le mettre à jour sans toucher au code.

export const FREMBED_HOST = (process.env.NEXT_PUBLIC_FREMBED_HOST || "https://frembed.blog").replace(/\/+$/, "");

/** Version frembed → "vf" | "vostfr" | "vo". */
export function frembedLang(version) {
  const v = String(version || "").toLowerCase().trim();
  if (!v || v === "vostfr" || v === "vost") return "vostfr";
  if (v === "vo") return "vo";
  return "vf"; // truefrench, french, vf, vff, vfq…
}

// Cache mémoire (par instance serveur) des réponses frembed, échecs compris : sans lui, un
// frembed lent ou qui bloque l'hébergeur fait attendre chaque requête jusqu'au timeout, et
// ces attentes sont facturées en durée de fonction.
const memo = new Map();
const OK_TTL = 60 * 60 * 1000; // 1 h
const FAIL_TTL = 10 * 60 * 1000; // 10 min

async function getJson(path, signal) {
  const hit = memo.get(path);
  if (hit && hit.expires > Date.now()) return hit.value;
  let value = null;
  let ok = false;
  try {
    const res = await fetch(`${FREMBED_HOST}${path}`, {
      signal: signal || AbortSignal.timeout(3000),
      // Le catalogue frembed ne bouge pas à la minute : cache d'une heure côté serveur.
      next: { revalidate: 3600 },
    });
    if (res.ok) {
      const data = await res.json();
      value = data?.result || null;
      ok = true;
    } else {
      ok = res.status === 404; // titre absent : réponse valable, on la garde 1 h
    }
  } catch {
    // timeout / réseau : gardé 10 min pour ne pas réessayer à chaque requête
  }
  if (memo.size > 5000) memo.clear();
  memo.set(path, { value, expires: Date.now() + (ok ? OK_TTL : FAIL_TTL) });
  return value;
}

/**
 * Disponibilité d'un titre sur frembed. Ne jette jamais : en cas d'échec → { available: false }.
 *   film  -> { available, languages: ["vf"] }
 *   série -> { available, languages: ["vf", "vostfr"], episodeLangs: { "1:1": "vf", … } }
 */
export async function fetchFrembedInfo(tmdbId, type, { signal } = {}) {
  if (type === "tv") {
    const result = await getJson(`/api/public/v1/tv/${tmdbId}`, signal);
    const items = Array.isArray(result?.items) ? result.items : [];
    if (items.length === 0) return { available: false, languages: [], episodeLangs: {} };
    const episodeLangs = {};
    const langs = new Set();
    for (const it of items) {
      const s = Number(it.sa);
      const e = Number(it.epi);
      if (!Number.isInteger(s) || !Number.isInteger(e)) continue;
      const lang = frembedLang(it.version);
      episodeLangs[`${s}:${e}`] = lang;
      langs.add(lang);
    }
    return { available: true, languages: sortLangs(langs), episodeLangs };
  }

  const result = await getJson(`/api/public/v1/movies/${tmdbId}`, signal);
  const item = Array.isArray(result?.items) ? result.items[0] : null;
  if (!item) return { available: false, languages: [] };
  return { available: true, languages: [frembedLang(item.version)] };
}

function sortLangs(set) {
  const order = ["vf", "vostfr", "vo"];
  return order.filter((l) => set.has(l));
}

/** Lance fn sur chaque élément, au plus `limit` à la fois (évite de bombarder l'API). */
export async function mapLimit(list, limit, fn) {
  const out = new Array(list.length);
  let next = 0;
  async function worker() {
    while (next < list.length) {
      const i = next++;
      out[i] = await fn(list[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, list.length) }, worker));
  return out;
}

/** URL du lecteur frembed. */
export function buildFrembedUrl({ type, tmdbId, season = 1, episode = 1 } = {}) {
  return type === "tv"
    ? `${FREMBED_HOST}/embed/serie/${tmdbId}?sa=${season}&epi=${episode}`
    : `${FREMBED_HOST}/embed/movie/${tmdbId}`;
}
