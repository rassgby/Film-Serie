"use client";
import { useEffect, useRef, useState } from "react";
import { ChevronIcon, ExpandIcon, RefreshIcon, ShrinkIcon } from "./Icons";
import { useFullscreen } from "./PlayerView";

function kickoff(timestamp) {
  if (!timestamp) return "Bientôt";
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "Bientôt";
  return date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}

export default function SportPlayerView({ match, loading = false, onBack, onRetry }) {
  const sources = match?.sources?.length
    ? match.sources
    : match?.iframeUrl
    ? [{ id: "default", name: "Stream1", url: match.iframeUrl }]
    : [];

  const [sourceIdx, setSourceIdx] = useState(0);
  const [showAdNotice, setShowAdNotice] = useState(true);

  useEffect(() => {
    setSourceIdx(0);
  }, [match?.id]);

  // Bloque les popups window.open déclenchées par les lecteurs tiers
  useEffect(() => {
    const originalOpen = window.open;
    window.open = function () {
      return null;
    };
    return () => {
      window.open = originalOpen;
    };
  }, []);

  const currentSource = sources[Math.min(sourceIdx, Math.max(sources.length - 1, 0))] || null;
  const home = match?.teams?.home;
  const away = match?.teams?.away;

  const stageRef = useRef(null);
  const [fullscreen, toggleFullscreen] = useFullscreen(stageRef);
  // Les noms des deux équipes en grand, de part et d'autre d'une pastille de verre (maquette).
  const names = home?.name && away?.name ? [home.name, away.name] : null;
  // Taille des noms : aussi grande que possible sur une seule ligne (maquette « Dakar · Abidjan »).
  const nameSize = names ? `clamp(28px, ${(118 / (names[0].length + names[1].length + 6)).toFixed(2)}vw, 92px)` : undefined;

  return (
    <div className="player sport-player">
      <div className="player-backdrop" aria-hidden="true" style={{ background: match?.bg }}>
        {match?.thumbnail && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={match.thumbnail} alt="" />
        )}
      </div>

      <div className="player-bar">
        <button className="glass-pill back-pill" onClick={onBack}>
          <ChevronIcon dir="left" size={18} />
          Direct
        </button>

        <div className="player-tools">
          {sources.length > 1 && (
            <div className="player-seg" role="group" aria-label="Choix du flux">
              {sources.map((s, idx) => (
                <button
                  key={s.id || idx}
                  type="button"
                  className={idx === sourceIdx ? "active" : ""}
                  aria-pressed={idx === sourceIdx}
                  onClick={() => setSourceIdx(idx)}
                >
                  {s.name || `Flux ${idx + 1}`}
                </button>
              ))}
            </div>
          )}
          {currentSource && (
            <button
              type="button"
              className="round-btn"
              onClick={toggleFullscreen}
              aria-label={fullscreen ? "Quitter le plein écran" : "Plein écran"}
              title={fullscreen ? "Quitter le plein écran" : "Plein écran"}
            >
              {fullscreen ? <ShrinkIcon size={18} /> : <ExpandIcon size={18} />}
            </button>
          )}
        </div>
      </div>

      <div className="match-head">
        {match?.leagueName && (
          <span className="match-league">
            {match.leagueIcon && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={match.leagueIcon} alt="" />
            )}
            {match.leagueName}
          </span>
        )}
        {names ? (
          <h1 className="match-title" style={{ fontSize: nameSize }}>
            <span className="match-team">
              {home.badge && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={home.badge} alt="" />
              )}
              {names[0]}
            </span>
            <span className="match-pill" suppressHydrationWarning>
              <span className="match-pill-text">
                {match.isLive ? (
                  <>
                    <span className="live-dot" aria-hidden="true" />
                    En direct
                  </>
                ) : (
                  kickoff(match.date)
                )}
              </span>
            </span>
            <span className="match-team">
              {names[1]}
              {away.badge && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={away.badge} alt="" />
              )}
            </span>
          </h1>
        ) : (
          <h1 className="match-title single">{match ? match.title : "Direct"}</h1>
        )}
      </div>

      <div className="player-stage" ref={stageRef}>
        {currentSource ? (
          <iframe
            key={currentSource.url}
            src={currentSource.url}
            title={match?.title || "Direct"}
            allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
            referrerPolicy="no-referrer"
            allowFullScreen
          />
        ) : (
          <div className="sport-player-empty">
            <div className="empty">
              <h2>{loading ? "Chargement du flux…" : "Flux indisponible"}</h2>
              <p>
                {loading
                  ? "Nous récupérons le lien de diffusion pour ce match."
                  : "Ce match n'est pas disponible actuellement ou a expiré du programme."}
              </p>
              {!loading && (
                <div className="empty-actions">
                  {onRetry && (
                    <button type="button" className="btn btn-dark btn-sm" onClick={onRetry}>
                      <RefreshIcon size={14} />
                      Réessayer
                    </button>
                  )}
                  <button type="button" className="btn btn-outline btn-sm" onClick={onBack}>
                    Retour au programme
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {currentSource && showAdNotice && (
        <div className="player-foot">
          <span className="player-notice">
            <span>Ce flux externe peut afficher des publicités tierces — un bloqueur (ex. uBlock Origin) évite ce désagrément.</span>
            <button type="button" onClick={() => setShowAdNotice(false)} aria-label="Masquer le message">
              ×
            </button>
          </span>
        </div>
      )}
    </div>
  );
}
