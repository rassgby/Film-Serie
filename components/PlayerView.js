"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { BackIcon, NextEpisodeIcon } from "./Icons";
import { buildEmbedUrl } from "../lib/vidzy";
import { ALT_PLAYERS } from "../lib/vidsrc";

export default function PlayerView({ sel, season, episode, lang = "vf", accent, onBack, onNext, onLangChange }) {
  const [selectedLang, setSelectedLang] = useState(lang);
  // Lecteur choisi : "vidzy" (VF/VOSTFR) ou un lecteur de secours de ALT_PLAYERS
  const [source, setSource] = useState(sel.provider === "vidsrc" ? "vidsrc" : "vidzy");
  const [showAdNotice, setShowAdNotice] = useState(source !== "vidzy");
  const isVidzy = source === "vidzy";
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
    if (!isVidzy) {
      const originalOpen = window.open;
      window.open = function () {
        return null;
      };
      return () => {
        window.open = originalOpen;
      };
    }
  }, [isVidzy]);

  const src = useMemo(() => {
    if (!isVidzy) {
      const alt = ALT_PLAYERS.find((p) => p.id === source) || ALT_PLAYERS[0];
      return alt.build({ type: sel.type, tmdbId: sel.tmdbId, season, episode });
    }
    return buildEmbedUrl({
      type: sel.type,
      tmdbId: sel.tmdbId,
      season,
      episode,
      lang: selectedLang.toLowerCase(),
      color: accent,
      autoplay: true,
      autonext: false,
      info: ["title", "year"],
    });
  }, [source, sel.type, sel.tmdbId, season, episode, selectedLang, accent]);

  const languages = (sel.languages && sel.languages.length > 0) ? sel.languages : ["vf", "vostfr"];

  return (
    <div className="player">
      <div className="player-bar">
        <button className="player-back" onClick={onBack}>
          <BackIcon size={18} />
          Retour
        </button>

        {/* Langue VF / VOSTFR */}
        {isVidzy && (
          <div className="player-seg upper">
            {languages.map((l) => (
              <button
                key={l}
                className={selectedLang.toLowerCase() === l.toLowerCase() ? "active" : ""}
                onClick={() => {
                  setSelectedLang(l.toLowerCase());
                  onLangChange?.(l.toLowerCase());
                }}
              >
                {l}
              </button>
            ))}
          </div>
        )}

        {/* Choix du lecteur */}
        <div className="player-seg">
          {(sel.provider === "vidsrc"
            ? ALT_PLAYERS.map((p, i) => ({ ...p, label: `Lecteur ${i + 1}` }))
            : [{ id: "vidzy", label: "Lecteur 1" }, ...ALT_PLAYERS]
          ).map((p) => (
            <button
              key={p.id}
              className={source === p.id ? "active" : ""}
              onClick={() => {
                setSource(p.id);
                setShowAdNotice(p.id !== "vidzy");
              }}
            >
              {p.label}
            </button>
          ))}
        </div>

        {sel.type === "tv" && hasNext && (
          <button className="player-next" onClick={goNext}>
            Épisode suivant
            <NextEpisodeIcon size={15} />
          </button>
        )}

        <div className="player-title">
          {sel.title}
          {sel.type === "tv" ? ` — S${season} · E${episode}` : ""}
        </div>
      </div>

      <div className="player-stage">
        {showAdNotice && (
          <div className="ad-notice">
            <span>
              Ce lecteur peut afficher des publicités tierces. Un bloqueur de publicités (ex. uBlock Origin) évite ce désagrément.
            </span>
            <button onClick={() => setShowAdNotice(false)} aria-label="Fermer">
              ×
            </button>
          </div>
        )}
        <iframe
          key={src}
          src={src}
          title={sel.title}
          allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
          sandbox={isVidzy ? "allow-scripts allow-same-origin allow-forms allow-presentation" : undefined}
          referrerPolicy="no-referrer"
          allowFullScreen
        />
      </div>
    </div>
  );
}
