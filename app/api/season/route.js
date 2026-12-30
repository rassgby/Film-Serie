import { NextResponse } from "next/server";
import { TMDB_HOST, TMDB_KEY } from "../../../lib/tmdb";

// Détail des épisodes d'une saison (titre, image, résumé, durée, date) depuis TMDB.
//   GET /api/season?id=1399&season=1
// Les textes sont en français ; quand un résumé ou un titre manque en français, on reprend
// la version anglaise plutôt que d'afficher un vide ou « Épisode 3 ».

const GENERIC_TITLE = /^(épisode|episode)\s*\d+$/i;

async function fetchSeason(id, season, language) {
  try {
    const res = await fetch(
      `${TMDB_HOST}/tv/${id}/season/${season}?api_key=${TMDB_KEY}&language=${language}`,
      { next: { revalidate: 86400 }, signal: AbortSignal.timeout(8000) }
    );
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const id = Number(searchParams.get("id"));
  const season = Number(searchParams.get("season"));

  if (!Number.isInteger(id) || id <= 0 || !Number.isInteger(season) || season < 0) {
    return NextResponse.json({ error: "paramètres invalides" }, { status: 400 });
  }

  const [fr, en] = await Promise.all([fetchSeason(id, season, "fr-FR"), fetchSeason(id, season, "en-US")]);
  if (!fr && !en) return NextResponse.json({ episodes: [] }, { status: 404 });

  const english = new Map((en?.episodes || []).map((e) => [e.episode_number, e]));
  const episodes = (fr?.episodes || en?.episodes || []).map((e) => {
    const alt = english.get(e.episode_number);
    const name = e.name && !GENERIC_TITLE.test(e.name) ? e.name : alt?.name || e.name || "";
    return {
      episode: e.episode_number,
      title: GENERIC_TITLE.test(name) ? "" : name,
      overview: e.overview || alt?.overview || "",
      still: e.still_path || alt?.still_path ? `https://image.tmdb.org/t/p/w500${e.still_path || alt.still_path}` : null,
      runtime: e.runtime || alt?.runtime || null,
      airDate: e.air_date || null,
    };
  });

  // Une des deux langues a échoué (TMDB lent) : liste incomplète gardée 10 min seulement.
  const cacheControl = fr && en ? "public, s-maxage=86400, stale-while-revalidate=604800" : "public, s-maxage=600";
  return NextResponse.json({ episodes }, { headers: { "Cache-Control": cacheControl } });
}
