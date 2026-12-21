/**
 * VidSrc Embed Helper (https://vidsrc.to)
 * Universal fallback provider mapping TMDB IDs to working embeds for movies & series.
 */
export const VIDSRC_HOST = "https://vidsrc.to";

/**
 * Les lecteurs de secours n'ont que la VO. Pour la VOSTFR on leur demande des sous-titres
 * français par défaut (paramètre `ds_lang`, ignoré sans erreur par ceux qui ne le gèrent pas).
 */
function withSubLang(url, lang) {
  return lang === "vostfr" ? `${url}${url.includes("?") ? "&" : "?"}ds_lang=fr` : url;
}

export function buildVidSrcUrl({ type, tmdbId, season = 1, episode = 1, lang } = {}) {
  if (type === "tv") {
    return withSubLang(`${VIDSRC_HOST}/embed/tv/${tmdbId}/${season}/${episode}`, lang);
  }
  return withSubLang(`${VIDSRC_HOST}/embed/movie/${tmdbId}`, lang);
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
    build: ({ type, tmdbId, season = 1, episode = 1, lang }) =>
      withSubLang(
        type === "tv"
          ? `https://vidsrc.xyz/embed/tv/${tmdbId}/${season}-${episode}`
          : `https://vidsrc.xyz/embed/movie/${tmdbId}`,
        lang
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
];
