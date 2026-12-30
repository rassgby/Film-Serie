import { NextResponse } from "next/server";
import { fetchFrembedLangs } from "../../../lib/frembed";

// Langues réellement disponibles sur frembed (Serveur 1) pour le film ou l'épisode affiché.
//   GET /api/frembed-langs?type=tv&id=1399&sa=1&epi=1  → { langs: ["vf", "vostfr"] }
// Mis en cache une heure sur le CDN : un épisode n'est vérifié qu'une fois pour tous les visiteurs.
export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type") === "tv" ? "tv" : "movie";
  const tmdbId = Number(searchParams.get("id"));
  const season = Number(searchParams.get("sa") || 1);
  const episode = Number(searchParams.get("epi") || 1);
  const valid = (n, max) => Number.isInteger(n) && n >= 0 && n <= max;
  if (!valid(tmdbId, 1e9) || tmdbId === 0 || !valid(season, 500) || !valid(episode, 5000)) {
    return NextResponse.json({ langs: null }, { status: 400 });
  }
  const langs = await fetchFrembedLangs({ type, tmdbId, season, episode });
  return NextResponse.json(
    { langs },
    {
      headers: {
        "Cache-Control":
          langs === null
            ? "public, s-maxage=300" // frembed injoignable : nouvel essai dans 5 min
            : "public, s-maxage=3600, stale-while-revalidate=86400",
      },
    }
  );
}
