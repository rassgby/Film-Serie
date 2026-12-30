"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronIcon, ExpandIcon, NextEpisodeIcon, ShrinkIcon } from "./Icons";
import { buildFrembedUrl } from "../lib/frembed";
import { ALT_PLAYERS, FALLBACK_PLAYER } from "../lib/vidsrc";
import { LANG_CHOICES, frembedVersionFor, langLabel, playbackNotice, resolvePlayback } from "../lib/lang";
import { tmdbImage } from "../lib/vidzy";

/** Plein écran sur le cadre du lecteur (l'iframe garde aussi son propre bouton). */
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
  const hasFrembed = sel.provider === "frembed";
  // Ce qu'il faut lire pour la langue choisie : frembed s'il a cette version, sinon un lecteur de secours.
  const playback = resolvePlayback(sel, lang, season, episode);
  const autoSource = playback.source === "frembed" ? "frembed" : FALLBACK_PLAYER.id;

  // Lecteur affiché : choisi automatiquement, l'utilisateur peut en changer à la main.
  const [source, setSource] = useState(autoSource);
  const [showLangNotice, setShowLangNotice] = useState(true);
  const [showAdNotice, setShowAdNotice] = useState(true);
  const isFrembed = source === "frembed";
  const altPlayer = isFrembed ? null : ALT_PLAYERS.find((p) => p.id === source) || FALLBACK_PLAYER;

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

  const src = useMemo(() => {
    if (isFrembed) return buildFrembedUrl({ type: sel.type, tmdbId: sel.tmdbId, season, episode });
    // Lecteurs de secours : VO, toujours avec sous-titres français demandés.
    return altPlayer.build({ type: sel.type, tmdbId: sel.tmdbId, season, episode });
  }, [isFrembed, altPlayer, sel.type, sel.tmdbId, season, episode]);

  // Serveurs proposés sous le lecteur, numérotés dans l'ordre : frembed (VF) en premier s'il a le titre.
  const players = (hasFrembed ? [{ id: "frembed", name: "Frembed", vf: true }, ...ALT_PLAYERS] : ALT_PLAYERS).map((p, i) => ({
    ...p,
    num: i + 1,
    label: `Serveur ${i + 1} (${p.name})`,
  }));
  const vfServer = players.find((p) => p.vf);
  const subsServer = players.find((p) => p.fallback);

  // Message de langue : explique ce que l'on entend réellement par rapport au choix.
  const frVersion = frembedVersionFor(sel, season, episode);
  const backToVf = playback.lang === "vf" && vfServer ? ` La VF est sur le Serveur ${vfServer.num}.` : "";
  let langNotice = null;
  if (source === autoSource) {
    langNotice = playbackNotice(playback, isSeries);
  } else if (isFrembed) {
    const what = isSeries ? "cet épisode" : "ce titre";
    if (frVersion === "vo") langNotice = `Le Serveur 1 propose ${what} en VO, sans sous-titres français.`;
    else if (frVersion && frVersion !== playback.lang) langNotice = `Le Serveur 1 propose ${what} en ${langLabel(frVersion)}.`;
  } else if (altPlayer.subtitles === false) {
    langNotice = `Ce serveur est en VO sans sous-titres français — le Serveur ${subsServer.num} les affiche d'office.${backToVf}`;
  } else if (altPlayer.subtitles === "menu") {
    langNotice = `Version originale : choisissez les sous-titres français dans le menu du lecteur (CC).${backToVf}`;
  } else if (playback.lang === "vf") {
    langNotice = `Ce serveur n'a pas de VF : lecture en VO sous-titrée français.${backToVf}`;
  } else {
    langNotice = playbackNotice({ ...playback, reason: "subs-fallback" }, isSeries);
  }
  const adNotice = isFrembed ? null : "Ce serveur peut afficher des publicités tierces (uBlock Origin conseillé).";
  const notices = [showLangNotice && langNotice, showAdNotice && adNotice].filter(Boolean);
  // Langue réellement entendue avec le serveur affiché.
  const nowPlayingLabel = isFrembed
    ? frVersion === "vo"
      ? "VO"
      : langLabel(frVersion || playback.lang)
    : altPlayer.subtitles === "fr"
      ? "VOSTFR"
      : "VO";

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
            {p.vf && <span className="server-tag">VF</span>}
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
