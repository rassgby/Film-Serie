"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Header from "./Header";
import HomeView from "./HomeView";
import DetailView from "./DetailView";
import SearchView from "./SearchView";
import WatchlistView from "./WatchlistView";
import PlayerView from "./PlayerView";
import SportsView from "./SportsView";
import SportPlayerView from "./SportPlayerView";
import { CollectionView, CollectionsView } from "./CollectionViews";
import { interleaveByCategory } from "../lib/collectionCategories";
import { ACCENTS, themeVars } from "../lib/data";
import { nextEpisodeOf } from "../lib/episodes";
import { hasLanguage, normalizeLang } from "../lib/lang";
import { parseLocation, pathFor } from "../lib/routes";
import { fetchSportsScheduleClient } from "../lib/sports";

export const CATEGORIES = ["Tout", "Films", "Séries", "Animés"];

function metaLine(t) {
  const kind = t.isAnime ? "Animé" : t.type === "tv" ? "Série" : "Film";
  return `${t.year || ""}${t.year ? " · " : ""}${kind}`;
}

function firstEpisode(item) {
  // Saison 0 = épisodes spéciaux : on démarre par la première vraie saison quand elle existe
  const s = item?.seasons?.find((x) => x.season > 0 && x.episodes?.length) || item?.seasons?.[0];
  if (!s) return { season: 1, episode: 1 };
  return { season: s.season, episode: s.episodes[0] ?? 1 };
}

const SECTION_TITLES = { Tout: "Rechercher", Films: "Films", Séries: "Séries", Animés: "Animés" };
const SITE_TITLE = "SMRGSTREAM";

// Historique du navigateur : lumaIdx compte les pages ouvertes dans l'app, pour savoir si
// « Retour » peut revenir en arrière ou doit ouvrir la fiche (lien ouvert directement).
const historyIdx = () => window.history.state?.lumaIdx || 0;

// Données gardées dans le navigateur
const STORE = {
  list: "luma_watchlist", // [id]
  history: "luma_history", // [{ id, season, episode, timestamp }] — dernier épisode lancé par titre
  watched: "luma_watched", // { [id série]: ["1:1", "1:2", …] } — épisodes déjà lancés
  items: "luma_items", // { [id]: fiche minimale } — titres hors catalogue (recherche, recommandations)
  lang: "luma_lang", // "vf" | "vostfr" — préférence de langue globale
};

function readStore(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return value ?? fallback;
  } catch {
    return fallback;
  }
}

