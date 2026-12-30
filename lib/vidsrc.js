/**
 * Serveurs de secours du lecteur (frembed reste le serveur principal : seul à avoir la VF).
 * Chaque entrée construit l'adresse d'intégration à partir de l'id TMDB, pour un film ou un
 * épisode de série. Les serveurs sont proposés dans cet ordre, sous le lecteur.
 */
export const VIDSRC_HOST = "https://vidsrc.to";

/**
 * Les serveurs de la famille VidSrc acceptent une langue de sous-titres par défaut (`ds_lang`,
 * ignoré sans erreur par ceux qui ne le gèrent pas) : on demande toujours le français, y compris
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

// Adresses « /movie/{id} » et « /tv/{id}/{saison}/{épisode} » sur un même préfixe.
const simple = (base) => ({ type, tmdbId, season = 1, episode = 1 }) =>
  type === "tv" ? `${base}/tv/${tmdbId}/${season}/${episode}` : `${base}/movie/${tmdbId}`;

/**
 * subtitles :
 *   "fr"   — sous-titres français affichés d'office (→ VOSTFR sans rien faire)
 *   "menu" — sous-titres à choisir dans le menu du lecteur (le français y est souvent proposé)
 *   false  — VO sans sous-titres français
 * fallback : serveur ouvert automatiquement quand frembed n'a pas la langue demandée.
 */
export const ALT_PLAYERS = [
  { id: "vidlink", name: "VidLink Pro", subtitles: "menu", build: simple("https://vidlink.pro") },
  { id: "vidup", name: "Vidup", subtitles: "menu", build: simple("https://vidup.to") },
  { id: "vidfast", name: "VidFast", subtitles: "menu", build: simple("https://vidfast.vc") },
  {
    id: "cinemaos",
    name: "CinemaOS",
    subtitles: "menu",
    build: ({ type, tmdbId, season = 1, episode = 1 }) =>
      type === "tv"
        ? `https://cinemaos.tech/player/${tmdbId}/${season}/${episode}`
        : `https://cinemaos.tech/player/${tmdbId}`,
  },
  { id: "cinezo", name: "Cinezo Live", subtitles: "menu", build: simple("https://player.cinezo.live/embed") },
  { id: "helium", name: "Helium Multi-Lang", subtitles: "menu", build: simple("https://111movies.net") },
  { id: "vidsrc", name: "VidSrc TO VIP", subtitles: "fr", fallback: true, build: (o) => buildVidSrcUrl(o) },
  {
    id: "vidsrcxyz",
    name: "VidSrc XYZ",
    subtitles: "fr",
    build: ({ type, tmdbId, season = 1, episode = 1 }) =>
      withFrenchSubs(
        type === "tv"
          ? `https://vidsrc.xyz/embed/tv/${tmdbId}/${season}-${episode}`
          : `https://vidsrc.xyz/embed/movie/${tmdbId}`
      ),
  },
  {
    // vidsrc.buzz : ne répond qu'en iframe NON sandboxée (sinon « Sandbox is not allowed »).
    id: "vidsrcbuzz",
    name: "VidSrc Buzz",
    subtitles: "fr",
    build: ({ type, tmdbId, season = 1, episode = 1 }) =>
      withFrenchSubs(
        type === "tv"
          ? `https://vidsrc.buzz/embed/tv/${tmdbId}/${season}/${episode}`
          : `https://vidsrc.buzz/embed/movie/${tmdbId}`
      ),
  },
  {
    id: "2embed",
    name: "2Embed",
    subtitles: false,
    build: ({ type, tmdbId, season = 1, episode = 1 }) =>
      type === "tv"
        ? `https://www.2embed.cc/embedtv/${tmdbId}&s=${season}&e=${episode}`
        : `https://www.2embed.cc/embed/${tmdbId}`,
  },
];

/** Serveur de secours ouvert d'office : VO avec sous-titres français affichés. */
export const FALLBACK_PLAYER = ALT_PLAYERS.find((p) => p.fallback) || ALT_PLAYERS[0];
