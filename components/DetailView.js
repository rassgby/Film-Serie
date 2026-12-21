"use client";
import { useCallback, useState } from "react";
import { FilmIcon, PlayIcon, PlusIcon, StarIcon } from "./Icons";
import { CastRow, TrailerModal, useTitleExtras } from "./DetailExtras";
import { tmdbImage } from "../lib/vidzy";
import { LANG_CHOICES, langLabel, playbackNotice, resolvePlayback } from "../lib/lang";
import PosterCard, { kindOf } from "./PosterCard";
import EpisodeGrid, { EpisodeGridSkeleton } from "./EpisodeGrid";

export default function DetailView({
  sel,
  episodesLoading = false,
  resume = null,
  watched,
  similar,
  inList,
  season,
  episode,
  onSelectEpisode,
  onPlay,
  onOpen,
  onToggleList,
  lang = "vf",
  onLangChange,
}) {
  const isSeries = sel.type === "tv";
  const seasons = sel.seasons || [];
  const seasonObj = isSeries ? seasons.find((s) => s.season === season) || seasons[0] : null;
  const playable = sel.playable !== false;
  // Ce qui sera réellement lu pour la langue choisie (et l'épisode sélectionné).
  const playback = resolvePlayback(sel, lang, season, episode);
  const langNotice = playbackNotice(playback, isSeries);
  // Série déjà commencée et épisode sélectionné = dernier lancé → « Reprendre ».
  const isResume = isSeries && resume && resume.season === season && resume.episode === episode;

  const extras = useTitleExtras(sel.id, sel.type);
  const [trailerOpen, setTrailerOpen] = useState(false);
  const closeTrailer = useCallback(() => setTrailerOpen(false), []);
  const kind = isSeries ? "Série" : "Film";
  // Recommandations TMDB pour ce titre ; en attendant (ou à défaut), d'autres titres du catalogue.
  const recommendations = !extras
    ? []
    : extras.recommendations.length
      ? extras.recommendations.map((t) => ({ ...t, metaLine: `${t.year ? `${t.year} · ` : ""}${t.isAnime ? "Animé" : kind}` }))
      : similar;

  return (
    <main className="page">
      <div className="container">
        <section className={`detail-hero${sel.backdrop ? " has-backdrop" : ""}`}>
          <div className="tint" style={{ background: sel.bg }}>
            {sel.backdrop ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="tint-backdrop" src={tmdbImage(sel.backdrop, "w1280")} alt="" decoding="async" />
            ) : (
              sel.poster && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={tmdbImage(sel.poster, "w500")} alt="" decoding="async" />
              )
            )}
          </div>
          <div className="tint-wash" />

          <div className="detail-body">
            <div className="detail-poster" style={{ background: sel.bg }}>
              {sel.poster && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={sel.poster} alt={sel.title} />
              )}
            </div>

            <div className="detail-info">
              <div className="chip-row">
                <span className="chip chip-solid">{kindOf(sel)}</span>
                {sel.year ? <span className="chip">{sel.year}</span> : null}
                {(sel.genres || []).slice(0, 3).map((g) => (
                  <span key={g} className="chip">{g}</span>
                ))}
                {sel.rating ? (
                  <span className="rating" style={{ marginLeft: 4 }}>
                    <StarIcon size={14} />
                    {sel.rating.toFixed(1)}
                  </span>
                ) : null}
              </div>

              <h1 className="detail-title">{sel.title}</h1>
              {sel.overview && <p className="lead">{sel.overview}</p>}

              <div className="detail-controls">
                {!playable && (
                  <div className="notice">
                    La lecture est indisponible pour le moment — seules les informations du titre sont affichées.
                  </div>
                )}

                {playable && (
                  <div className="segmented upper" role="group" aria-label="Langue de lecture">
                    {LANG_CHOICES.map(({ id: l, label }) => (
                      <button
                        key={l}
                        type="button"
                        className={lang === l ? "active" : ""}
                        aria-pressed={lang === l}
                        onClick={() => onLangChange?.(l)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}

                {playable && langNotice && <div className="notice">{langNotice}</div>}

                <div className="detail-actions">
                  <button className="btn btn-primary" disabled={!playable} onClick={() => playable && onPlay(sel.id)}>
                    <PlayIcon />
                    {!playable
                      ? "Lecture indisponible"
                      : isSeries
                        ? `${isResume ? "Reprendre" : "Lire"} S${season} · E${episode} · ${langLabel(playback.lang)}`
                        : `Lecture · ${langLabel(playback.lang)}`}
                  </button>
                  <button className={`btn btn-secondary${inList ? " on" : ""}`} onClick={onToggleList}>
                    {inList ? "✓ Dans ma liste" : (<><PlusIcon /> Ma liste</>)}
                  </button>
                  {extras?.trailer && (
                    <button className="btn btn-secondary" onClick={() => setTrailerOpen(true)}>
                      <FilmIcon />
                      Bande-annonce
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {isSeries && episodesLoading && seasons.length === 0 && (
          <section className="section">
            <div className="panel" aria-busy="true">
              <div className="panel-head">
                <h2 className="section-title">Épisodes</h2>
                <span className="panel-status">Chargement des épisodes…</span>
              </div>
              <EpisodeGridSkeleton />
            </div>
          </section>
        )}

        {isSeries && seasons.length > 0 && (
          <section className="section">
            <div className="panel">
              <div className="panel-head">
                <h2 className="section-title">Épisodes</h2>
                <div className="segmented noscroll" role="group" aria-label="Saisons">
                  {seasons.map((s) => (
                    <button
                      key={s.season}
                      type="button"
                      className={s.season === season ? "active" : ""}
                      aria-pressed={s.season === season}
                      onClick={() => onSelectEpisode(s.season, s.episodes[0] ?? 1)}
                    >
                      {s.season === 0 ? "Spéciaux" : `Saison ${s.season}`}
                    </button>
                  ))}
                </div>
              </div>
              <EpisodeGrid
                seriesId={sel.id}
                season={seasonObj?.season ?? season}
                episodes={seasonObj?.episodes || []}
                current={episode}
                watched={watched}
                fallbackImage={sel.backdrop ? tmdbImage(sel.backdrop, "w780") : null}
                onPick={(ep) => {
                  const s = seasonObj?.season ?? season;
                  onSelectEpisode(s, ep);
                  if (playable) onPlay(sel.id, { season: s, episode: ep });
                }}
              />
            </div>
          </section>
        )}

        {extras?.cast?.length > 0 && (
          <section className="section">
            <div className="section-head">
              <h2 className="section-title">Distribution</h2>
            </div>
            <CastRow cast={extras.cast} />
          </section>
        )}

        {recommendations.length > 0 && (
          <section className="section">
            <div className="section-head">
              <h2 className="section-title">Vous aimerez aussi</h2>
            </div>
            <div className="row noscroll">
              {recommendations.map((item) => (
                <PosterCard key={`${item.type}-${item.id}`} item={item} onOpen={(it) => onOpen(it.id, it)} />
              ))}
            </div>
          </section>
        )}
      </div>

      {trailerOpen && extras?.trailer && <TrailerModal trailer={extras.trailer} title={sel.title} onClose={closeTrailer} />}
    </main>
  );
}
