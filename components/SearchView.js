"use client";
import { useEffect, useMemo, useState } from "react";
import { SearchIcon } from "./Icons";
import { LANG_FILTER_CHOICES } from "../lib/lang";
import { interleaveByCategory } from "../lib/collectionCategories";
import { searchPath } from "../lib/routes";
import {
  CollectionCard,
  LandscapeCard,
  Preview,
  Rail,
  RowHead,
  Section,
  TopTenSection,
  usePreview,
} from "./HomeSections";

/* ==========================================================================
   Films, Séries, Animés et Recherche.
   Sans recherche ni genre choisi, la page se parcourt comme l'accueil : Top 10,
   nouveautés, collections (films), une rangée par genre, puis tout le catalogue
   en grille de cartes paysage (logo du titre, aperçu au survol). Une recherche ou
   un genre n'affichent que la grille.
   ========================================================================== */

const PAGE_META = {
  Tout: { title: "Rechercher", noun: "titres", sub: "Films, séries et animés — tout le catalogue en un seul endroit." },
  Films: { title: "Films", noun: "films", sub: "Des grands classiques aux dernières sorties." },
  Séries: { title: "Séries", noun: "séries", sub: "Toutes les saisons, tous les épisodes." },
  Animés: { title: "Animés", noun: "animés", sub: "Shonen, seinen et chefs-d'œuvre de l'animation japonaise." },
};

// Titre de la rangée d'un genre (le genre lui-même reste celui de la pastille).
const GENRE_TITLES = {
  Action: "Montée d'adrénaline",
  "Action & Adventure": "Action & aventure",
  Comédie: "Envie de rire",
  Horreur: "Frissons garantis",
  Thriller: "Suspense à couper le souffle",
  "Science-Fiction": "La tête dans les étoiles",
  "Science-Fiction & Fantastique": "Science-fiction & fantastique",
  Crime: "Enquêtes et crimes",
  Mystère: "Mystères à résoudre",
  Drame: "Grands drames",
  Aventure: "Grandes aventures",
  Fantastique: "Mondes fantastiques",
  Familial: "Soirée en famille",
  Animation: "Tout en animation",
  Romance: "Histoires de cœur",
  Documentaire: "Inspiré du réel",
  Histoire: "Pages d'histoire",
  Guerre: "Au front",
  Musique: "En musique",
  Western: "Far West",
  Kids: "Pour les enfants",
  Enfants: "Pour les enfants",
  Reality: "Téléréalité",
  News: "Actualités",
  Soap: "Feuilletons",
  Talk: "Talk-shows",
  "War & Politics": "Guerre & politique",
};

// TMDB laisse quelques genres de séries en anglais : libellé français des pastilles.
const GENRE_LABELS = {
  Reality: "Téléréalité",
  News: "Actualités",
  Soap: "Feuilleton",
  Talk: "Talk-show",
  Kids: "Enfants",
  "War & Politics": "Guerre & politique",
  "Action & Adventure": "Action & aventure",
};

const SORTS = [
  { id: "relevance", label: "Pertinence" },
  { id: "popular", label: "Populaires" },
  { id: "recent", label: "Récents" },
  { id: "az", label: "A – Z" },
];

const byPopularity = (a, b) => (b.popularity || 0) - (a.popularity || 0);
const dateOf = (t) => new Date(t.releaseDate || `${t.year || 0}-01-01`).getTime();

function sortItems(items, sortId) {
  if (sortId === "relevance") return items;
  const arr = [...items];
  if (sortId === "popular") arr.sort(byPopularity);
  if (sortId === "recent") arr.sort((a, b) => dateOf(b) - dateOf(a));
  if (sortId === "az") arr.sort((a, b) => (a.title || "").localeCompare(b.title || "", "fr"));
  return arr;
}

