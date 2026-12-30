"use client";
import { useEffect, useRef, useState } from "react";
import { PlayIcon } from "./Icons";

// Détails des saisons déjà chargées, gardés pendant toute la visite : revenir sur une
// saison ou une série déjà vue est instantané.
const seasonCache = new Map(); // "seriesId:season" → Map(numéro d'épisode → détails)

export function useSeasonDetails(seriesId, season) {
  const key = `${seriesId}:${season}`;
  const [details, setDetails] = useState(() => seasonCache.get(key) || null);

  useEffect(() => {
    if (seasonCache.has(key)) {
      setDetails(seasonCache.get(key));
      return;
    }
    setDetails(null);
    let alive = true;
    fetch(`/api/season?id=${seriesId}&season=${season}`)
      .then((res) => (res.ok ? res.json() : { episodes: [] }))
      .then((data) => {
        const map = new Map((data.episodes || []).map((e) => [e.episode, e]));
        seasonCache.set(key, map);
        if (alive) setDetails(map);
      })
      .catch(() => alive && setDetails(new Map()));
    return () => {
      alive = false;
    };
  }, [key, seriesId, season]);

  return details; // null pendant le chargement
}

export function formatRuntime(minutes) {
  if (!minutes) return null;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${String(m).padStart(2, "0")}` : `${h} h`;
}

// Les longues saisons (ex. 300 épisodes « Spéciaux ») s'affichent par tranches.
const PAGE_SIZE = 30;

const dateFormat = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric" });
const formatDate = (iso) => dateFormat.format(new Date(`${iso}T12:00:00`));

export function EpisodeListSkeleton({ count = 6 }) {
  return (
    <ol className="ep-list" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <li key={i} className="ep-item is-skeleton">
          <span className="ep-thumb loading" />
          <span className="ep-text">
            <span className="skeleton-line" style={{ width: "62%" }} />
            <span className="skeleton-line" style={{ width: "88%", height: 10 }} />
          </span>
        </li>
      ))}
    </ol>
  );
}

/**
 * Épisodes d'une saison : une ligne par épisode, avec sa vignette, son titre, son résumé et sa
 * durée (TMDB, via /api/season). La vignette lance l'épisode ; un clic sur le texte le choisit
 * (le bouton du bas le lance alors), un second clic le lance aussi.
 */
export default function EpisodeList({ seriesId, season, episodes, current, watched, fallbackImage, onSelect, onPlay }) {
  const details = useSeasonDetails(seriesId, season);
  const loading = details === null;
  const today = new Date().toISOString().slice(0, 10);
  const listRef = useRef(null);

  // Nombre d'épisodes affichés : une tranche, agrandie si l'épisode en cours est plus loin.
  const [shown, setShown] = useState(PAGE_SIZE);
  useEffect(() => setShown(PAGE_SIZE), [seriesId, season]);
  const currentIndex = episodes.indexOf(current);
  const limit = Math.max(shown, currentIndex + 1);
  const remaining = episodes.length - limit;

  // À l'ouverture d'une saison, l'épisode choisi est amené dans la zone visible de la liste.
  useEffect(() => {
    const list = listRef.current;
    const scroller = list?.closest(".ep-scroll");
    const row = list?.querySelector(".ep-item.is-active");
    if (!scroller || !row) return;
    const top = row.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop;
    scroller.scrollTo({ top: Math.max(0, top - 16) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seriesId, season, loading]);

  if (loading) return <EpisodeListSkeleton />;

  return (
    <>
      <ol className="ep-list" ref={listRef}>
        {episodes.slice(0, limit).map((ep) => {
          const d = details?.get(ep);
          const upcoming = Boolean(d?.airDate && d.airDate > today);
          const active = ep === current;
          const seen = Boolean(watched?.has(`${season}:${ep}`));
          const image = d?.still || fallbackImage;
          const runtime = formatRuntime(d?.runtime);
          const title = d?.title || `Épisode ${ep}`;

          return (
            <li
              key={ep}
              className={`ep-item${active ? " is-active" : ""}${upcoming ? " is-upcoming" : ""}${seen ? " is-seen" : ""}`}
              aria-current={active ? "true" : undefined}
            >
              <button
                type="button"
                className="ep-thumb-btn"
                disabled={upcoming}
                onClick={() => onPlay(ep)}
                aria-label={`Lire l'épisode ${ep} : ${title}`}
                title={upcoming ? undefined : "Lire cet épisode"}
              >
                <span className={`ep-thumb${d?.still ? "" : " no-still"}`}>
                  {image && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={image} alt="" loading="lazy" decoding="async" />
                  )}
                  {!upcoming && (
                    <span className="ep-play" aria-hidden="true">
                      <PlayIcon size={16} />
                    </span>
                  )}
                  {runtime && !upcoming && <span className="ep-dur">{runtime}</span>}
                  {seen && <span className="ep-seen-bar" aria-hidden="true" />}
                </span>
              </button>
              <button
                type="button"
                className="ep-text"
                disabled={upcoming}
                onClick={() => (active ? onPlay(ep) : onSelect(ep))}
                title={active && !upcoming ? "Lire cet épisode" : undefined}
              >
                <span className="ep-line">
                  <span className="ep-num">{ep}</span>
                  <span className="ep-title">{title}</span>
                  {seen && (
                    <span className="ep-seen" title="Déjà lancé">
                      Vu
                    </span>
                  )}
                </span>
                {d?.overview && <span className="ep-overview">{d.overview}</span>}
                {upcoming && <span className="ep-runtime">Disponible le {formatDate(d.airDate)}</span>}
              </button>
            </li>
          );
        })}
      </ol>
      {remaining > 0 && (
        <div className="ep-more">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShown(limit + PAGE_SIZE)}>
            Afficher plus d&apos;épisodes
            <span className="ep-more-count">{remaining} restant{remaining > 1 ? "s" : ""}</span>
          </button>
        </div>
      )}
    </>
  );
}
