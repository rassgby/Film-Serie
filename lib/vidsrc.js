/**
 * VidSrc Embed Helper (https://vidsrc.to)
 * Universal fallback provider mapping TMDB IDs to working embeds for movies & series.
 */
export const VIDSRC_HOST = "https://vidsrc.to";

export function buildVidSrcUrl({ type, tmdbId, season = 1, episode = 1 } = {}) {
  if (type === "tv") {
    return `${VIDSRC_HOST}/embed/tv/${tmdbId}/${season}/${episode}`;
  }
  return `${VIDSRC_HOST}/embed/movie/${tmdbId}`;
}

/**
 * Lecteurs de secours proposés dans le player (Vidzy reste le lecteur principal : VF/VOSTFR).
 * Chaque entrée construit l'URL d'embed à partir de l'id TMDB.
 */
export const ALT_PLAYERS = [
  { id: "vidsrc", label: "Lecteur 2", build: (o) => buildVidSrcUrl(o) },
  {
    id: "vidsrcxyz",
    label: "Lecteur 3",
    build: ({ type, tmdbId, season = 1, episode = 1 }) =>
      type === "tv"
        ? `https://vidsrc.xyz/embed/tv/${tmdbId}/${season}-${episode}`
        : `https://vidsrc.xyz/embed/movie/${tmdbId}`,
  },
  {
    id: "2embed",
    label: "Lecteur 4",
    build: ({ type, tmdbId, season = 1, episode = 1 }) =>
      type === "tv"
        ? `https://www.2embed.cc/embedtv/${tmdbId}&s=${season}&e=${episode}`
        : `https://www.2embed.cc/embed/${tmdbId}`,
  },
];
