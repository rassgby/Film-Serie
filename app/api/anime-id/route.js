import { NextResponse } from "next/server";
import { resolveAnilist } from "../../../lib/anime";

// Id AniList d'un animé (serveur Videasy Anime), mis en cache une semaine sur le CDN : une
// même saison n'est cherchée qu'une fois pour tous les visiteurs.
//   GET /api/anime-id?type=tv&id=46298&season=1
export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type") === "movie" ? "movie" : "tv";
  const id = Number(searchParams.get("id"));
  const season = type === "tv" ? Number(searchParams.get("season") || 1) : 0;
  if (!Number.isInteger(id) || id <= 0 || !Number.isInteger(season) || season < 0 || season > 500) {
    return NextResponse.json({ anilist: null }, { status: 400 });
  }
  try {
    const anilist = await resolveAnilist(type, id, season);
    return NextResponse.json(
      { anilist },
      { headers: { "Cache-Control": "public, s-maxage=604800, stale-while-revalidate=604800" } }
    );
  } catch {
    // Panne passagère d'ani.zip / AniList : réessayé dans 10 minutes au plus tôt.
    return NextResponse.json({ anilist: null }, { headers: { "Cache-Control": "public, s-maxage=600" } });
  }
}
