"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronIcon, ExpandIcon, NextEpisodeIcon, ShrinkIcon } from "./Icons";
import { buildFrembedUrl } from "../lib/frembed";
import { ALT_PLAYERS, FALLBACK_PLAYER } from "../lib/vidsrc";
import { LANG_CHOICES, SUBS_HINT, frembedLangsFor, normalizeLang, playbackNotice, resolvePlayback } from "../lib/lang";
import { useFrembedLangs } from "../lib/useFrembedLangs";
import { tmdbImage } from "../lib/vidzy";

/** Plein écran sur le cadre du lecteur (l'iframe garde aussi son propre bouton). */
const VERSION_LABEL = { vf: "VF", vostfr: "VOSTFR", vo: "VO" };

export function useFullscreen(ref) {
  const [active, setActive] = useState(false);
  useEffect(() => {
    const onChange = () => setActive(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);
  const toggle = () => {
    if (document.fullscreenElement) document.exitFullscreen?.();
    else ref.current?.requestFullscreen?.().catch(() => {});
  };
  return [active, toggle];
}

export default function PlayerView({ sel, season, episode, lang = "vf", accent, onBack, onNext, onLangChange }) {
  const isSeries = sel.type === "tv";
  const prefLang = normalizeLang(lang) || "vf";
  const what = isSeries ? "cet épisode" : "ce film";

  // Langues réellement présentes sur frembed pour ce film / cet épisode (vérifiées avant d'ouvrir
  // le lecteur). Un épisode absent de la liste frembed n'est pas vérifié : il n'y est pas.
  const listedOnFrembed =
    sel.provider === "frembed" && (!isSeries || !sel.episodeLangs || Boolean(sel.episodeLangs[`${season}:${episode}`]));
  const { langs: exactLangs, pending: langsPending } = useFrembedLangs({
    type: sel.type,
    tmdbId: sel.tmdbId,
    season,
    episode,
    enabled: listedOnFrembed,
  });
  const frLangs = listedOnFrembed ? frembedLangsFor(sel, season, episode, exactLangs) : [];
  const hasFrembed = frLangs.length > 0;
  // Ce qu'il faut lire pour la langue choisie : frembed s'il a cette version, sinon le mieux possible.
  const playback = resolvePlayback({ ...sel, provider: hasFrembed ? "frembed" : sel.provider }, prefLang, season, episode, frLangs);
  const autoSource = playback.source === "frembed" ? "frembed" : FALLBACK_PLAYER.id;

  // Lecteur affiché : choisi automatiquement, l'utilisateur peut en changer à la main.
  const [source, setSource] = useState(autoSource);
  const [showLangNotice, setShowLangNotice] = useState(true);
  const [showAdNotice, setShowAdNotice] = useState(true);
  const isFrembed = source === "frembed";

  // Animés : id AniList pour le serveur Videasy Anime (cherché une fois par saison, en cache CDN).
  const isAnime = Boolean(sel.isAnime);
  const animeKey = isAnime ? `${sel.type}:${sel.tmdbId}:${isSeries ? season : 0}` : null;
  const [anime, setAnime] = useState(null); // { key, anilist } ; anilist null = introuvable
  useEffect(() => {
    if (!animeKey) return;
    let alive = true;
    fetch(`/api/anime-id?type=${sel.type}&id=${sel.tmdbId}${isSeries ? `&season=${season}` : ""}`)
      .then((res) => (res.ok ? res.json() : { anilist: null }))
      .then((data) => alive && setAnime({ key: animeKey, anilist: data?.anilist || null }))
      .catch(() => alive && setAnime({ key: animeKey, anilist: null }));
    return () => {
      alive = false;
    };
  }, [animeKey, sel.type, sel.tmdbId, isSeries, season]);
  const animeState = anime?.key === animeKey ? anime : null; // null tant que la recherche tourne
  const anilist = animeState?.anilist || null;

  // Serveurs de secours proposés : Videasy seulement pour un animé trouvé sur AniList.
  const altPlayers = ALT_PLAYERS.filter((p) => !p.animeOnly || (isAnime && !(animeState && !anilist)));
  const altPlayer = isFrembed ? null : altPlayers.find((p) => p.id === source) || FALLBACK_PLAYER;
  // Animé introuvable sur AniList alors que Videasy était choisi : retour au lecteur automatique.
  const sourceHidden = !isFrembed && !altPlayers.some((p) => p.id === source);
  useEffect(() => {
    if (sourceHidden) setSource(autoSource);
  }, [sourceHidden, autoSource]);

  // Nouveau titre, épisode ou langue : on repart du lecteur qui sert cette langue.
  useEffect(() => {
    setSource(autoSource);
    setShowLangNotice(true);
    setShowAdNotice(true);
  }, [sel.id, season, episode, autoSource]);

  // onNext change d'identité à chaque rendu du parent : on le garde dans une ref.
  const onNextRef = useRef(onNext);
  onNextRef.current = onNext;
  const hasNext = Boolean(onNext);

  // Pas de proposition automatique : l'iframe ne donne pas la position de lecture, donc toute
  // estimation par minuteur tombait au mauvais moment (pause, retour en arrière...). Seul le
  // bouton "Épisode suivant" change d'épisode.
  function goNext() {
    onNextRef.current?.();
  }

  // Block window.open popups on sources that reject the HTML iframe sandbox attribute
  useEffect(() => {
    if (!isFrembed) {
      const originalOpen = window.open;
      window.open = function () {
        return null;
      };
      return () => {
        window.open = originalOpen;
      };
    }
  }, [isFrembed]);

  // Version lancée sur frembed : celle choisie automatiquement, sinon (Serveur 1 choisi à la main)
  // la langue demandée si frembed l'a, à défaut la première qu'il propose.
  const frembedVersion =
    source === autoSource && playback.source === "frembed"
      ? playback.version
      : frLangs.includes(prefLang)
        ? prefLang
        : frLangs[0] || "vf";

  const src = useMemo(() => {
    if (langsPending) return null; // on attend de savoir quelles versions frembed propose
    if (isFrembed) return buildFrembedUrl({ type: sel.type, tmdbId: sel.tmdbId, season, episode, version: frembedVersion });
    return altPlayer.build({ type: sel.type, tmdbId: sel.tmdbId, season, episode, anilist });
  }, [langsPending, isFrembed, frembedVersion, altPlayer, sel.type, sel.tmdbId, season, episode, anilist]);

  // Serveurs proposés sous le lecteur, numérotés dans l'ordre : frembed en premier s'il a cet
  // épisode, avec les versions qu'il propose.
  const players = (hasFrembed ? [{ id: "frembed", name: "Frembed", langs: frLangs }, ...altPlayers] : altPlayers).map((p, i) => ({
    ...p,
    num: i + 1,
    label: `Serveur ${i + 1} (${p.name})`,
  }));

  // Message de langue : dit ce que l'on entend réellement, et ce qui manque.
  const prefLabel = VERSION_LABEL[prefLang];
  let langNotice = null;
  if (source === autoSource) {
    langNotice = playbackNotice(playback, isSeries);
  } else if (isFrembed) {
    if (frembedVersion !== prefLang) {
      langNotice =
        frembedVersion === "vo"
          ? `${prefLabel} indisponible sur le Serveur 1 pour ${what} — il n'a que la VO, sans sous-titres.`
          : `${prefLabel} indisponible sur le Serveur 1 pour ${what} — lecture en ${VERSION_LABEL[frembedVersion]}.`;
    }
  } else {
    const vo = altPlayer.subtitles === false ? "ce serveur est en VO, sans sous-titres français" : `ce serveur est en VO : ${SUBS_HINT}`;
    langNotice = frLangs.includes(prefLang)
      ? `${vo.charAt(0).toUpperCase()}${vo.slice(1)}. La ${prefLabel} est sur le Serveur 1.`
      : `${prefLabel} indisponible pour ${what} — ${vo}.`;
  }
  const adNotice = isFrembed ? null : "Ce serveur peut afficher des publicités tierces (uBlock Origin conseillé).";
  const notices = [showLangNotice && langNotice, showAdNotice && adNotice].filter(Boolean);
  // Langue réellement entendue avec le serveur affiché.
  const nowPlayingLabel = isFrembed ? VERSION_LABEL[frembedVersion] : "VO";

  // Le serveur choisi reste visible dans la rangée (qui défile à l'horizontale).
  const serversRef = useRef(null);
  useEffect(() => {
    const row = serversRef.current;
    const active = row?.querySelector(".server-pill.active");
    if (!row || !active) return;
    const left = active.offsetLeft - (row.clientWidth - active.offsetWidth) / 2;
    row.scrollTo({ left: Math.max(0, left), behavior: "smooth" });
  }, [source]);

  const stageRef = useRef(null);
  const [fullscreen, toggleFullscreen] = useFullscreen(stageRef);
  const backdrop = sel.backdrop ? tmdbImage(sel.backdrop, "w780") : sel.poster ? tmdbImage(sel.poster, "w500") : null;

  return (
    <div className="player">
      <div className="player-backdrop" aria-hidden="true" style={{ background: sel.bg }}>
        {backdrop && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={backdrop} alt="" />
        )}
      </div>

      <div className="player-bar">
        <button className="glass-pill back-pill" onClick={onBack}>
          <ChevronIcon dir="left" size={18} />
          <span className="player-back-title">{sel.title}</span>
        </button>

        <div className="player-tools">
          {/* Langue VF / VOSTFR */}
          <div className="player-seg upper" role="group" aria-label="Langue">
            {LANG_CHOICES.map(({ id: l, label }) => {
              const missing = !langsPending && !frLangs.includes(l);
              return (
                <button
                  key={l}
                  type="button"
                  className={`${lang === l ? "active" : ""}${missing ? " is-missing" : ""}`}
                  aria-pressed={lang === l}
                  title={missing ? `${label} indisponible pour ${what}` : undefined}
                  onClick={() => onLangChange?.(l)}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {isSeries && hasNext && (
            <button className="glass-pill" onClick={goNext}>
              Épisode suivant
              <NextEpisodeIcon size={15} />
            </button>
          )}

          <button
            type="button"
            className="round-btn"
            onClick={toggleFullscreen}
            aria-label={fullscreen ? "Quitter le plein écran" : "Plein écran"}
            title={fullscreen ? "Quitter le plein écran" : "Plein écran"}
          >
            {fullscreen ? <ShrinkIcon size={18} /> : <ExpandIcon size={18} />}
          </button>
        </div>
      </div>

      <div className="player-stage" ref={stageRef}>
        {!src ? (
          <div className="player-waiting">
            <span className="player-waiting-spinner" aria-hidden="true" />
            {langsPending ? "Vérification des versions disponibles…" : "Recherche de cet animé sur ce serveur…"}
          </div>
        ) : (
        <iframe
          key={src}
          src={src}
          title={sel.title}
          allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
          // frembed prévoit d'être intégré en iframe sandboxée (bloque ses pop-ups publicitaires).
          sandbox={isFrembed ? "allow-scripts allow-same-origin allow-forms allow-presentation" : undefined}
          referrerPolicy="no-referrer"
          allowFullScreen
        />
        )}
      </div>

      <div className="player-servers" ref={serversRef} role="group" aria-label="Serveurs">
        {players.map((p) => (
          <button
            key={p.id}
            type="button"
            className={`server-pill${source === p.id ? " active" : ""}`}
            aria-pressed={source === p.id}
            onClick={() => {
              setSource(p.id);
              setShowLangNotice(true);
              setShowAdNotice(true);
            }}
          >
            {p.label}
            {p.langs?.map((l) => (
              <span key={l} className="server-tag">
                {VERSION_LABEL[l]}
              </span>
            ))}
          </button>
        ))}
      </div>

      <div className="player-foot">
        <span className="player-now">
          {sel.title}
          {isSeries ? ` — saison ${season}, épisode ${episode}` : ""}
          <span className="player-now-lang">{nowPlayingLabel}</span>
        </span>
        {notices.length > 0 && (
          <span className="player-notice">
            <span>{notices.join(" ")}</span>
            <button
              type="button"
              onClick={() => {
                setShowLangNotice(false);
                setShowAdNotice(false);
              }}
              aria-label="Masquer le message"
            >
              ×
            </button>
          </span>
        )}
      </div>
    </div>
  );
}
