import { NextResponse } from "next/server";
import { getTitle } from "../../../lib/catalog";

// Un titre complet (saisons et épisodes compris) à partir de son id TMDB.
// Sert à compléter une série trouvée par la recherche, qui arrive sans liste d'épisodes.
//   GET /api/title?id=1399&type=tv
export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const id = Number(searchParams.get("id"));
  const type = searchParams.get("type") === "tv" ? "tv" : "movie";

  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "id invalide" }, { status: 400 });
  }

  const item = await getTitle(id, type);
  if (!item) return NextResponse.json({ error: "titre introuvable" }, { status: 404 });
  return NextResponse.json({ item }, { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } });
}
