"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { BackIcon, NextEpisodeIcon } from "./Icons";
import { buildFrembedUrl } from "../lib/frembed";
import { ALT_PLAYERS } from "../lib/vidsrc";
import { LANG_CHOICES, frembedLangFor, langLabel, playbackNotice, resolvePlayback } from "../lib/lang";

export default function PlayerView({ sel, season, episode, lang = "vf", accent, onBack, onNext, onLangChange }) {
  const isSeries = sel.type === "tv";
  const hasFrembed = sel.provider === "frembed";
  // Ce qu'il faut lire pour la langue choisie : frembed s'il a cette version, sinon un lecteur de secours.
  const playback = resolvePlayback(sel, lang, season, episode);
  const autoSource = playback.source === "frembed" ? "frembed" : ALT_PLAYERS[0].id;

  // Lecteur affiché : choisi automatiquement, l'utilisateur peut en changer à la main.
  const [source, setSource] = useState(autoSource);
  const [showLangNotice, setShowLangNotice] = useState(true);
  const [showAdNotice, setShowAdNotice] = useState(true);
  const isFrembed = source === "frembed";
  const altPlayer = isFrembed ? null : ALT_PLAYERS.find((p) => p.id === source) || ALT_PLAYERS[0];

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
    // Lecteurs de secours : VO, avec sous-titres français demandés si on lit en VOSTFR.
    return altPlayer.build({ type: sel.type, tmdbId: sel.tmdbId, season, episode, lang: playback.lang });
  }, [isFrembed, altPlayer, sel.type, sel.tmdbId, season, episode, playback.lang]);

  // Message de langue : explique ce que l'on entend réellement par rapport au choix.
  let langNotice = null;
  if (source === autoSource) {
    langNotice = playbackNotice(playback, isSeries);
  } else if (isFrembed) {
    const fr = frembedLangFor(sel, season, episode);
    if (fr && fr !== playback.lang) langNotice = `Le Lecteur 1 propose ${isSeries ? "cet épisode" : "ce titre"} en ${langLabel(fr)}.`;
  } else if (playback.lang === "vf") {
    langNotice = "Les lecteurs de secours n'ont pas de VF (lecture en VO) — repassez sur le Lecteur 1 pour la VF.";
  } else if (!altPlayer.subtitlesFr) {
    langNotice = "Ce lecteur ne propose pas de sous-titres français — choisissez le Lecteur 2 ou 3 pour la VOSTFR.";
  } else {
    langNotice = playbackNotice({ ...playback, reason: "subs-fallback" }, isSeries);
  }
  const adNotice = isFrembed ? null : "Ce lecteur peut afficher des publicités tierces (uBlock Origin conseillé).";
  const notices = [showLangNotice && langNotice, showAdNotice && adNotice].filter(Boolean);
  // Langue réellement entendue avec le lecteur affiché.
  const nowPlayingLabel = isFrembed
    ? langLabel(frembedLangFor(sel, season, episode) || playback.lang)
    : playback.lang === "vostfr" && altPlayer.subtitlesFr
      ? "VOSTFR"
      : "VO";

  const players = hasFrembed
    ? [{ id: "frembed", label: "Lecteur 1" }, ...ALT_PLAYERS]
    : ALT_PLAYERS.map((p, i) => ({ ...p, label: `Lecteur ${i + 1}` }));

  return (
    <div className="player">
      <div className="player-bar">
        <button className="player-back" onClick={onBack}>
          <BackIcon size={18} />
          Retour
        </button>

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

        {/* Choix du lecteur */}
        <div className="player-seg">
          {players.map((p) => (
            <button
              key={p.id}
              type="button"
              className={source === p.id ? "active" : ""}
              aria-pressed={source === p.id}
              onClick={() => {
                setSource(p.id);
                setShowLangNotice(true);
                setShowAdNotice(true);
              }}
            >
              {p.label}
            </button>
          ))}
        </div>

        {isSeries && hasNext && (
          <button className="player-next" onClick={goNext}>
            Épisode suivant
            <NextEpisodeIcon size={15} />
          </button>
        )}

        <div className="player-title">
          {sel.title}
          {isSeries ? ` — S${season} · E${episode}` : ""} · {nowPlayingLabel}
        </div>
      </div>

      <div className="player-stage">
        {notices.length > 0 && (
          <div className="ad-notice">
            <span>{notices.join(" ")}</span>
            <button
              onClick={() => {
                setShowLangNotice(false);
                setShowAdNotice(false);
              }}
              aria-label="Fermer"
            >
              ×
            </button>
          </div>
        )}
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
    </div>
  );
}
