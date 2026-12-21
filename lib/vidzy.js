// Client for the Vidzy embed API (https://vidzy.org — "api.vidzy.org" resolves to the same
// service). No key, no login: point a TMDB id at it and get back availability + an embed URL.
//
//   GET /api/{tmdbId}
//     movie -> { available, tmdb_id, detectedType:"movie", title, year, poster, languages, embed }
//     tv    -> { ...same..., detectedType:"tv", seasons:[{season, episodes:[...]}], embed:".../{season}/{episode}" }
//     miss  -> { available:false, tmdb_id }

export const VIDZY_HOST = "https://vidzy.org";

/**
 * Vidzy's `poster` field always comes back at a fixed TMDB bucket ("w400" — plenty for a
 * 190px grid card, but stretched across a full-bleed hero it upscales ~4-5x and turns to mush).
 * Swap the size segment in the `/t/p/{size}/...` path for a bigger TMDB bucket where we need it.
 */
export function tmdbImage(url, size = "original") {
  if (!url) return url;
  return url.replace(/\/t\/p\/[^/]+\//, `/t/p/${size}/`);
}

/**
 * Look up a single title by TMDB id.
 * Always resolves — never throws — so a bad/unavailable id degrades to `{ available:false }`
 * instead of blowing up a Promise.all() over the whole catalog.
 */
export async function fetchVidzyInfo(tmdbId, { signal } = {}) {
  try {
    const res = await fetch(`${VIDZY_HOST}/api/${tmdbId}`, {
      signal,
      // Vidzy's catalog doesn't change minute to minute — cache it for an hour on the server.
      next: { revalidate: 3600 },
    });
    if (!res.ok) return { available: false, tmdb_id: tmdbId };
    return await res.json();
  } catch {
    return { available: false, tmdb_id: tmdbId };
  }
}

export async function fetchVidzyCatalog(tmdbIds) {
  const results = await Promise.all(tmdbIds.map((id) => fetchVidzyInfo(id)));
  return results.filter((r) => r.available);
}

/**
 * Build a playable embed URL, mirroring the query-string contract documented on vidzy.org:
 *   /movie/{tmdb}[/{lang}]?autoplay=1&color=hex&info=a,b&hide=a,b
 *   /serie/{tmdb}/{season}/{episode}[/{lang}]?autoplay=1&autonext=1&color=hex&info=a,b&hide=a,b
 */
export function buildEmbedUrl({
  type,
  tmdbId,
  season,
  episode,
  lang,
  autoplay = true,
  autonext = true,
  color,
  hide,
  info,
} = {}) {
  let path = type === "tv" ? `/serie/${tmdbId}/${season}/${episode}` : `/movie/${tmdbId}`;
  if (lang) path += `/${lang}`;

  const q = [];
  if (autoplay) q.push("autoplay=1");
  if (type === "tv") q.push(`autonext=${autonext ? 1 : 0}`);
  if (info && info.length) q.push(`info=${info.join(",")}`);
  if (color) q.push(`color=${String(color).replace(/^#/, "")}`);
  if (hide && hide.length) q.push(`hide=${hide.join(",")}`);

  return `${VIDZY_HOST}${path}${q.length ? `?${q.join("&")}` : ""}`;
}
