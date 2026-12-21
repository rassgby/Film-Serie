// Shared TMDB client. Vidzy tells us *what's playable* (title/poster/languages/embed) but not
// genres, exact dates, or popularity — those come straight from TMDB so genre rows and
// "recent & trending" sorting are based on real data instead of curated guesses.
export const TMDB_KEY = "04c35731a5ee918f014970082a0088b1";
export const TMDB_HOST = "https://api.themoviedb.org/3";

/**
 * Full details for one title (genres, release/air dates, popularity...).
 * Never throws — a failed lookup just means no genres/dates for that item.
 */
export async function fetchTmdbDetails(tmdbId, type) {
  try {
    const res = await fetch(
      `${TMDB_HOST}/${type === "tv" ? "tv" : "movie"}/${tmdbId}?api_key=${TMDB_KEY}&language=fr-FR`,
      { next: { revalidate: 3600 } }
    );
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

/**
 * Ordered TMDB ids from a list endpoint (trending, now_playing, on_the_air...).
 * Never throws — a failure just yields an empty list so the static catalog still works.
 */
export async function fetchTmdbIdList(path, params = "") {
  try {
    const res = await fetch(
      `${TMDB_HOST}/${path}?api_key=${TMDB_KEY}&language=fr-FR${params}`,
      { next: { revalidate: 3600 } }
    );
    if (!res.ok) return [];
    const data = await res.json();
    return (data.results || []).map((r) => r.id);
  } catch {
    return [];
  }
}
