"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { CheckIcon, FilmIcon, PlayIcon, PlusIcon, StarIcon } from "./Icons";
import { CastRow, TrailerModal, useTitleExtras } from "./DetailExtras";
import { tmdbImage } from "../lib/vidzy";
import { frembedLangsFor, playbackNotice, resolvePlayback } from "../lib/lang";
import { useFrembedLangs } from "../lib/useFrembedLangs";
import { useImageTone } from "../lib/useImageTone";
import PosterCard, { kindOf } from "./PosterCard";
import EpisodeList, { EpisodeListSkeleton, formatRuntime } from "./EpisodeList";
import { giantTitleSize } from "./HomeView";
import { collectionPath, isPlainClick } from "../lib/routes";

// Langues proposées, dans les mots de la maquette (« Langue du film »).
const LANG_OPTIONS = [
  { id: "vf", label: "Français" },
  { id: "vostfr", label: "VO sous-titrée" },
];

/** Titre noir de la carte : rempli à la largeur de la carte (unités cqw), sur 1 à 3 lignes. */
function cardTitleSize(title = "") {
  const len = Math.max(String(title).length, 3);
  const lines = len <= 9 ? 1 : len <= 22 ? 2 : 3;
  return `min(${lines === 1 ? 140 : lines === 2 ? 88 : 62}px, ${((175 * lines) / len).toFixed(1)}cqw)`;
}

// Même calcul pour la carte large de l'ordinateur, où le titre a toute la largeur pour lui.
function cardTitleSizeWide(title = "") {
  const len = Math.max(String(title).length, 3);
  const lines = len <= 26 ? 1 : len <= 54 ? 2 : 3;
  return `min(${lines === 1 ? 110 : lines === 2 ? 84 : 64}px, ${((175 * lines) / len).toFixed(1)}cqw)`;
}

function LanguagePicker({ lang, onLangChange, compact = false, missing = [], what = "ce film" }) {
  return (
    <div className={`lang-seg${compact ? " compact" : ""}`} role="group" aria-label="Langue de lecture">
      {LANG_OPTIONS.map(({ id, label }) => {
        const short = id === "vf" ? "VF" : "VOSTFR";
        const isMissing = missing.includes(id);
        return (
          <button
            key={id}
            type="button"
            className={`${lang === id ? "active" : ""}${isMissing ? " is-missing" : ""}`}
            aria-pressed={lang === id}
            title={isMissing ? `${short} indisponible pour ${what}` : undefined}
            onClick={() => onLangChange?.(id)}
          >
            {compact ? short : label}
          </button>
        );
      })}
    </div>
  );
}

// Résumé replié sur quelques lignes pour que la carte tienne dans l'écran, comme la maquette.
function Synopsis({ text, className = "film-overview", limit = 260 }) {
  const [open, setOpen] = useState(false);
  const long = text.length > limit;
  return (
    <div className={`${className}-wrap film-overview-wrap`}>
      <p className={`${className}${long && !open ? " clamped" : ""}`}>{text}</p>
      {long && (
        <button type="button" className="text-btn" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          {open ? "Réduire" : "Lire la suite"}
        </button>
      )}
    </div>
  );
}

/** Onglets de saisons : défilent quand il y en a beaucoup, la saison choisie restant visible. */
function SeasonTabs({ season, children }) {
  const ref = useRef(null);
  const [edge, setEdge] = useState({ overflow: false, end: false });
  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setEdge({ overflow: el.scrollWidth > el.clientWidth + 1, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 2 });
  }, []);
  useEffect(() => {
    const el = ref.current;
    const active = el?.querySelector("button.active");
    if (el && active) {
      // Position de la saison choisie dans la rangée elle-même (et non dans la page)
      const offset = active.getBoundingClientRect().left - el.getBoundingClientRect().left + el.scrollLeft;
      el.scrollLeft = Math.max(0, offset - el.clientWidth / 2 + active.offsetWidth / 2);
    }
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [season, measure]);
  return (
    <div
      ref={ref}
      className={`season-seg noscroll${edge.overflow ? " is-overflowing" : ""}${edge.end ? " at-end" : ""}`}
      role="group"
      aria-label="Saisons"
      onScroll={measure}
    >
      {children}
    </div>
  );
}

function languageCaption(playback, isSeries) {
  const notice = playbackNotice(playback, isSeries);
  if (notice) return notice;
  return playback.lang === "vf" ? "Version française." : "Version originale sous-titrée en français.";
}

