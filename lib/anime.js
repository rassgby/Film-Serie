import { unstable_cache } from "next/cache";
import { TMDB_HOST, TMDB_KEY } from "./tmdb";

/**
 * Id AniList d'un animé à partir de son id TMDB, pour le serveur Videasy Anime.
 *
 * 1. ani.zip relie directement un id TMDB à sa fiche AniList principale (saison 1, ou toute la
 *    série quand AniList la réunit en une fiche, comme One Piece).
 * 2. Pour une saison suivante qui a sa propre fiche AniList (Jujutsu Kaisen saison 2…), on la
 *    cherche sur AniList par titre et année de diffusion de la saison.
 *
 * 3. À l'inverse, quand TMDB réunit en une saison ce qu'AniList découpe (Jujutsu Kaisen : 59
 *    épisodes TMDB = 24 + 23 + 12 sur AniList), on suit les suites (SEQUEL) d'AniList.
 *
 * Résultat : { parts: [{ id, first, skip }] } — pour l'épisode TMDB e, on prend la dernière
 * partie dont first ≤ e, et l'épisode AniList vaut e − first + 1 + skip. null si introuvable.
 * Une panne réseau lève une erreur, pour ne pas mettre en cache un « introuvable » à tort.
 */
const TIMEOUT_MS = 4000;
const TV_FORMATS = ["TV", "TV_SHORT", "ONA", "OVA"];

async function getJson(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS), next: { revalidate: 86400 } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function aniZip(tmdbId, type) {
  const data = await getJson(`https://api.ani.zip/mappings?themoviedb_id=${tmdbId}`);
  const m = data?.mappings;
  if (!m?.anilist_id) return null;
  // Les ids TMDB des films et des séries se recoupent : on vérifie la nature de la fiche.
  if ((type === "movie") !== (m.type === "MOVIE")) return null;
  return { id: m.anilist_id, episodes: data.episodeCount || null };
}

async function aniListQuery(query, variables) {
  const res = await fetch("https://graphql.anilist.co", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`AniList HTTP ${res.status}`);
  return (await res.json())?.data || null;
}

// Fenêtre de dates AniList (AAAAMMJJ) autour d'une date de diffusion TMDB : AniList range une
// saison lancée en décembre dans l'hiver de l'année suivante, l'année seule ne suffit pas.
function around(date, days = 60) {
  const t = Date.parse(date);
  if (!Number.isFinite(t)) return {};
  const fuzzy = (ms) => Number(new Date(ms).toISOString().slice(0, 10).replace(/-/g, ""));
  return { a: fuzzy(t - days * 86400000), b: fuzzy(t + days * 86400000) };
}

async function searchAniList({ titles, date, formats }) {
  const query = `query($s:String,$a:FuzzyDateInt,$b:FuzzyDateInt,$f:[MediaFormat]){Page(perPage:6){media(search:$s,type:ANIME,startDate_greater:$a,startDate_lesser:$b,format_in:$f,sort:SEARCH_MATCH){id episodes startDate{year}}}}`;
  for (const title of titles.filter(Boolean)) {
    const data = await aniListQuery(query, { s: title, ...around(date), f: formats });
    const list = data?.Page?.media || [];
    if (list.length) return list;
  }
  return [];
}

// Suite directe d'une fiche AniList (saison suivante), au format série.
async function sequelOf(id) {
  const query = `query($id:Int){Media(id:$id){relations{edges{relationType node{id type format episodes}}}}}`;
  const data = await aniListQuery(query, { id });
  const edge = (data?.Media?.relations?.edges || []).find(
    (e) => e.relationType === "SEQUEL" && e.node?.type === "ANIME" && TV_FORMATS.includes(e.node.format)
  );
  return edge ? { id: edge.node.id, episodes: edge.node.episodes || null } : null;
}

async function resolveTv(tmdbId, season) {
  if (!season || season < 1) return null; // épisodes spéciaux : pas d'équivalent fiable
  const tv = await getJson(`${TMDB_HOST}/tv/${tmdbId}?api_key=${TMDB_KEY}&language=en-US`);
  if (!tv) return null;
  const seasons = (tv.seasons || []).filter((s) => s.season_number > 0);
  const target = seasons.find((s) => s.season_number === season);
  if (!target) return null;
  const before = seasons.filter((s) => s.season_number < season).reduce((n, s) => n + (s.episode_count || 0), 0);

  const base = await aniZip(tmdbId, "tv");
  let start = null;
  // Saison 1, ou saison qui commence encore dans la fiche principale (numérotation continue).
  if (base && (season === 1 || (base.episodes && before < base.episodes))) {
    start = { id: base.id, episodes: base.episodes, skip: season === 1 ? 0 : before };
  } else {
    const titles = [tv.name, tv.original_name];
    const found = await searchAniList({ titles, date: target.air_date, formats: TV_FORMATS });
    const pick = found.find((m) => m.id !== base?.id);
    if (pick) start = { id: pick.id, episodes: pick.episodes || null, skip: 0 };
  }
  if (!start) return null;

  // La saison TMDB déborde de la fiche AniList : on ajoute ses suites, dans l'ordre.
  const parts = [{ id: start.id, first: 1, skip: start.skip }];
  let covered = start.episodes ? start.episodes - start.skip : Infinity;
  let cursor = start.id;
  while (covered < (target.episode_count || 0) && parts.length < 8) {
    const next = await sequelOf(cursor);
    if (!next) break;
    parts.push({ id: next.id, first: covered + 1, skip: 0 });
    covered += next.episodes || Infinity;
    cursor = next.id;
  }
  return { parts };
}

async function resolveMovie(tmdbId) {
  const base = await aniZip(tmdbId, "movie");
  if (base) return { parts: [{ id: base.id, first: 1, skip: 0 }] };
  const movie = await getJson(`${TMDB_HOST}/movie/${tmdbId}?api_key=${TMDB_KEY}&language=en-US`);
  if (!movie) return null;
  const found = await searchAniList({ titles: [movie.title, movie.original_title], date: movie.release_date, formats: ["MOVIE"] });
  const pick = found[0];
  return pick ? { parts: [{ id: pick.id, first: 1, skip: 0 }] } : null;
}

export const resolveAnilist = unstable_cache(
  async (type, tmdbId, season) => (type === "tv" ? resolveTv(tmdbId, season) : resolveMovie(tmdbId)),
  ["anime-anilist-v3"],
  { revalidate: 604800 }
);
