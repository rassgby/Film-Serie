import { NextResponse } from "next/server";
import { getSportsSchedule } from "../../../lib/sports";

// Proxy serveur pour le programme Live Sport (AuraSports) :
// normalise les données, trie les matchs (En direct d'abord) et met en cache 60 s.
//   GET /api/sports
export async function GET() {
  const data = await getSportsSchedule();
  return NextResponse.json(data, {
    status: data.ok ? 200 : 502,
    headers: {
      "Cache-Control": data.ok ? "public, s-maxage=60, stale-while-revalidate=120" : "no-store",
    },
  });
}