// Rangées de la page parcourue : Top 10, nouveautés, puis les genres les plus fournis. Un titre déjà
// montré en tête d'une rangée passe en fin des suivantes, pour que chaque rangée commence autrement.
function buildShelves(items, category) {
  if (items.length < 8) return [];
  const now = Date.now();
  const shown = new Map();
  const mark = (list) => list.slice(0, 6).forEach((t) => shown.set(t.id, (shown.get(t.id) || 0) + 1));
  const fresh = (list) => [...list].sort((a, b) => (shown.get(a.id) || 0) - (shown.get(b.id) || 0) || byPopularity(a, b));

  const noun = PAGE_META[category]?.noun || "titres";
  const top = [...items].sort(byPopularity).slice(0, 10);
  mark(top);
  const recent = items
    .filter((t) => dateOf(t) <= now)
    .sort((a, b) => dateOf(b) - dateOf(a))
    .slice(0, 20);
  mark(recent);

  const counts = new Map();
  items.forEach((t) => (t.genres || []).forEach((g) => counts.set(g, (counts.get(g) || 0) + 1)));
  const genres = [...counts.entries()]
    .filter(([g, n]) => n >= 6 && g !== category)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 7)
    .map(([g]) => g);
  const genreRows = genres.map((g) => {
    const list = fresh(items.filter((t) => (t.genres || []).includes(g))).slice(0, 20);
    mark(list);
    return { id: `genre-${g}`, genre: g, title: GENRE_TITLES[g] || g, items: list };
  });

  return [
    { id: "top", layout: "top10", title: `Top 10 des ${noun}`, items: top },
    recent.length >= 6
      ? { id: "recent", title: category === "Films" ? "Nouveautés" : "Derniers épisodes diffusés", items: recent }
      : null,
    ...genreRows,
  ].filter(Boolean);
}

function GenreRow({ shelf, category, onOpen, preview, onPickGenre }) {
  const link =
    shelf.genre && onPickGenre ? { href: searchPath(category, "", shelf.genre), run: () => onPickGenre(shelf.genre) } : null;
  return (
    <Section className="hs-row">
      <RowHead title={shelf.title} link={link} />
      <Rail label={shelf.title}>
        {shelf.items.map((item, i) => (
          <LandscapeCard key={`${item.id}-${i}`} item={item} i={i} onOpen={onOpen} preview={preview} />
        ))}
      </Rail>
    </Section>
  );
}

