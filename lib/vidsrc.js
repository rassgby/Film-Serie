/**
 * Serveurs de secours du lecteur (frembed reste le serveur principal : seul à avoir VF et VOSTFR
 * garanties). Chaque entrée construit l'adresse d'intégration à partir de l'id TMDB, pour un film
 * ou un épisode de série. Les serveurs sont proposés dans cet ordre, sous le lecteur.
 *
 * Tous sont en VO. Aucun n'affiche plus d'office les sous-titres français (vidsrc.to ignore
 * désormais ds_lang, vidsrc.xyz a disparu) : on ne promet donc que des sous-titres à choisir dans
 * leur menu (CC).
 */
export const VIDSRC_HOST = "https://vidsrc.to";

/**
 * Langue de sous-titres par défaut (`ds_lang`) des serveurs de la famille VidSrc : demandée au cas
 * où, mais plus respectée de façon sûre (on ne la promet pas à l'utilisateur).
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
 *   "menu" — sous-titres à choisir dans le menu du lecteur (le français y est souvent proposé)
 *   false  — VO sans sous-titres français
 * fallback : serveur ouvert automatiquement quand frembed n'a pas la langue demandée (VidLink :
 * le plus fiable à l'essai, avec un menu de sous-titres multilingue).
 */
export const ALT_PLAYERS = [
  { id: "vidlink", name: "VidLink Pro", subtitles: "menu", fallback: true, build: simple("https://vidlink.pro") },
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
  { id: "vidsrc", name: "VidSrc TO VIP", subtitles: "menu", build: (o) => buildVidSrcUrl(o) },
  { id: "vidbolt", name: "VidBolt", subtitles: "menu", build: simple("https://vidbolt.xyz") },
  {
    id: "vidsrcsh",
    name: "VidSrc",
    subtitles: "menu",
    build: ({ type, tmdbId, season = 1, episode = 1 }) =>
      type === "tv"
        ? `https://vidsrc.sh/embed/tv?tmdb=${tmdbId}&season=${season}&episode=${episode}`
        : `https://vidsrc.sh/embed/movie?tmdb=${tmdbId}`,
  },
  {
    id: "multiembed",
    name: "MultiEmbed",
    subtitles: "menu",
    build: ({ type, tmdbId, season = 1, episode = 1 }) =>
      type === "tv"
        ? `https://multiembed.mov/?video_id=${tmdbId}&tmdb=1&s=${season}&e=${episode}`
        : `https://multiembed.mov/?video_id=${tmdbId}&tmdb=1`,
  },
  { id: "vidcore", name: "VidCore", subtitles: "menu", build: simple("https://vidcore.org/embed") },
  { id: "vidnest", name: "VidNest", subtitles: "menu", build: simple("https://vidnest.pro") },
  {
    // Animés seulement : Videasy attend l'id AniList (et non TMDB), trouvé par /api/anime-id.
    // Une saison TMDB peut couvrir plusieurs fiches AniList (parts) : on prend celle de l'épisode.
    id: "videasy",
    name: "Videasy Anime",
    subtitles: "menu",
    animeOnly: true,
    build: ({ type, episode = 1, anilist }) => {
      const parts = anilist?.parts || [];
      const part = [...parts].reverse().find((p) => p.first <= episode) || parts[0];
      if (!part) return null;
      return type === "tv"
        ? `https://player.videasy.net/anime/${part.id}/${episode - part.first + 1 + (part.skip || 0)}`
        : `https://player.videasy.net/anime/${part.id}`;
    },
  },
  {
    // vidsrc.buzz : ne répond qu'en iframe NON sandboxée (sinon « Sandbox is not allowed »).
    id: "vidsrcbuzz",
    name: "VidSrc Buzz",
    subtitles: "menu",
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

/** Serveur de secours ouvert d'office quand frembed n'a pas la langue demandée. */
export const FALLBACK_PLAYER = ALT_PLAYERS.find((p) => p.fallback) || ALT_PLAYERS[0];
