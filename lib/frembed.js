// Client pour frembed (lecteur principal, en français). Sans clé ni compte : on interroge son
// API publique avec l'id TMDB et on intègre son lecteur en iframe.
//
//   GET /api/public/v1/movies/{tmdb} -> { result: { total, items: [{ title, tmdb, version, link, … }] } }
//   GET /api/public/v1/tv/{tmdb}     -> { result: { totalItems, items: [{ sa, epi, version, link, … }] } }
//   Lecteur : /embed/movie/{tmdb}  et  /embed/serie/{tmdb}?sa={saison}&epi={épisode}
//
// Langues réelles : l'API publique ne donne qu'une étiquette « version » (TrueFrench, VF…, souvent
// vide) qui ne dit pas tout. Ce qui compte, ce sont les liens : link1…7 = VF, link1vostfr…7 = VOSTFR,
// link1vo…7 = VO (ou la liste « links » avec une langue par lien), exactement comme le lecteur
// frembed les regroupe. Un même film ou épisode peut donc avoir VF + VOSTFR (+ VO), ou rien.
// Ces liens ne sont donnés que par l'API interne (/api/films, /api/series), un épisode à la fois :
// on ne l'interroge que pour le film ou l'épisode affiché (voir fetchFrembedLangs).
//
// Le lecteur interne (/films?id=…, /series?id=…&sa=…&epi=…) accepte version=VF|VOSTFR|VO : son
// bouton lecture lance alors d'abord cette version. Les pages /embed/… ne transmettent pas ce
// paramètre, d'où l'appel direct au lecteur interne quand on veut autre chose que la VF.
//
// Le domaine change régulièrement (frembed.uno → frembed.cv → frembed.blog…) : NEXT_PUBLIC_FREMBED_HOST
// permet de le mettre à jour sans toucher au code.

export const FREMBED_HOST = (process.env.NEXT_PUBLIC_FREMBED_HOST || "https://frembed.blog").replace(/\/+$/, "");

/**
 * Étiquette « version » de l'API publique → "vf" | "vostfr" | "vo". Simple indice : une étiquette
 * vide correspond en pratique à des liens VF (emplacements par défaut de frembed).
 */
export function frembedLang(version) {
  const v = String(version || "").toLowerCase().trim();
  if (v === "vostfr" || v === "vost") return "vostfr";
  if (v === "vo") return "vo";
  return "vf"; // truefrench, french, vf, vff, vfq… ou vide
}

const LANG_ORDER = ["vf", "vostfr", "vo"];

/** Langues réellement jouables d'une fiche de l'API interne, regroupées comme le lecteur frembed. */
export function frembedSourceLangs(data) {
  const found = new Set();
  const links = Array.isArray(data?.links) ? data.links : [];
  if (links.length > 0) {
    for (const l of links) if (LANG_ORDER.includes(l?.lang) && typeof l.url === "string" && l.url.trim()) found.add(l.lang);
  } else {
    for (const [lang, suffix] of [["vf", ""], ["vostfr", "vostfr"], ["vo", "vo"]]) {
      for (let n = 1; n <= 7; n++) {
        const url = data?.[`link${n}${suffix}`];
        if (typeof url === "string" && url.trim()) found.add(lang);
      }
    }
  }
  return LANG_ORDER.filter((l) => found.has(l));
}

// Cache mémoire (par instance serveur) des réponses frembed, échecs compris : sans lui, un
// frembed lent ou qui bloque l'hébergeur fait attendre chaque requête jusqu'au timeout, et
// ces attentes sont facturées en durée de fonction.
const memo = new Map();
const OK_TTL = 60 * 60 * 1000; // 1 h
const FAIL_TTL = 10 * 60 * 1000; // 10 min

async function getJson(path, signal, { internal = false } = {}) {
  const hit = memo.get(path);
  if (hit && hit.expires > Date.now()) return hit.value;
  let value = null;
  let ok = false;
  try {
    const res = await fetch(`${FREMBED_HOST}${path}`, {
      signal: signal || AbortSignal.timeout(3000),
      // L'API interne refuse les appels qui ne viennent pas de ses propres pages.
      headers: internal ? { Referer: `${FREMBED_HOST}/`, "User-Agent": "Mozilla/5.0" } : undefined,
      // Le catalogue frembed ne bouge pas à la minute : cache d'une heure côté serveur.
      next: { revalidate: 3600 },
    });
    if (res.ok) {
      const data = await res.json();
      value = internal ? data : data?.result || null;
      ok = true;
    } else if (res.status === 404) {
      ok = true; // titre absent : réponse valable, on la garde 1 h
      if (internal) value = { error: "not found" };
    }
  } catch {
    // timeout / réseau : gardé 10 min pour ne pas réessayer à chaque requête
  }
  if (memo.size > 5000) memo.clear();
  memo.set(path, { value, expires: Date.now() + (ok ? OK_TTL : FAIL_TTL) });
  return value;
}

/**
 * Langues réellement disponibles sur frembed pour un film ou un épisode : ["vf", "vostfr", "vo"]
 * (sous-ensemble, [] = aucun lien), ou null si frembed n'a pas répondu (on se rabat alors sur
 * l'étiquette de l'API publique).
 */
export async function fetchFrembedLangs({ type, tmdbId, season = 1, episode = 1 }, { signal } = {}) {
  const path =
    type === "tv"
      ? `/api/series?id=${tmdbId}&sa=${season}&epi=${episode}&idType=tmdb`
      : `/api/films?id=${tmdbId}&idType=tmdb`;
  const data = await getJson(path, signal, { internal: true });
  if (!data) return null; // frembed injoignable ou refus
  if (data.error) return []; // fiche absente : aucun lien
  return frembedSourceLangs(data);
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
  return LANG_ORDER.filter((l) => set.has(l));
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

/**
 * URL du lecteur frembed. version ("vf" | "vostfr" | "vo") : la VF passe par la page d'intégration
 * habituelle (le lecteur commence par la VF) ; VOSTFR et VO par le lecteur interne, seul à lire
 * le paramètre version.
 */
export function buildFrembedUrl({ type, tmdbId, season = 1, episode = 1, version = "vf" } = {}) {
  if (version && version !== "vf") {
    const v = String(version).toUpperCase();
    return type === "tv"
      ? `${FREMBED_HOST}/series?id=${tmdbId}&sa=${season}&epi=${episode}&version=${v}`
      : `${FREMBED_HOST}/films?id=${tmdbId}&version=${v}`;
  }
  return type === "tv"
    ? `${FREMBED_HOST}/embed/serie/${tmdbId}?sa=${season}&epi=${episode}`
    : `${FREMBED_HOST}/embed/movie/${tmdbId}`;
}
