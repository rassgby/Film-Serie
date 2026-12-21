"use client";
import { useEffect, useState } from "react";
import { PlayIcon } from "./Icons";

// Détails des saisons déjà chargées, gardés pendant toute la visite : revenir sur une
// saison ou une série déjà vue est instantané.
const seasonCache = new Map(); // "seriesId:season" → Map(numéro d'épisode → détails)

function useSeasonDetails(seriesId, season) {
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

function formatRuntime(minutes) {
  if (!minutes) return null;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${String(m).padStart(2, "0")}` : `${h} h`;
}

// Les longues saisons (ex. 300 épisodes « Spéciaux ») s'affichent par tranches.
const PAGE_SIZE = 24;

const dateFormat = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric" });
const formatDate = (iso) => dateFormat.format(new Date(`${iso}T12:00:00`));

export function EpisodeGridSkeleton({ count = 8 }) {
  return (
    <div className="episode-grid" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="episode-card skeleton">
          <div className="episode-thumb loading" />
          <div className="episode-info">
            <span className="skeleton-line short" />
            <span className="skeleton-line" />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Cartes d'épisodes d'une saison : image, titre, durée, résumé (TMDB, via /api/season).
 * `episodes` : numéros disponibles ; `current` : épisode sélectionné ; `fallbackImage` :
 * image de la série utilisée quand TMDB n'a pas d'image pour un épisode.
 */
export default function EpisodeGrid({ seriesId, season, episodes, current, watched, fallbackImage, onPick }) {
  const details = useSeasonDetails(seriesId, season);
  const loading = details === null;
  const today = new Date().toISOString().slice(0, 10);

  // Nombre de cartes affichées : une tranche, agrandie si l'épisode en cours est plus loin.
  const [shown, setShown] = useState(PAGE_SIZE);
  useEffect(() => setShown(PAGE_SIZE), [seriesId, season]);
  const currentIndex = episodes.indexOf(current);
  const limit = Math.max(shown, currentIndex + 1);
  const remaining = episodes.length - limit;

  return (
    <>
    <div className="episode-grid">
      {episodes.slice(0, limit).map((ep) => {
        const d = details?.get(ep);
        const upcoming = Boolean(d?.airDate && d.airDate > today);
        const active = ep === current;
        const seen = Boolean(watched?.has(`${season}:${ep}`));
        const image = d?.still || fallbackImage;
        const runtime = formatRuntime(d?.runtime);
        const title = d?.title || `Épisode ${ep}`;
        const kicker = [d?.title ? `Épisode ${ep}` : null, d?.airDate && !upcoming ? formatDate(d.airDate) : null]
          .filter(Boolean)
          .join(" · ");

        return (
          <button
            key={ep}
            type="button"
            className={`episode-card${active ? " active" : ""}${upcoming ? " upcoming" : ""}${seen ? " seen" : ""}`}
            disabled={upcoming}
            aria-current={active ? "true" : undefined}
            onClick={() => onPick(ep)}
          >
            <div className={`episode-thumb${loading ? " loading" : ""}${!d?.still ? " no-still" : ""}`}>
              {!loading && image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={image} alt="" loading="lazy" decoding="async" />
              )}
              {!loading && !d?.still && <span className="episode-index">{ep}</span>}
              {seen && (
                <span className="episode-badge seen" title="Déjà lancé">
                  ✓ Vu
                </span>
              )}
              {upcoming ? (
                <span className="episode-badge soon">Le {formatDate(d.airDate)}</span>
              ) : (
                <span className="episode-play">
                  <PlayIcon size={18} />
                </span>
              )}
              {runtime && !upcoming && <span className="episode-badge runtime">{runtime}</span>}
            </div>

            <div className="episode-info">
              {loading ? (
                <>
                  <span className="skeleton-line short" />
                  <span className="skeleton-line" />
                </>
              ) : (
                <>
                  {kicker && <div className="episode-kicker">{kicker}</div>}
                  <div className="episode-title">{title}</div>
                  {d?.overview && <p className="episode-overview">{d.overview}</p>}
                </>
              )}
            </div>
          </button>
        );
      })}
    </div>
    {remaining > 0 && (
      <div className="episode-more">
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShown(limit + PAGE_SIZE)}>
          Afficher plus d&apos;épisodes
          <span className="episode-more-count">{remaining} restant{remaining > 1 ? "s" : ""}</span>
        </button>
      </div>
    )}
    </>
  );
}
