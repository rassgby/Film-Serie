import { NextResponse } from "next/server";
import { getSportsGuide } from "../../../../lib/sportsGuide";

// Proxy serveur pour les scores en direct & guides TV officiels :
// ESPN public (sans clé) + Sportmonks v3 / TheSportsDB (optionnels via .env.local).
//   GET /api/sports/guide[?date=YYYY-MM-DD&country=France]
export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const date = searchParams.get("date") || "";
  const country = searchParams.has("country") ? searchParams.get("country") || "" : undefined;

  const data = await getSportsGuide({ date, country });
  return NextResponse.json(data, {
    status: 200,
    headers: {
      "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120",
    },
  });
}