function writeStore(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

// Fiche minimale d'un titre, assez pour l'afficher dans « Ma liste » ou « Reprendre »
// après un rechargement (les épisodes d'une série sont rechargés à l'ouverture).
function snapshot(item) {
  const { id, tmdbId, type, title, year, poster, backdrop, logo, isAnime, genres, overview, rating, provider, playable, languages, bg } = item;
  return { id, tmdbId, type, title, year, poster, backdrop, logo, isAnime, genres, overview, rating, provider, playable, languages, bg, seasons: type === "tv" ? [] : null };
}

function pushUrl(url, replace = false) {
  if (url === window.location.pathname + window.location.search) return;
  if (replace) window.history.replaceState({ lumaIdx: historyIdx() }, "", url);
  else window.history.pushState({ lumaIdx: historyIdx() + 1 }, "", url);
}

export default function LumaApp({
  mode = "dark",
  theme = "sky",
  catalog = [],
  initialRoute = { route: "home" },
  initialItem = null,
  initialSports = null,
  collections = [],
  initialCollection = null,
}) {
  const rootRef = useRef(null);
  const accent = ACCENTS[theme] || ACCENTS.sky;

  // État de départ lu dans l'adresse (voir lib/routes.js et app/[[...slug]]/page.js)
  const initialSel = initialItem || catalog.find((t) => t.id === initialRoute.id) || null;
  const initialEp =
    initialSel?.type === "tv"
      ? initialRoute.season != null
        ? { season: initialRoute.season, episode: initialRoute.episode }
        : firstEpisode(initialSel)
      : { season: 1, episode: 1 };

  const [route, setRoute] = useState(initialRoute.route); // home | detail | search | watchlist | player | sports | sportPlayer | collections | collection
  const [selectedId, setSelectedId] = useState(initialSel?.id ?? catalog[0]?.id ?? null);
  const [season, setSeason] = useState(initialEp.season);
  const [episode, setEpisode] = useState(initialEp.episode);
  const [query, setQuery] = useState(initialRoute.route === "search" ? initialRoute.query || "" : "");
  const [category, setCategory] = useState(initialRoute.category || "Tout");
  const [genre, setGenre] = useState(initialRoute.genre || "Tous");
  const [lang, setLang] = useState(() => normalizeLang(initialRoute.lang) || "vf");
  const [langFilter, setLangFilter] = useState("all"); // all | vf | vostfr
  // Teinte de l'image plein écran de l'accueil ou de la fiche : l'en-tête s'y accorde.
  const [heroTone, setHeroTone] = useState("dark");

  const changeLang = (next) => {
    const normalized = normalizeLang(next);
    if (!normalized) return;
    setLang(normalized);
    writeStore(STORE.lang, normalized);
  };

  const changeLangFilter = (next) => {
    setLangFilter(next);
    if (next === "vf" || next === "vostfr") {
      changeLang(next);
    }
  };

  // Live Sport (API AuraSports via /api/sports + repli direct navigateur si l'IP serveur est bloquée)
  const [sportsData, setSportsData] = useState(() =>
    initialSports?.ok
      ? { ...initialSports, loaded: true }
      : { matches: [], categories: [], liveCount: 0, fetchedAt: null, ok: true, loaded: false }
  );
  const [sportsLoading, setSportsLoading] = useState(
    () => !initialSports?.ok && (initialRoute.route === "sports" || initialRoute.route === "sportPlayer")
  );
  const [sportLeague, setSportLeague] = useState(initialRoute.route === "sports" ? initialRoute.league || "all" : "all");
  const [sportQuery, setSportQuery] = useState(initialRoute.route === "sports" ? initialRoute.query || "" : "");
  const [selectedMatchId, setSelectedMatchId] = useState(initialRoute.route === "sportPlayer" ? initialRoute.matchId : null);

  // Guide TV & Scores officiels (ESPN sans clé + Sportmonks v3 / TheSportsDB optionnels)
  const [guideData, setGuideData] = useState(null);
  const [guideLoading, setGuideLoading] = useState(false);
  const [guideDate, setGuideDate] = useState("");
  const [guideCountry, setGuideCountry] = useState("France");

  // Ma liste, historique, épisodes vus et fiches mémorisées (voir STORE)
  const [inList, setInList] = useState(() => new Set());
  const [history, setHistory] = useState([]);
  const [watched, setWatched] = useState({});
  const [savedItems, setSavedItems] = useState(() => new Map());

  useEffect(() => {
    const list = readStore(STORE.list, []);
    if (Array.isArray(list)) setInList(new Set(list));

    const hist = readStore(STORE.history, []);
    if (Array.isArray(hist)) {
      setHistory(hist.filter((h) => h && h.id != null));
      // Fiche de série ouverte par son adresse : on se place sur le dernier épisode lancé.
      const h = initialRoute.route === "detail" && initialSel?.type === "tv" ? hist.find((x) => x?.id === initialSel.id) : null;
      if (h) {
        setSeason(h.season);
        setEpisode(h.episode);
      }
    }

    const w = readStore(STORE.watched, {});
    if (w && typeof w === "object" && !Array.isArray(w)) setWatched(w);

    const items = readStore(STORE.items, {});
    if (items && typeof items === "object") {
      setSavedItems(new Map(Object.values(items).filter((it) => it?.id != null).map((it) => [it.id, it])));
    }

    if (!initialRoute.lang) {
      const savedLang = normalizeLang(readStore(STORE.lang, null));
      if (savedLang) setLang(savedLang);
    }
  }, []);

  const catalogIds = useMemo(() => new Set(catalog.map((t) => t.id)), [catalog]);

  // Mémorise un titre hors catalogue pour le retrouver après un rechargement.
  const rememberItem = (item) => {
    if (!item || catalogIds.has(item.id)) return;
    setSavedItems((prev) => {
      const next = new Map(prev).set(item.id, snapshot(item));
      writeStore(STORE.items, Object.fromEntries(next));
      return next;
    });
  };

  const toggleWatchlist = (id, item) => {
    if (!inList.has(id)) rememberItem(byId.get(id) || item);
    setInList((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      writeStore(STORE.list, Array.from(next));
      return next;
    });
  };

  // Lancement d'une lecture : dernier épisode du titre + épisode marqué comme vu.
  const recordPlayback = (id, s = 1, e = 1) => {
    const item = byId.get(id);
    rememberItem(item);
    setHistory((prev) => {
      const next = [{ id, season: s, episode: e, timestamp: Date.now() }, ...prev.filter((h) => h.id !== id)].slice(0, 20);
      writeStore(STORE.history, next);
      return next;
    });
    if (item?.type === "tv") {
      setWatched((prev) => {
        const key = `${s}:${e}`;
        const list = prev[id] || [];
        if (list.includes(key)) return prev;
        const next = { ...prev, [id]: [...list, key] };
        writeStore(STORE.watched, next);
        return next;
      });
    }
  };

  const removeFromHistory = (id) => {
    setHistory((prev) => {
      const next = prev.filter((h) => h.id !== id);
      writeStore(STORE.history, next);
      return next;
    });
  };

  const resumeOf = (id) => history.find((h) => h.id === id) || null;

  // Épisode de départ d'une série : le dernier lancé s'il existe encore, sinon le premier.
  function startEpisode(item) {
    const h = item?.type === "tv" ? resumeOf(item.id) : null;
    const valid = h && (!item.seasons?.length || item.seasons.some((x) => x.season === h.season && x.episodes?.includes(h.episode)));
    return valid ? { season: h.season, episode: h.episode } : firstEpisode(item);
  }

  // Dynamic search state
  const [extraItems, setExtraItems] = useState(() => new Map(initialItem ? [[initialItem.id, initialItem]] : []));

  // Collections (sagas) : la page ouverte et celles déjà chargées (clé d'adresse ou slug → collection).
  const [collectionKey, setCollectionKey] = useState(initialRoute.route === "collection" ? initialRoute.collection : null);
  const [collectionCache, setCollectionCache] = useState(() => {
    const map = new Map();
    if (initialCollection) {
      map.set(initialCollection.slug, initialCollection);
      if (initialRoute.collection) map.set(initialRoute.collection, initialCollection);
    }
    return map;
  });
  const [collectionFailed, setCollectionFailed] = useState(() => new Set());
  const [apiResults, setApiResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    const vars = themeVars(mode, accent);
    const el = rootRef.current;
    if (!el) return;
    Object.entries(vars).forEach(([k, v]) => el.style.setProperty(`--${k}`, v));
    
  }, [mode, accent]);


  // Live API search when typing in search bar
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setApiResults([]);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
        if (res.ok) {
          const data = await res.json();
          const items = data.results || [];
          setApiResults(items);

          // Store available items in extraItems so DetailView can access them
          setExtraItems((prev) => {
            const next = new Map(prev);
            items.forEach((it) => {
              if (it.available) next.set(it.id, it);
            });
            return next;
          });
        }
      } catch (err) {
        console.error("Search API error:", err);
      } finally {
        setIsSearching(false);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [query]);

  const fetchSports = async ({ silent = false } = {}) => {
    if (!silent) setSportsLoading(true);
    try {
      const data = await fetchSportsScheduleClient();
      setSportsData({
        matches: Array.isArray(data.matches) ? data.matches : [],
        categories: Array.isArray(data.categories) ? data.categories : [],
        liveCount: Number(data.liveCount) || 0,
        fetchedAt: data.fetchedAt || Date.now(),
        ok: Boolean(data.ok),
        error: data.error || null,
        loaded: true,
      });
    } catch {
      setSportsData((prev) => ({ ...prev, ok: false, loaded: true }));
    } finally {
      if (!silent) setSportsLoading(false);
    }
  };

  const fetchSportsGuide = async ({ date = guideDate, country = guideCountry } = {}) => {
    setGuideLoading(true);
    try {
      const params = new URLSearchParams();
      if (date) params.set("date", date);
      params.set("country", country || "");
      const res = await fetch(`/api/sports/guide?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setGuideData(data);
      }
    } catch {
      setGuideData((prev) => prev || { configured: false, events: [], channels: [], providers: {}, beinCount: 0, liveCount: 0 });
    } finally {
      setGuideLoading(false);
    }
  };

  useEffect(() => {
    if (!sportsData.loaded) {
      fetchSports({ silent: route !== "sports" && route !== "sportPlayer" });
    }
  }, []);

  useEffect(() => {
    if (route !== "sports") return;
    const id = setInterval(() => fetchSports({ silent: true }), 60000);
    return () => clearInterval(id);
  }, [route]);

  const byId = useMemo(() => {
    const map = new Map(catalog.map((t) => [t.id, t]));
    savedItems.forEach((val, key) => {
      if (!map.has(key)) map.set(key, val);
    });
    extraItems.forEach((val, key) => map.set(key, val));
    return map;
  }, [catalog, savedItems, extraItems]);

  const sel = byId.get(selectedId) || catalog[0] || null;

  // Boutons Précédent / Suivant du navigateur : on relit l'adresse et on affiche la page voulue.
  const navRef = useRef();
  navRef.current = { byId, selectedId, season, episode, startEpisode };
  useEffect(() => {
    const onPop = () => {
      const r = parseLocation();
      const item = r?.id != null ? navRef.current.byId.get(r.id) : null;
      // Adresse inconnue ou titre absent de la mémoire de l'app : le serveur s'en charge.
      if (!r || (r.id != null && !item)) {
        window.location.reload();
        return;
      }
      if (r.route === "search") {
        setCategory(r.category);
        setQuery(r.query || "");
        setGenre(r.genre || "Tous");
      }
      if (r.route === "sports") {
        setSportLeague(r.league || "all");
        setSportQuery(r.query || "");
      }
      if (r.route === "sportPlayer") {
        setSelectedMatchId(r.matchId);
      }
      if (r.route === "collection") {
        setCollectionKey(r.collection);
      }
      if (r.lang) {
        const normalized = normalizeLang(r.lang);
        if (normalized) setLang(normalized);
      }
      if (item) {
        if (item.type === "tv") {
          const ep = r.season != null ? r : r.id !== navRef.current.selectedId ? navRef.current.startEpisode(item) : null;
          if (ep) {
            setSeason(ep.season);
            setEpisode(ep.episode);
          }
        }
        setSelectedId(r.id);
      }
      setRoute(r.route);
      window.scrollTo(0, 0);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // Titre ouvert depuis la recherche ou les recommandations : on charge la fiche complète
  // (/api/title) dès l'ouverture pour obtenir les saisons/épisodes et les langues VF/VOSTFR frembed.
  const [loadingEpisodesId, setLoadingEpisodesId] = useState(null);
  const episodesRequested = useRef(new Set());
  const needsEpisodes = sel?.type === "tv" && !sel.seasons?.length && (route === "detail" || route === "player");
  // Langues inconnues (fiche venue des recommandations ou restaurée de « Ma liste ») : pour une
  // série il faut la version de chaque épisode (episodeLangs), pour un film la liste languages.
  const needsLangInfo =
    Boolean(sel?.id) &&
    (sel.type === "tv" ? !sel.episodeLangs : !Array.isArray(sel.languages) || (sel.provider === "vidsrc" && sel.languages.length === 0)) &&
    (route === "detail" || route === "player");

  useEffect(() => {
    if ((!needsEpisodes && !needsLangInfo) || episodesRequested.current.has(sel.id)) return;
    const base = sel;
    episodesRequested.current.add(base.id);
    if (needsEpisodes) setLoadingEpisodesId(base.id);

    fetch(`/api/title?id=${base.id}&type=${base.type}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const full = data?.item;
        if (!full) {
          episodesRequested.current.delete(base.id); // nouvel essai à la prochaine ouverture
          return;
        }
        // On garde ce que la recherche avait déjà affiché, on complète le reste.
        setExtraItems((prev) =>
          new Map(prev).set(base.id, {
            ...base,
            seasons: full.seasons?.length ? full.seasons : base.seasons,
            provider: full.provider,
            languages: full.languages,
            episodeLangs: full.episodeLangs,
            backdrop: base.backdrop || full.backdrop,
            overview: base.overview || full.overview,
            rating: base.rating ?? full.rating,
            genres: base.genres?.length ? base.genres : full.genres,
          })
        );
        // L'épisode retenu par défaut (S1 · E1) n'existe pas forcément : on prend le premier.
        if (base.type === "tv" && full.seasons?.length) {
          const { selectedId: currentId, season: s, episode: e } = navRef.current;
          const exists = full.seasons.some((x) => x.season === s && x.episodes?.includes(e));
          if (currentId === base.id && !exists) {
            const first = navRef.current.startEpisode(full);
            setSeason(first.season);
            setEpisode(first.episode);
          }
        }
      })
      .catch(() => episodesRequested.current.delete(base.id))
      .finally(() => setLoadingEpisodesId((cur) => (cur === base.id ? null : cur)));
  }, [needsEpisodes, needsLangInfo, sel]);

  // Collection ouverte : chargée une fois (/api/collection), puis gardée en mémoire. En attendant,
  // le résumé de l'index (nom, image, nombre de films) s'affiche déjà.
  const collectionSummary = useMemo(
    () => (collectionKey ? collections.find((c) => c.slug === collectionKey) || null : null),
    [collections, collectionKey]
  );
  const loadedCollection = collectionKey ? collectionCache.get(collectionKey) || null : null;
  const currentCollection = useMemo(() => {
    // Le résumé de l'index apporte la catégorie (absente d'une saga ouverte par son id TMDB).
    const c = loadedCollection ? { ...collectionSummary, ...loadedCollection } : collectionSummary;
    if (!c) return null;
    // Un film déjà au catalogue garde ses infos complètes (langues VF/VOSTFR, logo).
    const parts = (c.parts || []).map((p) => {
      const full = byId.get(p.id) ? { ...p, ...byId.get(p.id) } : p;
      return { ...full, metaLine: metaLine(full) };
    });
    return { ...c, parts };
  }, [loadedCollection, collectionSummary, byId]);

  useEffect(() => {
    if (route !== "collection" || !collectionKey || collectionCache.has(collectionKey) || collectionFailed.has(collectionKey)) return;
    let cancelled = false;
    fetch(`/api/collection?key=${encodeURIComponent(collectionKey)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return;
        const c = data?.collection;
        if (!c) {
          setCollectionFailed((prev) => new Set(prev).add(collectionKey));
          return;
        }
        setCollectionCache((prev) => new Map(prev).set(collectionKey, c).set(c.slug, c));
      })
      .catch(() => !cancelled && setCollectionFailed((prev) => new Set(prev).add(collectionKey)));
    return () => {
      cancelled = true;
    };
  }, [route, collectionKey, collectionCache, collectionFailed]);

  // L'adresse suit l'état sans créer d'entrée d'historique : frappe dans la recherche, genre,
  // épisode suivant, langue choisie, filtres sport et adresse canonique (/film/550 → /film/550-fight-club).
  useEffect(() => {
    pushUrl(
      pathFor({
        route,
        item: sel,
        season,
        episode,
        category,
        query,
        genre,
        league: sportLeague,
        sportQuery,
        matchId: selectedMatchId,
        lang: route === "detail" || route === "player" ? lang : undefined,
        collection: loadedCollection?.slug || collectionKey,
      }),
      true
    );
  }, [route, sel, season, episode, category, query, genre, sportLeague, sportQuery, selectedMatchId, lang, loadedCollection, collectionKey]);

  const selectedMatch = useMemo(
    () => (selectedMatchId ? sportsData.matches.find((m) => m.id === selectedMatchId) || null : null),
    [sportsData.matches, selectedMatchId]
  );

  // Titre de l'onglet
  useEffect(() => {
    let title = `${SITE_TITLE} — Films, séries et direct`;
    if (route === "sportPlayer") {
      title = `${selectedMatch ? `${selectedMatch.title} — ` : ""}Direct — ${SITE_TITLE}`;
    } else if (route === "sports") {
      title = `Direct — ${SITE_TITLE}`;
    } else if ((route === "detail" || route === "player") && sel) {
      title = `${sel.title}${sel.year ? ` (${sel.year})` : ""} — ${SITE_TITLE}`;
    } else if (route === "search") {
      title = `${SECTION_TITLES[category] || "Rechercher"} — ${SITE_TITLE}`;
    } else if (route === "watchlist") {
      title = `Ma liste — ${SITE_TITLE}`;
    } else if (route === "collections") {
      title = `Collections — ${SITE_TITLE}`;
    } else if (route === "collection" && currentCollection) {
      title = `${currentCollection.name} — Collection — ${SITE_TITLE}`;
    }
    document.title = title;
  }, [route, sel, category, selectedMatch, currentCollection]);

  // Change de page et ajoute l'adresse à l'historique du navigateur.
  // opts : season / episode / category / genre à appliquer, replace pour ne pas empiler.
  function go(nextRoute, id, itemObj, opts = {}) {
    if (itemObj && !byId.has(itemObj.id)) {
      setExtraItems((prev) => new Map(prev).set(itemObj.id, itemObj));
    }

    const targetId = id ?? itemObj?.id ?? selectedId;
    const item = itemObj || byId.get(targetId) || sel;
    let s = season;
    let e = episode;
    if (targetId !== selectedId) {
      setSelectedId(targetId);
      if (item?.type === "tv") ({ season: s, episode: e } = startEpisode(item));
    }
    if (opts.season != null) s = opts.season;
    if (opts.episode != null) e = opts.episode;
    setSeason(s);
    setEpisode(e);

    const nextCategory = opts.category ?? category;
    const nextGenre = opts.genre ?? genre;
    const nextLeague = opts.league ?? sportLeague;
    const nextMatchId = opts.matchId ?? selectedMatchId;
    const nextCollection = opts.collection ?? collectionKey;
    if (opts.collection != null) setCollectionKey(opts.collection);
    if (opts.category != null) setCategory(opts.category);
    if (opts.genre != null) setGenre(opts.genre);
    if (opts.league != null) setSportLeague(opts.league);
    if (opts.matchId != null) setSelectedMatchId(opts.matchId);

    setRoute(nextRoute);
    pushUrl(
      pathFor({
        route: nextRoute,
        item,
        season: s,
        episode: e,
        category: nextCategory,
        query,
        genre: nextGenre,
        league: nextLeague,
        sportQuery,
        matchId: nextMatchId,
        lang: nextRoute === "detail" || nextRoute === "player" ? normalizeLang(opts.lang) || lang : undefined,
        collection: nextCollection,
      }),
      opts.replace
    );
    window.scrollTo(0, 0);
  }

  // Catalogue de repli (TMDB seul) : aucun lecteur disponible, on ouvre la fiche à la place.
  const isUnplayable = (id) => byId.get(id ?? selectedId)?.playable === false;

  function handlePlay(id, s, e) {
    const targetId = id ?? selectedId;
    if (isUnplayable(targetId)) {
      go("detail", targetId);
      return;
    }
    // Épisode à lire : celui demandé, sinon l'épisode en cours pour ce titre, sinon le premier.
    const item = byId.get(targetId);
    const current =
      targetId === selectedId ? { season, episode } : item?.type === "tv" ? startEpisode(item) : { season: 1, episode: 1 };
    const targetSeason = s ?? current.season;
    const targetEpisode = e ?? current.episode;
    recordPlayback(targetId, targetSeason, targetEpisode);
    go("player", targetId, null, { season: targetSeason, episode: targetEpisode });
  }

  function handleNextEpisode() {
    if (!sel) return;
    const next = nextEpisodeOf(sel, season, episode);
    if (!next) return;
    setSeason(next.season);
    setEpisode(next.episode);
    recordPlayback(sel.id, next.season, next.episode);
  }

  function handleResume(id, s, e) {
    if (isUnplayable(id)) {
      go("detail", id);
      return;
    }
    recordPlayback(id, s || 1, e || 1);
    go("player", id, null, { season: s || 1, episode: e || 1 });
  }

  const NAV_CATEGORIES = { films: "Films", series: "Séries", anime: "Animés", search: "Tout" };

  function handleNav(target) {
    if (NAV_CATEGORIES[target]) go("search", null, null, { category: NAV_CATEGORIES[target], genre: "Tous" });
    else if (target === "sports") go("sports");
    else go(target);
  }

  const openCollection = (key) => go("collection", null, null, { collection: key });

  // Film d'une collection : il n'est pas forcément au catalogue, on garde l'objet complet.
  function openTitle(id, item) {
    go("detail", id, byId.has(id) ? null : item);
  }

  function playTitle(id, item) {
    if (byId.has(id) || !item) {
      handlePlay(id);
      return;
    }
    rememberItem(item);
    recordPlayback(id, 1, 1);
    go("player", id, item, { season: 1, episode: 1 });
  }

  function handleWatchMatch(match) {
    if (!match?.id) return;
    go("sportPlayer", null, null, { matchId: match.id });
  }

  function pickCategory(cat) {
    setCategory(cat);
    setGenre("Tous");
  }

  const openItem = (t) => ({ ...t, metaLine: metaLine(t) });

  // Bandeau de l'accueil (maquette Seetaan) : quelques films, séries et animés du moment,
  // puis les matchs en direct. Seuls les titres avec une image paysage y figurent.
  const heroGroups = useMemo(() => {
    const now = Date.now();
    const byPopularity = (a, b) => (b.popularity || 0) - (a.popularity || 0);
    const ready = (t) => t.backdrop && t.overview && (!t.releaseDate || new Date(t.releaseDate).getTime() <= now);
    const films = catalog
      .filter((t) => t.type === "movie" && !t.isAnime && ready(t) && (t.isTrending || t.isNowPlaying || t.isRecent))
      .sort(byPopularity)
      .slice(0, 7);
    const series = catalog
      .filter((t) => t.type === "tv" && !t.isAnime && ready(t) && (t.isTrending || t.isRecent))
      .sort(byPopularity)
      .slice(0, 5);
    const animes = catalog.filter((t) => t.isAnime && ready(t)).sort(byPopularity).slice(0, 3);
    return [
      { label: "Films", items: films.map(openItem) },
      { label: "Séries", items: series.map(openItem) },
      { label: "Animés", items: animes.map(openItem) },
    ];
  }, [catalog]);

  // Matchs du bandeau : ceux en direct, sinon les prochains au programme.
  const heroMatches = useMemo(() => {
    const live = sportsData.matches.filter((m) => m.isLive);
    const pool = live.length ? live : sportsData.matches.filter((m) => m.date && m.date > Date.now() - 2 * 3600 * 1000);
    const score = (m) => (m.popular ? 2 : 0) + (m.thumbnail ? 1 : 0) + (m.teams?.home && m.teams?.away ? 1 : 0);
    return [...pool].sort((a, b) => score(b) - score(a)).slice(0, 3);
  }, [sportsData.matches]);

  const historyItems = useMemo(() => {
    return history
      .map((hist) => {
        const item = byId.get(hist.id);
        if (!item) return null;
        return { ...openItem(item), season: hist.season, episode: hist.episode };
      })
      .filter(Boolean);
  }, [history, byId]);

  const watchlistItems = useMemo(() => {
    return Array.from(inList)
      .map((id) => byId.get(id))
      .filter(Boolean)
      .map(openItem);
  }, [inList, byId]);

  const rows = useMemo(() => {
    const byPopularity = (a, b) => (b.popularity || 0) - (a.popularity || 0);
    const byDateDesc = (a, b) => new Date(b.releaseDate || 0) - new Date(a.releaseDate || 0);
    const today = Date.now();
    const alreadyOut = (t) => !t.releaseDate || new Date(t.releaseDate).getTime() <= today;

    // Tendances de la semaine (films + séries) — données TMDB en direct, triées par popularité
    const trending = catalog.filter((t) => t.isTrending).sort(byPopularity);

    // Sorties récentes : films actuellement en salle, les plus récents d'abord
    const recentMovies = catalog
      .filter((t) => t.type === "movie" && alreadyOut(t) && (t.isNowPlaying || t.isRecent))
      .filter((t) => t.releaseDate && (today - new Date(t.releaseDate).getTime()) / 86400000 <= 120)
      .sort(byDateDesc);

    const spiderman = catalog.filter((t) => t.isSpiderman);
    const animes = catalog.filter((t) => t.isAnime);
    const classics = catalog.filter((t) => t.type === "movie" && !t.isRecent && !t.isAnime && !t.isSpiderman && (t.year || 0) < 2024);
    const series = catalog.filter((t) => t.type === "tv" && !t.isAnime);

    // Séries récentes/tendances : date de diffusion réelle (ou sélection vérifiée) en tête,
    // triées par popularité TMDB puis par fraîcheur — même logique que la rangée "Films".
    const recentSeries = series
      .filter((t) => t.isRecent)
      .sort((a, b) => (b.popularity || 0) - (a.popularity || 0) || new Date(b.releaseDate || 0) - new Date(a.releaseDate || 0));

    // « Parce que vous avez regardé… » : titres qui partagent le plus de genres avec le
    // dernier titre lancé (même type et même univers animé en priorité).
    const last = history.map((h) => byId.get(h.id)).find(Boolean);
    let because = null;
    if (last?.genres?.length) {
      const wanted = new Set(last.genres);
      const seen = new Set(history.map((h) => h.id));
      const picks = catalog
        .filter((t) => !seen.has(t.id) && (t.genres || []).some((g) => wanted.has(g)))
        .map((t) => ({
          t,
          score:
            (t.genres || []).filter((g) => wanted.has(g)).length * 10 +
            (t.type === last.type ? 6 : 0) +
            (!!t.isAnime === !!last.isAnime ? 4 : 0) +
            Math.log10((t.popularity || 0) + 1),
        }))
        .sort((x, y) => y.score - x.score)
        .slice(0, 20)
        .map((x) => x.t);
      if (picks.length >= 6) because = { id: "because", title: `Parce que vous avez regardé ${last.title}`, items: picks.map(openItem) };
    }

    // Rangées « humeur », construites à partir des genres TMDB (films et séries, hors animés).
    const MOODS = [
      { id: "mood-laugh", title: "Envie de rire", genres: ["Comédie"] },
      { id: "mood-rush", title: "Montée d'adrénaline", genres: ["Action", "Action & Adventure"] },
      { id: "mood-chills", title: "Frissons garantis", genres: ["Horreur", "Thriller"] },
      { id: "mood-space", title: "La tête dans les étoiles", genres: ["Science-Fiction", "Science-Fiction & Fantastique"] },
      { id: "mood-crime", title: "Enquêtes et mystères", genres: ["Crime", "Mystère"] },
      { id: "mood-family", title: "Soirée en famille", genres: ["Familial", "Kids"] },
      { id: "mood-quest", title: "Grandes aventures", genres: ["Aventure", "Fantastique"] },
      { id: "mood-love", title: "Histoires de cœur", genres: ["Romance"] },
      { id: "mood-true", title: "Inspiré de faits réels", genres: ["Documentaire", "Histoire"] },
    ];
    // Un titre déjà vu dans les rangées précédentes passe en fin de rangée : chaque humeur
    // commence par des titres différents.
    const shownCount = new Map();
    const markShown = (list) => list.slice(0, 8).forEach((t) => shownCount.set(t.id, (shownCount.get(t.id) || 0) + 1));
    [trending, recentMovies, recentSeries, spiderman, animes].forEach(markShown);
    const moods = [];
    for (const m of MOODS) {
      if (moods.length >= 6) break;
      const list = catalog
        .filter((t) => !t.isAnime && (t.genres || []).some((g) => m.genres.includes(g)))
        .sort((a, b) => (shownCount.get(a.id) || 0) - (shownCount.get(b.id) || 0) || byPopularity(a, b));
      if (list.length < 8) continue;
      markShown(list);
      moods.push({ id: m.id, title: m.title, items: list.map(openItem) });
    }

    const trendingMovies = catalog.filter((t) => t.isTrending && t.type === "movie" && !t.isAnime).sort(byPopularity);

    // Mise en page de chaque section : components/HomeSections.js (rangée par défaut).
    const rs = [
      { id: "top10", title: "Top 10 aujourd'hui", layout: "top10", items: trending.slice(0, 10).map(openItem) },
      because,
      // Sagas mêlées par catégorie : super-héros, science-fiction, action, animation, horreur…
      { id: "collections", title: "Collections", layout: "collections", items: interleaveByCategory(collections, 24) },
      { id: "trending-movies", title: "Films tendance", category: "Films", items: trendingMovies.map(openItem) },
      { id: "new-movies", title: "Nouveautés au cinéma", category: "Films", items: recentMovies.map(openItem) },
      { id: "series-now", title: "Séries du moment", category: "Séries", items: recentSeries.map(openItem) },
      {
        id: "marvel",
        kicker: "Collection",
        title: "Spider-Man & l'univers Marvel",
        blurb: "Toute la saga, des premiers films aux dernières sorties.",
        layout: "collection",
        items: spiderman.map(openItem),
      },
      { id: "anime", title: "Animés populaires", category: "Animés", items: animes.map(openItem) },
      ...moods.slice(0, 3),
      { id: "classics", title: "Les classiques", category: "Films", mono: true, items: classics.map(openItem) },
      ...moods.slice(3),
      { id: "popular-series", title: "Séries populaires", category: "Séries", items: series.map(openItem) },
    ].filter(Boolean);
    return rs.filter((r) => r.items.length);
  }, [catalog, history, byId, collections]);

  // Genres disponibles pour la catégorie actuellement parcourue (Films ou Séries) — alimente
  // les pastilles de genre dans SearchView.
  const availableGenres = useMemo(() => {
    let pool = catalog;
    if (category === "Films") pool = catalog.filter((t) => t.type === "movie" && !t.isAnime);
    else if (category === "Séries") pool = catalog.filter((t) => t.type === "tv" && !t.isAnime);
    else if (category === "Animés") pool = catalog.filter((t) => t.isAnime);

    const set = new Set();
    pool.forEach((t) => (t.genres || []).forEach((g) => set.add(g)));
    return ["Tous", ...Array.from(set).sort((a, b) => a.localeCompare(b, "fr"))];
  }, [catalog, category]);

  const displayedResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    const okGenre = (t) => genre === "Tous" || (t.genres || []).includes(genre);
    const okCat = (t) => {
      if (category === "Films") return t.type === "movie" && !t.isAnime;
      if (category === "Séries") return t.type === "tv" && !t.isAnime;
      if (category === "Animés") return t.isAnime;
      return true;
    };

    const base = (q.length >= 2 && apiResults.length > 0 ? apiResults : catalog).filter((t) => {
      const okQ = q.length >= 2 && apiResults.length > 0 ? true : !q || t.title.toLowerCase().includes(q);
      return okQ && okCat(t) && okGenre(t);
    });

    if (langFilter === "all") return base.map(openItem);
    return base.filter((t) => hasLanguage(t, langFilter)).map(openItem);
  }, [catalog, query, category, genre, apiResults, langFilter]);

  const watchedOfSel = useMemo(() => new Set(watched[sel?.id] || []), [watched, sel?.id]);

  const similar = useMemo(() => {
    if (!sel) return [];
    return catalog
      .filter((t) => t.id !== sel.id && t.type === sel.type)
      .slice(0, 10)
      .map(openItem);
  }, [catalog, sel]);

  if (!sel && route !== "sports" && route !== "sportPlayer") {
    return (
      <div ref={rootRef} className="app app-empty">
        Le catalogue est indisponible pour le moment.
      </div>
    );
  }

  return (
    <div ref={rootRef} className="app">
      {route !== "player" && route !== "sportPlayer" && (
        <Header
          route={route}
          category={category}
          onNav={handleNav}
          onBack={() => (historyIdx() > 0 ? window.history.back() : go("home", null, null, { replace: true }))}
          tone={route === "home" || route === "detail" ? heroTone : "dark"}
          surface="dark"
          watchlistCount={inList.size}
          liveSportsCount={sportsData.liveCount}
        />
      )}

      {route === "home" && (
        <HomeView
          heroGroups={heroGroups}
          liveMatches={heroMatches}
          historyItems={historyItems}
          rows={rows}
          onOpen={(id) => go("detail", id)}
          onPlay={(id) => handlePlay(id)}
          onResume={(id, s, e) => handleResume(id, s, e)}
          onRemoveHistory={removeFromHistory}
          onWatchMatch={handleWatchMatch}
          onOpenSports={() => go("sports")}
          onBrowse={(cat) => go("search", null, null, { category: cat, genre: "Tous" })}
          onNav={handleNav}
          inList={inList}
          onToggleList={toggleWatchlist}
          onOpenCollection={openCollection}
          onBrowseCollections={() => go("collections")}
          onToneChange={setHeroTone}
        />
      )}

      {route === "collections" && <CollectionsView collections={collections} onOpenCollection={openCollection} />}

      {route === "collection" && (
        <CollectionView
          key={collectionKey}
          collection={currentCollection}
          loading={!loadedCollection && !collectionFailed.has(collectionKey)}
          others={collections}
          inList={inList}
          onOpen={openTitle}
          onPlay={playTitle}
          onToggleList={toggleWatchlist}
          onOpenCollection={openCollection}
        />
      )}

      {route === "detail" && (
        <DetailView
          sel={openItem(sel)}
          episodesLoading={loadingEpisodesId === sel.id}
          resume={sel.type === "tv" ? resumeOf(sel.id) : null}
          watched={watchedOfSel}
          similar={similar}
          inList={inList.has(sel.id)}
          season={season}
          episode={episode}
          onSelectEpisode={(s, e) => {
            setSeason(s);
            setEpisode(e);
          }}
          lang={lang}
          onLangChange={changeLang}
          onToneChange={setHeroTone}
          onPlay={(id, opts = {}) => {
            handlePlay(id, opts.season ?? season, opts.episode ?? episode);
          }}
          onOpen={(id, item) => go("detail", id, item)}
          onToggleList={() => toggleWatchlist(sel.id)}
          onOpenCollection={openCollection}
        />
      )}

      {route === "search" && (
        <SearchView
          query={query}
          onQuery={setQuery}
          activeCategory={category}
          genres={availableGenres}
          activeGenre={genre}
          onPickGenre={setGenre}
          langFilter={langFilter}
          onPickLangFilter={changeLangFilter}
          results={displayedResults}
          isSearching={isSearching}
          onOpen={(id, itemObj) => go("detail", id, itemObj)}
          onPlay={playTitle}
          inList={inList}
          onToggleList={toggleWatchlist}
          collections={collections}
          onOpenCollection={openCollection}
          onBrowseCollections={() => go("collections")}
        />
      )}

      {route === "watchlist" && (
        <WatchlistView
          items={watchlistItems}
          onOpen={(id) => go("detail", id)}
          onPlay={(id) => handlePlay(id)}
          onRemove={(id) => toggleWatchlist(id)}
        />
      )}

      {route === "sports" && (
        <SportsView
          matches={sportsData.matches}
          categories={sportsData.categories}
          liveCount={sportsData.liveCount}
          fetchedAt={sportsData.fetchedAt}
          ok={sportsData.ok}
          loading={sportsLoading}
          league={sportLeague}
          onLeagueChange={setSportLeague}
          query={sportQuery}
          onQueryChange={setSportQuery}
          onWatch={handleWatchMatch}
          onRefresh={() => fetchSports()}
          guide={guideData}
          guideLoading={guideLoading}
          guideDate={guideDate}
          guideCountry={guideCountry}
          onGuideDateChange={(d) => {
            setGuideDate(d);
            fetchSportsGuide({ date: d, country: guideCountry });
          }}
          onGuideCountryChange={(c) => {
            setGuideCountry(c);
            fetchSportsGuide({ date: guideDate, country: c });
          }}
          onGuideRefresh={() => fetchSportsGuide()}
          onOpenGuideTab={() => {
            if (!guideData && !guideLoading) fetchSportsGuide();
          }}
        />
      )}

      {route === "sportPlayer" && (
        <SportPlayerView
          match={selectedMatch}
          loading={sportsLoading}
          onBack={() => (historyIdx() > 0 ? window.history.back() : go("sports", null, null, { replace: true }))}
          onRetry={() => fetchSports()}
        />
      )}

      {route === "player" && (
        <PlayerView
          sel={sel}
          season={season}
          episode={episode}
          lang={lang}
          onLangChange={changeLang}
          accent={accent}
          onBack={() => (historyIdx() > 0 ? window.history.back() : go("detail", sel.id, null, { replace: true }))}
          onNext={nextEpisodeOf(sel, season, episode) ? handleNextEpisode : null}
        />
      )}
    </div>
  );
}
