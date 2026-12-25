import { NextResponse } from "next/server";
import { TMDB_HOST, TMDB_KEY } from "../../../lib/tmdb";
import { genreNamesFromIds } from "../../../lib/genres";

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
        `&append_to_response=${type === "tv" ? "aggregate_credits" : "credits"},videos,recommendations,similar` +
        `&include_video_language=fr,en,null`,
      { next: { revalidate: 86400 } }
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

    return NextResponse.json({ cast, trailer: pickTrailer(data.videos?.results), recommendations }, { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" } });
  } catch {
    return NextResponse.json({ cast: [], trailer: null, recommendations: [] }, { status: 502 });
  }
}
