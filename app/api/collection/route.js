import { NextResponse } from "next/server";
import { getCollection } from "../../../lib/collections";

// Une collection et tous ses films, pour la navigation dans l'app.
//   GET /api/collection?key=avengers      (saga regroupée)
//   GET /api/collection?key=86311          (collection TMDB par son id)
export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const key = String(searchParams.get("key") || "").slice(0, 80);
  if (!key) return NextResponse.json({ error: "collection manquante" }, { status: 400 });

  const collection = await getCollection(key);
  if (!collection) return NextResponse.json({ error: "collection introuvable" }, { status: 404 });
  return NextResponse.json(
    { collection },
    { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" } }
  );
}
