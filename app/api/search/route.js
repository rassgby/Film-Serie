import { NextResponse } from "next/server";
import { fetchFrembedInfo } from "../../../lib/frembed";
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
      `https://api.themoviedb.org/3/search/multi?api_key=${TMDB_KEY}&language=fr-FR&query=${encodeURIComponent(q)}`,
      { next: { revalidate: 3600 }, signal: AbortSignal.timeout(8000) }
    );

    if (!tmdbRes.ok) {
      return NextResponse.json({ results: [] });
    }

    const tmdbData = await tmdbRes.json();
    const rawResults = (tmdbData.results || [])
      .filter((r) => r.media_type === "movie" || r.media_type === "tv")
      .slice(0, 14);

    // Disponibilité VF / VOSTFR sur frembed, en parallèle pour tous les résultats
    const results = await Promise.all(
      rawResults.map(async (r, i) => {
        const type = r.media_type === "tv" ? "tv" : "movie";
        const frembed = await fetchFrembedInfo(r.id, type);

        const title = r.title || r.name;
        const yearStr = r.release_date || r.first_air_date || "";
        const year = yearStr ? parseInt(yearStr.slice(0, 4), 10) : null;
        const poster = r.poster_path ? `https://image.tmdb.org/t/p/w400${r.poster_path}` : null;

        const isAnime = r.genre_ids?.includes(16) && r.original_language === "ja";

        // Sur frembed : lecteur principal (VF / VOSTFR). Sinon : lecteurs de secours (VO).
        const available = true;
        const provider = frembed.available ? "frembed" : "vidsrc";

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
          languages: frembed.languages,
          episodeLangs: type === "tv" ? frembed.episodeLangs || {} : undefined,
          seasons: type === "tv" ? [] : null,
          genres: genreNamesFromIds(r.genre_ids),
          bg: gradient((i * 53) % 360, ((i * 53) + 38) % 360),
        };
      })
    );

    return NextResponse.json(
      { results },
      { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } }
    );
  } catch (error) {
    return NextResponse.json({ results: [], error: error.message }, { status: 500 });
  }
}
