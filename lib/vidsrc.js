/**
 * VidSrc Embed Helper (https://vidsrc.to)
 * Universal fallback provider mapping TMDB IDs to working embeds for movies & series.
 */
export const VIDSRC_HOST = "https://vidsrc.to";

/**
 * Les lecteurs de secours n'ont que la VO : on leur demande toujours des sous-titres français
 * par défaut (paramètre `ds_lang`, ignoré sans erreur par ceux qui ne le gèrent pas), y compris
 * quand la VF était demandée, pour ne jamais lire de VO sans sous-titres.
 */
function withFrenchSubs(url) {
  return `${url}${url.includes("?") ? "&" : "?"}ds_lang=fr`;
}

export function buildVidSrcUrl({ type, tmdbId, season = 1, episode = 1 } = {}) {
  if (type === "tv") {
    return withFrenchSubs(`${VIDSRC_HOST}/embed/tv/${tmdbId}/${season}/${episode}`);
  }
  return withFrenchSubs(`${VIDSRC_HOST}/embed/movie/${tmdbId}`);
}

/**
 * Lecteurs de secours proposés dans le player (frembed reste le lecteur principal : VF/VOSTFR).
 * Chaque entrée construit l'URL d'embed à partir de l'id TMDB.
 * subtitlesFr : le lecteur sait afficher des sous-titres français (→ VOSTFR possible). Aucun n'a de VF.
 */
export const ALT_PLAYERS = [
  { id: "vidsrc", label: "Lecteur 2", subtitlesFr: true, build: (o) => buildVidSrcUrl(o) },
  {
    id: "vidsrcxyz",
    label: "Lecteur 3",
    subtitlesFr: true,
    build: ({ type, tmdbId, season = 1, episode = 1 }) =>
      withFrenchSubs(
        type === "tv"
          ? `https://vidsrc.xyz/embed/tv/${tmdbId}/${season}-${episode}`
          : `https://vidsrc.xyz/embed/movie/${tmdbId}`
      ),
  },
  {
    id: "2embed",
    label: "Lecteur 4",
    subtitlesFr: false,
    build: ({ type, tmdbId, season = 1, episode = 1 }) =>
      type === "tv"
        ? `https://www.2embed.cc/embedtv/${tmdbId}&s=${season}&e=${episode}`
        : `https://www.2embed.cc/embed/${tmdbId}`,
  },
  {
    // vidsrc.buzz : ne répond qu'en iframe NON sandboxée (sinon « Sandbox is not allowed »).
    // Sous-titres multilingues choisis dans le menu du lecteur.
    id: "vidsrcbuzz",
    label: "Lecteur 5",
    subtitlesFr: true,
    build: ({ type, tmdbId, season = 1, episode = 1 }) =>
      withFrenchSubs(
        type === "tv"
          ? `https://vidsrc.buzz/embed/tv/${tmdbId}/${season}/${episode}`
          : `https://vidsrc.buzz/embed/movie/${tmdbId}`
      ),
  },
];
