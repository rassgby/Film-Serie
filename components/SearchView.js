"use client";
import { useEffect, useMemo, useState } from "react";
import { SearchIcon } from "./Icons";
import PosterCard, { PosterSkeleton } from "./PosterCard";
import { LANG_FILTER_CHOICES, formatLangBadge } from "../lib/lang";

const PAGE_META = {
  Tout: { title: "Rechercher", sub: "Films, séries et animés — tout le catalogue en un seul endroit." },
  Films: { title: "Films", sub: "Des grands classiques aux dernières sorties." },
  Séries: { title: "Séries", sub: "Toutes les saisons, tous les épisodes." },
  Animés: { title: "Animés", sub: "Shonen, seinen et chefs-d'œuvre de l'animation japonaise." },
};

const SORTS = [
  { id: "relevance", label: "Pertinence" },
  { id: "popular", label: "Populaires" },
  { id: "recent", label: "Récents" },
  { id: "az", label: "A – Z" },
];

function sortItems(items, sortId) {
  if (sortId === "relevance") return items;
  const arr = [...items];
  if (sortId === "popular") arr.sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
  if (sortId === "recent")
    arr.sort((a, b) => new Date(b.releaseDate || `${b.year || 0}-01-01`) - new Date(a.releaseDate || `${a.year || 0}-01-01`));
  if (sortId === "az") arr.sort((a, b) => (a.title || "").localeCompare(b.title || "", "fr"));
  return arr;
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
}) {
  const [sortId, setSortId] = useState("relevance");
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

  const resultsLabel = isSearching
    ? "Recherche en cours…"
    : `${results.length} titre${results.length > 1 ? "s" : ""}${hasQuery ? ` pour « ${query.trim()} »` : ""}`;

  return (
    <main className="page">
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
          <div className="chip-row noscroll" style={{ flexWrap: "nowrap", overflowX: "auto", paddingBottom: 4 }}>
            {genres.map((g) => (
              <button key={g} className={`chip-btn${activeGenre === g ? " active" : ""}`} onClick={() => onPickGenre(g)}>
                {g}
              </button>
            ))}
          </div>
        )}

        <div className="toolbar">
          <div className="count">{resultsLabel}</div>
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
          <div className="grid-responsive" aria-busy="true">
            {Array.from({ length: 12 }, (_, i) => (
              <PosterSkeleton key={i} />
            ))}
          </div>
        )}

        {!(isSearching && hasQuery) && sorted.length > 0 && (
          <div className="grid-responsive">
            {sorted.map((item) => {
              const isAvailable = item.available !== false;
              return (
                <PosterCard
                  key={`${item.id}-${item.available}`}
                  item={item}
                  disabled={!isAvailable}
                  badge={!isAvailable ? "Indisponible" : formatLangBadge(item)}
                  onOpen={(it) => {
                    if (isAvailable) onOpen(it.id, it);
                    else setToast(`« ${it.title} » n'est pas encore disponible.`);
                  }}
                />
              );
            })}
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
    </main>
  );
}
