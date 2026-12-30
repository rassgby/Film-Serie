// Adresses du site : une URL lisible pour chaque page, utilisée côté serveur (page Next) et
// côté navigateur (navigation, bouton Retour, liens ouvrables dans un nouvel onglet).
//
//   /                                   accueil
//   /films  /series  /animes            catalogue par catégorie   (?q=…&genre=…)
//   /recherche                          tout le catalogue         (?q=…&genre=…)
//   /ma-liste                           ma liste
//   /collections                        toutes les sagas (Marvel, Avengers, Harry Potter…)
//   /collection/avengers                une saga et tous ses films (ou /collection/86311-… : id TMDB)
//   /sport                              live sport              (?q=…&league=…)
//   /film/550-fight-club                fiche film
//   /serie/1399-game-of-thrones         fiche série
//   /regarder/film/550-fight-club       lecteur film
//   /regarder/serie/1399-…/1/3          lecteur série (saison 1, épisode 3)
//   /regarder/sport/espn-401879202      lecteur match en direct
//
// Seul l'identifiant TMDB en tête de segment compte : le texte après est décoratif.

export const CATEGORY_PATHS = {
  Tout: "/recherche",
  Films: "/films",
  Séries: "/series",
  Animés: "/animes",
};

const PATH_CATEGORIES = {
  recherche: "Tout",
  films: "Films",
  series: "Séries",
  animes: "Animés",
};

export function slugify(text = "") {
  return String(text)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
}

function idSegment(item) {
  const slug = slugify(item.title);
  return slug ? `${item.id}-${slug}` : String(item.id);
}

const kindSegment = (item) => (item.type === "tv" ? "serie" : "film");

export function titlePath(item, lang) {
  const base = `/${kindSegment(item)}/${idSegment(item)}`;
  return lang === "vf" || lang === "vostfr" ? `${base}?lang=${lang}` : base;
}

export function playerPath(item, season = 1, episode = 1, lang) {
  const base = `/regarder/${kindSegment(item)}/${idSegment(item)}`;
  const path = item.type === "tv" ? `${base}/${season}/${episode}` : base;
  return lang === "vf" || lang === "vostfr" ? `${path}?lang=${lang}` : path;
}

export function searchPath(category = "Tout", query = "", genre = "Tous") {
  const params = new URLSearchParams();
  if (query.trim()) params.set("q", query.trim());
  if (genre && genre !== "Tous") params.set("genre", genre);
  const qs = params.toString();
  return `${CATEGORY_PATHS[category] || CATEGORY_PATHS.Tout}${qs ? `?${qs}` : ""}`;
}

export function sportPath(league = "all", query = "") {
  const params = new URLSearchParams();
  if (query.trim()) params.set("q", query.trim());
  if (league && league !== "all") params.set("league", league);
  const qs = params.toString();
  return `/sport${qs ? `?${qs}` : ""}`;
}

export function collectionPath(collection) {
  const key = typeof collection === "string" ? collection : collection?.slug;
  return key ? `/collection/${key}` : "/collections";
}

export function sportPlayerPath(matchId) {
  return `/regarder/sport/${encodeURIComponent(matchId)}`;
}

/** Adresse de l'état courant de l'application. */
export function pathFor({ route, item, season, episode, category, query, genre, league, sportQuery, matchId, lang, collection }) {
  if (route === "watchlist") return "/ma-liste";
  if (route === "collections") return "/collections";
  if (route === "collection" && collection) return collectionPath(collection);
  if (route === "sports") return sportPath(league, sportQuery);
  if (route === "sportPlayer" && matchId) return sportPlayerPath(matchId);
  if (route === "search") return searchPath(category, query, genre);
  if (route === "detail" && item) return titlePath(item, lang);
  if (route === "player" && item) return playerPath(item, season, episode, lang);
  return "/";
}

const leadingId = (segment) => {
  const m = /^(\d+)(?:-|$)/.exec(segment || "");
  return m ? Number(m[1]) : null;
};
const wholeInt = (segment) => (/^\d+$/.test(segment || "") ? Number(segment) : null);

/**
 * Adresse → page. `segments` : le chemin découpé (["serie", "1399-game-of-thrones"]) ;
 * `params` : URLSearchParams ou objet { q, genre }. Renvoie null pour une adresse inconnue.
 */
export function parseRoute(segments = [], params = {}) {
  const get = (k) => {
    const v = typeof params.get === "function" ? params.get(k) : params[k];
    return Array.isArray(v) ? v[0] : v;
  };
  const [a, b, c, d, e] = segments;
  const n = segments.length;

  if (n === 0) return { route: "home" };

  if (n === 1 && PATH_CATEGORIES[a]) {
    return { route: "search", category: PATH_CATEGORIES[a], query: get("q") || "", genre: get("genre") || "Tous" };
  }

  if (n === 1 && a === "ma-liste") return { route: "watchlist" };

  if (n === 1 && a === "collections") return { route: "collections" };

  if (n === 2 && a === "collection" && /^[a-z0-9-]{1,80}$/.test(b || "")) return { route: "collection", collection: b };

  if (n === 1 && a === "sport") {
    return { route: "sports", league: get("league") || "all", query: get("q") || "" };
  }

  const rawLang = String(get("lang") || "").toLowerCase();
  const parsedLang = rawLang === "vf" || rawLang === "vostfr" ? rawLang : undefined;

  if (n === 2 && (a === "film" || a === "serie")) {
    const id = leadingId(b);
    return id ? { route: "detail", type: a === "serie" ? "tv" : "movie", id, lang: parsedLang } : null;
  }

  if (a === "regarder") {
    if (b === "sport" && n === 3 && c) {
      return { route: "sportPlayer", matchId: c };
    }
    const id = leadingId(c);
    if (!id) return null;
    if (b === "film" && n === 3) return { route: "player", type: "movie", id, lang: parsedLang };
    if (b === "serie" && n === 3) return { route: "player", type: "tv", id, lang: parsedLang };
    if (b === "serie" && n === 5) {
      const season = wholeInt(d);
      const episode = wholeInt(e);
      if (season == null || episode == null) return null;
      return { route: "player", type: "tv", id, season, episode, lang: parsedLang };
    }
  }

  return null;
}

/** Route lue depuis l'adresse actuelle du navigateur. */
export function parseLocation(loc = window.location) {
  const segments = loc.pathname.split("/").filter(Boolean).map((s) => decodeURIComponent(s));
  return parseRoute(segments, new URLSearchParams(loc.search));
}

/** Clic simple (sans Cmd/Ctrl/Maj ni clic molette) : on navigue dans l'app au lieu d'ouvrir un onglet. */
export function isPlainClick(e) {
  return !(e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey);
}