export default function SearchView({
  query,
  onQuery,
  activeCategory,
  genres = [],
  activeGenre = "Tous",
  onPickGenre,
  langFilter = "all",
  onPickLangFilter,
  results,
  isSearching,
  onOpen,
  onPlay,
  inList,
  onToggleList,
  collections = [],
  onOpenCollection,
  onBrowseCollections,
}) {
  const [sortId, setSortId] = useState("relevance");
  const preview = usePreview();
  // Petit message en bas de l'écran (remplace l'ancienne alerte du navigateur)
  const [toast, setToast] = useState(null);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const meta = PAGE_META[activeCategory] || PAGE_META.Tout;
  const sorted = useMemo(() => sortItems(results, sortId), [results, sortId]);
  const noResults = !isSearching && results.length === 0;
  const hasQuery = query.trim().length >= 2;

  // Page parcourue (ni recherche ni genre) : rangées avant la grille.
  const browsing = activeCategory !== "Tout" && !query.trim() && activeGenre === "Tous";
  const shelves = useMemo(() => (browsing ? buildShelves(results, activeCategory) : []), [browsing, results, activeCategory]);
  const sagas = useMemo(
    () => (browsing && activeCategory === "Films" ? interleaveByCategory(collections, 20) : []),
    [browsing, activeCategory, collections]
  );

  // Une carte indisponible ne s'ouvre pas : petit message à la place.
  const open = (id, item) => {
    if (item?.available === false) setToast(`« ${item.title} » n'est pas encore disponible.`);
    else onOpen(id, item);
  };

  const pickGenre = (g) => {
    onPickGenre(g);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const resultsLabel = isSearching
    ? "Recherche en cours…"
    : `${results.length} titre${results.length > 1 ? "s" : ""}${hasQuery ? ` pour « ${query.trim()} »` : ""}`;

  return (
    <main className="page browse-page">
      <div className="container">
        <div className="page-head">
          <h1 className="page-title">{meta.title}</h1>
          <p className="page-sub">{meta.sub}</p>
        </div>

        <label className="search-field">
          <SearchIcon size={18} />
          <input
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            placeholder={`Rechercher dans ${meta.title === "Rechercher" ? "tout le catalogue" : meta.title.toLowerCase()}…`}
          />
          {isSearching && <small>Recherche…</small>}
        </label>

        {genres.length > 1 && (
          <div className="chip-row browse-genres" role="group" aria-label="Genres">
            {genres.map((g) => (
              <button key={g} type="button" className={`chip-btn${activeGenre === g ? " active" : ""}`} onClick={() => onPickGenre(g)}>
                {GENRE_LABELS[g] || g}
              </button>
            ))}
          </div>
        )}
      </div>

      {shelves.length > 0 && (
        <div className="home-sections tone-dark browse-shelves">
          {shelves.map((shelf, i) => (
            <div key={shelf.id} className="browse-shelf">
              {shelf.layout === "top10" ? (
                <TopTenSection section={shelf} onOpen={open} preview={preview} />
              ) : (
                <GenreRow shelf={shelf} category={activeCategory} onOpen={open} preview={preview} onPickGenre={pickGenre} />
              )}
              {i === 1 && sagas.length > 0 && onOpenCollection && (
                <Section className="hs-row hs-collections">
                  <RowHead
                    title="Collections"
                    link={onBrowseCollections ? { href: "/collections", run: onBrowseCollections } : null}
                  />
                  <Rail label="Collections">
                    {sagas.map((c, j) => (
                      <CollectionCard key={c.slug} collection={c} i={j} onOpenCollection={onOpenCollection} />
                    ))}
                  </Rail>
                </Section>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="container">
        <div className={`toolbar${browsing ? " is-browse" : ""}`}>
          <div className="count">
            {browsing ? (
              <h2 className="browse-all-title">
                Tous les {meta.noun} <span>{results.length}</span>
              </h2>
            ) : (
              resultsLabel
            )}
          </div>
          <div className="toolbar-controls">
            {onPickLangFilter && (
              <div className="sort">
                <span>Langue</span>
                <div className="segmented upper" role="group" aria-label="Filtrer par langue">
                  {LANG_FILTER_CHOICES.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      className={langFilter === c.id ? "active" : ""}
                      aria-pressed={langFilter === c.id}
                      onClick={() => onPickLangFilter(c.id)}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div className="sort">
              <span>Trier par</span>
              <div className="segmented">
                {SORTS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className={sortId === s.id ? "active" : ""}
                    aria-pressed={sortId === s.id}
                    onClick={() => setSortId(s.id)}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {isSearching && hasQuery && (
          <div className="browse-grid" aria-busy="true">
            {Array.from({ length: 10 }, (_, i) => (
              <span key={i} className="browse-skeleton skeleton-block" />
            ))}
          </div>
        )}

        {!(isSearching && hasQuery) && sorted.length > 0 && (
          <div className="browse-grid" key={`${activeCategory}-${activeGenre}-${sortId}-${langFilter}`}>
            {sorted.map((item, i) => (
              <LandscapeCard key={`${item.id}-${item.type}`} item={item} i={i} onOpen={open} preview={preview} />
            ))}
          </div>
        )}

        {noResults && (
          <div className="empty">
            <h2>Aucun résultat</h2>
            <p>Vérifiez l&apos;orthographe ou essayez un autre titre.</p>
          </div>
        )}

        <div className="toast-region" role="status" aria-live="polite">
          {toast && <div className="toast">{toast}</div>}
        </div>
      </div>

      {onPlay && <Preview preview={preview} inList={inList} onOpen={open} onPlay={onPlay} onToggleList={onToggleList} />}
    </main>
  );
}
