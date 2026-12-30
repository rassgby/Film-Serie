import { NextResponse } from "next/server";
import { TMDB_HOST, TMDB_KEY } from "../../../lib/tmdb";
import { genreNamesFromIds } from "../../../lib/genres";
import { COLLECTION_GROUPS } from "../../../lib/collections";
import { slugify } from "../../../lib/routes";

// Compléments d'une fiche : casting, bande-annonce et titres recommandés (TMDB).
//   GET /api/extras?id=1399&type=tv
// Un seul appel TMDB grâce à append_to_response, mis en cache 24 h.

const IMG = "https://image.tmdb.org/t/p";

function gradient(h1, h2) {
  return `radial-gradient(120% 90% at 28% 18%, hsla(${h1},58%,48%,.55), transparent 58%), linear-gradient(158deg, hsl(${h1} 46% 20%), hsl(${h2} 52% 8%))`;
}

// Bande-annonce : en français si possible, sinon en anglais ; « Trailer » avant « Teaser ».
function pickTrailer(videos = []) {
  const youtube = videos.filter((v) => v.site === "YouTube" && v.key);
  const rank = (v) =>
    (v.type === "Trailer" ? 0 : v.type === "Teaser" ? 2 : 4) + (v.iso_639_1 === "fr" ? 0 : 1) + (v.official ? 0 : 0.5);
  const best = youtube.sort((a, b) => rank(a) - rank(b))[0];
  return best ? { key: best.key, name: best.name } : null;
}

// Classification française : « 12 » → « dès 12 ans », « U » / « TP » → « Tous publics ».
function frenchRating(value) {
  const v = String(value || "").trim().toUpperCase();
  if (!v || v === "NR") return null;
  if (v === "U" || v === "TP" || v === "TOUS PUBLICS" || v === "0") return "Tous publics";
  const n = parseInt(v, 10);
  return Number.isFinite(n) && n > 0 ? `dès ${n} ans` : null;
}

function certificationOf(data, type) {
  if (type === "tv") {
    const fr = data.content_ratings?.results?.find((r) => r.iso_3166_1 === "FR");
    return frenchRating(fr?.rating);
  }
  const fr = data.release_dates?.results?.find((r) => r.iso_3166_1 === "FR");
  const found = fr?.release_dates?.find((d) => d.certification)?.certification;
  return frenchRating(found);
}

// Réalisation (films) ou création (séries), noms uniques, trois au plus.
function makersOf(data, type) {
  const names =
    type === "tv"
      ? (data.created_by || []).map((p) => p.name)
      : (data.credits?.crew || []).filter((p) => p.job === "Director").map((p) => p.name);
  return Array.from(new Set(names.filter(Boolean))).slice(0, 3);
}

// Même forme que les résultats de /api/search : le site sait déjà les afficher et les ouvrir.
function shapeRecommendation(r, type, i) {
  const date = r.release_date || r.first_air_date || "";
  return {
    id: r.id,
    tmdbId: r.id,
    type,
    isAnime: Boolean(r.genre_ids?.includes(16) && r.original_language === "ja"),
    available: true,
    playable: true,
    provider: "vidsrc",
    title: r.title || r.name,
    year: date ? parseInt(date.slice(0, 4), 10) : null,
    poster: r.poster_path ? `${IMG}/w400${r.poster_path}` : null,
    backdrop: r.backdrop_path ? `${IMG}/original${r.backdrop_path}` : null,
    overview: r.overview || "",
    rating: r.vote_average || null,
    popularity: r.popularity || 0,
    languages: [],
    seasons: type === "tv" ? [] : null,
    genres: genreNamesFromIds(r.genre_ids),
    bg: gradient((i * 53) % 360, ((i * 53) + 38) % 360),
  };
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const id = Number(searchParams.get("id"));
  const type = searchParams.get("type") === "tv" ? "tv" : "movie";

  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "id invalide" }, { status: 400 });
  }

  try {
    const res = await fetch(
      `${TMDB_HOST}/${type}/${id}?api_key=${TMDB_KEY}&language=fr-FR` +
        `&append_to_response=${type === "tv" ? "aggregate_credits,content_ratings" : "credits,release_dates"},videos,recommendations,similar` +
        `&include_video_language=fr,en,null`,
      { next: { revalidate: 86400 }, signal: AbortSignal.timeout(8000) }
    );
    if (!res.ok) return NextResponse.json({ cast: [], trailer: null, recommendations: [] }, { status: res.status });
    const data = await res.json();

    const rawCast = type === "tv" ? data.aggregate_credits?.cast : data.credits?.cast;
    const cast = (rawCast || [])
      .filter((p) => p.name)
      .slice(0, 16)
      .map((p) => ({
        id: p.id,
        name: p.name,
        character: p.character || p.roles?.[0]?.character || "",
        photo: p.profile_path ? `${IMG}/w185${p.profile_path}` : null,
      }));

    const pool = data.recommendations?.results?.length ? data.recommendations.results : data.similar?.results || [];
    const recommendations = pool
      .filter((r) => r.poster_path && (r.title || r.name))
      .slice(0, 16)
      .map((r, i) => shapeRecommendation(r, type, i));

    // Saga dont fait partie le film (lien vers sa page /collection/…).
    const bc = type === "movie" ? data.belongs_to_collection : null;
    const group = bc ? COLLECTION_GROUPS.find((g) => g.ids?.includes(bc.id)) : null;
    const bcName = String(bc?.name || "")
      .replace(/\s*[-–]\s*(Saga|Collection)$/i, "")
      .replace(/\s+(Collection|Koleksiyonu|Saga)$/i, "")
      .trim();
    const collection = bc
      ? {
          slug: group ? group.slug : `${bc.id}${slugify(bcName) ? `-${slugify(bcName)}` : ""}`,
          name: group ? group.name : slugify(bcName) ? bcName : data.title || bcName,
          backdrop: bc.backdrop_path ? `${IMG}/w1280${bc.backdrop_path}` : null,
        }
      : null;

    const runtime = type === "tv" ? data.episode_run_time?.[0] || null : data.runtime || null;
    const facts = {
      makers: makersOf(data, type),
      runtime,
      certification: certificationOf(data, type),
      tagline: data.tagline || "",
      seasonCount: type === "tv" ? data.number_of_seasons || null : null,
    };

    return NextResponse.json({ cast, trailer: pickTrailer(data.videos?.results), recommendations, facts, collection }, { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" } });
  } catch {
    return NextResponse.json({ cast: [], trailer: null, recommendations: [] }, { status: 502 });
  }
}
