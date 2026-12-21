import { NextResponse } from "next/server";
import { fetchVidzyInfo } from "../../../lib/vidzy";
import { TMDB_KEY } from "../../../lib/tmdb";
import { genreNamesFromIds } from "../../../lib/genres";

function gradient(h1, h2) {
  return `radial-gradient(120% 90% at 28% 18%, hsla(${h1},58%,48%,.55), transparent 58%), linear-gradient(158deg, hsl(${h1} 46% 20%), hsl(${h2} 52% 8%))`;
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q") || "";

  if (!q.trim()) {
    return NextResponse.json({ results: [] });
  }

  try {
    const tmdbRes = await fetch(
      `https://api.themoviedb.org/3/search/multi?api_key=${TMDB_KEY}&language=fr-FR&query=${encodeURIComponent(q)}`
    );

    if (!tmdbRes.ok) {
      return NextResponse.json({ results: [] });
    }

    const tmdbData = await tmdbRes.json();
    const rawResults = (tmdbData.results || [])
      .filter((r) => r.media_type === "movie" || r.media_type === "tv")
      .slice(0, 14);

    // Check Vidzy API availability concurrently for all results
    const results = await Promise.all(
      rawResults.map(async (r, i) => {
        const vInfo = await fetchVidzyInfo(r.id);
        const type = vInfo.available
          ? vInfo.detectedType === "tv"
            ? "tv"
            : "movie"
          : r.media_type === "tv"
          ? "tv"
          : "movie";

        const title = vInfo.available ? vInfo.title : r.title || r.name;
        const yearStr = r.release_date || r.first_air_date || "";
        const year = vInfo.available ? vInfo.year : yearStr ? parseInt(yearStr.slice(0, 4), 10) : null;
        const poster = vInfo.available && vInfo.poster
          ? vInfo.poster
          : r.poster_path
          ? `https://image.tmdb.org/t/p/w400${r.poster_path}`
          : null;

        const isAnime = r.genre_ids?.includes(16) && r.original_language === "ja";

        // If available on Vidzy, use Vidzy. Otherwise, mark available via VidSrc fallback!
        const isVidzyAvailable = vInfo.available === true;
        const available = true; // 100% available via Vidzy or VidSrc fallback
        const provider = isVidzyAvailable ? "vidzy" : "vidsrc";

        return {
          id: r.id,
          tmdbId: r.id,
          type,
          isAnime,
          available,
          provider,
          title,
          year,
          poster,
          backdrop: r.backdrop_path ? `https://image.tmdb.org/t/p/original${r.backdrop_path}` : null,
          overview: r.overview || "",
          rating: r.vote_average || null,
          languages: isVidzyAvailable && vInfo.languages ? vInfo.languages : ["vf", "vostfr"],
          seasons: type === "tv" ? vInfo.seasons || [] : null,
          genres: genreNamesFromIds(r.genre_ids),
          bg: gradient((i * 53) % 360, ((i * 53) + 38) % 360),
        };
      })
    );

    return NextResponse.json({ results });
  } catch (error) {
    return NextResponse.json({ results: [], error: error.message }, { status: 500 });
  }
}