function CircleActions({ inList, onToggleList, trailer, onTrailer, labeled = false }) {
  return (
    <>
      {trailer &&
        (labeled ? (
          <button type="button" className="btn btn-outline trailer-btn" onClick={onTrailer} title="Bande-annonce">
            <FilmIcon size={18} />
            <span className="trailer-btn-label">Bande-annonce</span>
          </button>
        ) : (
          <button type="button" className="round-btn round-btn-lg outline" onClick={onTrailer} aria-label="Bande-annonce" title="Bande-annonce">
            <FilmIcon size={19} />
          </button>
        ))}
      <button
        type="button"
        className={`round-btn round-btn-lg outline${inList ? " on" : ""}`}
        onClick={onToggleList}
        aria-pressed={inList}
        aria-label={inList ? "Retirer de ma liste" : "Ajouter à ma liste"}
        title={inList ? "Dans ma liste" : "Ajouter à ma liste"}
      >
        {inList ? <CheckIcon size={20} /> : <PlusIcon size={21} />}
      </button>
    </>
  );
}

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
  onOpenCollection,
  lang = "vf",
  onLangChange,
  onToneChange,
}) {
  const isSeries = sel.type === "tv";
  const seasons = sel.seasons || [];
  const seasonObj = isSeries ? seasons.find((s) => s.season === season) || seasons[0] : null;
  const playable = sel.playable !== false;
  // Ce qui sera réellement lu pour la langue choisie (et l'épisode sélectionné) : langues vérifiées
  // sur frembed pour ce film / cet épisode, l'étiquette publique servant en attendant.
  const listedOnFrembed =
    playable &&
    sel.provider === "frembed" &&
    (!isSeries || !sel.episodeLangs || Boolean(sel.episodeLangs[`${season}:${episode}`]));
  const { langs: exactLangs, pending: langsPending } = useFrembedLangs({
    type: sel.type,
    tmdbId: sel.tmdbId,
    season,
    episode,
    enabled: listedOnFrembed,
  });
  const frLangs = listedOnFrembed ? frembedLangsFor(sel, season, episode, exactLangs) : [];
  const playback = resolvePlayback(sel, lang, season, episode, frLangs);
  const missingLangs = langsPending ? [] : ["vf", "vostfr"].filter((l) => !frLangs.includes(l));
  const what = isSeries ? "cet épisode" : "ce film";
  // Série déjà commencée et épisode sélectionné = dernier lancé → « Reprendre ».
  const isResume = isSeries && resume && resume.season === season && resume.episode === episode;

  const extras = useTitleExtras(sel.id, sel.type);
  const facts = extras?.facts;
  const [trailerOpen, setTrailerOpen] = useState(false);
  const closeTrailer = useCallback(() => setTrailerOpen(false), []);

  const image = sel.backdrop ? tmdbImage(sel.backdrop, "w1280") : sel.poster ? tmdbImage(sel.poster, "w780") : null;
  const tone = useImageTone(sel.backdrop ? tmdbImage(sel.backdrop, "w300") : sel.poster ? tmdbImage(sel.poster, "w185") : null, "dark");
  useEffect(() => {
    onToneChange?.(tone);
  }, [tone, onToneChange]);

  const kind = isSeries ? "Série" : "Film";
  // Recommandations TMDB pour ce titre ; en attendant (ou à défaut), d'autres titres du catalogue.
  const recommendations = !extras
    ? []
    : extras.recommendations.length
      ? extras.recommendations.map((t) => ({ ...t, metaLine: `${t.year ? `${t.year} · ` : ""}${t.isAnime ? "Animé" : kind}` }))
      : similar;

  const seasonCount = facts?.seasonCount || seasons.filter((s) => s.season > 0).length;
  const metaParts = [
    sel.genres?.[0] || kindOf(sel),
    isSeries ? (seasonCount ? `${seasonCount} saison${seasonCount > 1 ? "s" : ""}` : null) : formatRuntime(facts?.runtime),
    sel.year,
    facts?.certification,
  ]
    .filter(Boolean);
  const ratingText = sel.rating ? sel.rating.toFixed(1).replace(".", ",") : null;
  const metaPills = (
    <ul className="meta-pills" aria-label="Informations">
      {metaParts.map((m) => (
        <li key={m}>{m}</li>
      ))}
      {ratingText && (
        <li className="is-rating" aria-label={`Note ${ratingText} sur 10`}>
          <StarIcon size={12} />
          {ratingText}
        </li>
      )}
    </ul>
  );

  const castNames = (extras?.cast || []).slice(0, 3).map((p) => p.name);
  const factRows = [
    facts?.makers?.length ? [isSeries ? "Création" : "Réalisation", facts.makers.join(", ")] : null,
    castNames.length ? ["Avec", castNames.join(", ")] : null,
  ].filter(Boolean);

  const playLabel = !playable
    ? "Lecture indisponible"
    : isSeries
      ? `${isResume ? "Reprendre" : "Regarder"} l'épisode ${episode}${seasons.length > 1 ? `, saison ${season}` : ""}`
      : "Regarder";

  return (
    <main className="detail">
      <section className={`detail-stage ${isSeries ? "is-series" : "is-film"} tone-${tone}`}>
        <div className="detail-media" aria-hidden="true" style={{ background: sel.bg }}>
          {image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={image} src={image} alt="" decoding="async" fetchPriority="high" />
          )}
        </div>
        <div className="detail-veil" aria-hidden="true" />

        {isSeries ? (
          <>
            <h1 className="series-giant" style={{ "--giant": giantTitleSize(sel.title, { width: 58, height: 34, max: 15 }) }}>
              {sel.title}
            </h1>

            <div className="series-panel glass-panel">
              {/* Titre dans la carte large de l'ordinateur (le titre géant ci-dessus sert sur téléphone) */}
              <h1
                className="film-title series-card-title"
                style={{ "--title-size": cardTitleSize(sel.title), "--title-size-wide": cardTitleSizeWide(sel.title) }}
              >
                {sel.title}
              </h1>
              <div className="series-head">
                {metaParts.length > 0 && metaPills}
                {sel.overview && <Synopsis key={sel.id} text={sel.overview} className="series-overview" limit={200} />}
              </div>

              <div className="series-side">
                <div className="season-bar">
                  {seasons.length > 1 ? (
                    <SeasonTabs season={season}>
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
                    </SeasonTabs>
                  ) : (
                    <span className="season-name">{seasonObj?.season === 0 ? "Spéciaux" : `Saison ${seasonObj?.season ?? season}`}</span>
                  )}
                  {seasonObj?.episodes?.length > 0 && (
                    <span className="season-count">
                      {seasonObj.episodes.length} épisode{seasonObj.episodes.length > 1 ? "s" : ""}
                    </span>
                  )}
                </div>

                <div className="ep-scroll noscroll">
                  {episodesLoading && seasons.length === 0 ? (
                    <EpisodeListSkeleton />
                  ) : seasons.length > 0 ? (
                    <EpisodeList
                      seriesId={sel.id}
                      season={seasonObj?.season ?? season}
                      episodes={seasonObj?.episodes || []}
                      current={episode}
                      watched={watched}
                      fallbackImage={sel.backdrop ? tmdbImage(sel.backdrop, "w300") : null}
                      onSelect={(ep) => onSelectEpisode(seasonObj?.season ?? season, ep)}
                      onPlay={(ep) => playable && onPlay(sel.id, { season: seasonObj?.season ?? season, episode: ep })}
                    />
                  ) : (
                    <p className="panel-note">Aucun épisode disponible pour le moment.</p>
                  )}
                </div>
              </div>

              <div className="series-foot">
                {playable ? (
                  <>
                    <LanguagePicker lang={lang} onLangChange={onLangChange} compact missing={missingLangs} what={what} />
                    <button type="button" className="btn btn-contrast series-play" onClick={() => onPlay(sel.id)}>
                      <PlayIcon size={17} />
                      {playLabel}
                    </button>
                    <span className="series-foot-actions">
                      <CircleActions inList={inList} onToggleList={onToggleList} trailer={extras?.trailer} onTrailer={() => setTrailerOpen(true)} />
                    </span>
                  </>
                ) : (
                  <p className="panel-note">La lecture est indisponible pour le moment.</p>
                )}
              </div>
              {playable && playback.reason && <p className="lang-caption">{languageCaption(playback, true)}</p>}
            </div>
          </>
        ) : (
          <div className="film-card glass-panel">
            <h1
              className="film-title"
              style={{ "--title-size": cardTitleSize(sel.title), "--title-size-wide": cardTitleSizeWide(sel.title) }}
            >
              {sel.title}
            </h1>
            <div className="film-main">
              {metaParts.length > 0 && metaPills}
              {facts?.tagline && <p className="film-tagline">« {facts.tagline} »</p>}
              {sel.overview && <Synopsis key={sel.id} text={sel.overview} />}
            </div>

            <div className="film-side">
              {factRows.length > 0 && (
                <dl className="fact-list">
                  {factRows.map(([k, v]) => (
                    <div key={k}>
                      <dt>{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
                </dl>
              )}

              <div className="film-bottom">
                {playable ? (
                  <div className="lang-block">
                    <span className="lang-label">Langue</span>
                    <LanguagePicker lang={lang} onLangChange={onLangChange} missing={missingLangs} what={what} />
                    <p className="lang-caption">{languageCaption(playback, false)}</p>
                  </div>
                ) : (
                  <p className="panel-note">La lecture est indisponible pour le moment — seules les informations du titre sont affichées.</p>
                )}

                <div className="film-actions">
                  <button type="button" className="btn btn-dark btn-grow" disabled={!playable} onClick={() => playable && onPlay(sel.id)}>
                    <PlayIcon size={17} />
                    {playLabel}
                  </button>
                  <CircleActions inList={inList} onToggleList={onToggleList} trailer={extras?.trailer} onTrailer={() => setTrailerOpen(true)} labeled />
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      <div className="container detail-more">
        {extras?.collection && onOpenCollection && (
          <section className="section">
            <a
              className="saga-banner"
              href={collectionPath(extras.collection)}
              onClick={(e) => {
                if (!isPlainClick(e)) return;
                e.preventDefault();
                onOpenCollection(extras.collection.slug);
              }}
            >
              <span className="saga-banner-art" aria-hidden="true">
                {extras.collection.backdrop && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={extras.collection.backdrop} alt="" loading="lazy" decoding="async" />
                )}
              </span>
              <span className="saga-banner-text">
                <span className="saga-banner-kicker">Fait partie de la collection</span>
                <span className="saga-banner-name">{extras.collection.name}</span>
              </span>
              <span className="btn btn-light saga-banner-cta">Voir tous les films</span>
            </a>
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
