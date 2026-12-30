import { NextResponse } from "next/server";
import { TMDB_HOST, TMDB_KEY } from "../../../lib/tmdb";

// Real per-episode runtime (in minutes) from TMDB — used by the player to know roughly when an
// episode is about to end, so it can offer a "next episode" prompt near the finish instead of
// only once the embed itself loops back to a fresh player.
export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const tvId = searchParams.get("tvId");
  const season = searchParams.get("season");
  const episode = searchParams.get("episode");

  if (!tvId || !season || !episode) {
    return NextResponse.json({ runtime: null });
  }

  try {
    const res = await fetch(
      `${TMDB_HOST}/tv/${tvId}/season/${season}/episode/${episode}?api_key=${TMDB_KEY}&language=fr-FR`,
      { next: { revalidate: 86400 }, signal: AbortSignal.timeout(8000) }
    );
    if (!res.ok) return NextResponse.json({ runtime: null });
    const data = await res.json();
    return NextResponse.json({ runtime: data.runtime || null }, { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" } });
  } catch {
    return NextResponse.json({ runtime: null });
  }
}
