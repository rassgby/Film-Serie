"use client";
import { useEffect, useState } from "react";
import { BackIcon, RefreshIcon } from "./Icons";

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

  return (
    <div className="player">
      <div className="player-bar">
        <button className="player-back" onClick={onBack}>
          <BackIcon size={18} />
          Retour
        </button>

        {match?.isLive && (
          <span className="player-live-badge">
            <span className="live-dot" aria-hidden="true" />
            En direct
          </span>
        )}

        {sources.length > 1 && (
          <div className="player-seg" role="group" aria-label="Choix du flux">
            {sources.map((s, idx) => (
              <button
                key={s.id || idx}
                type="button"
                className={idx === sourceIdx ? "active" : ""}
                onClick={() => setSourceIdx(idx)}
              >
                {s.name || `Flux ${idx + 1}`}
              </button>
            ))}
          </div>
        )}

        <div className="player-title sport-player-title">
          {(away?.badge || home?.badge) && (
            <span className="sport-player-badges">
              {away?.badge && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={away.badge} alt="" />
              )}
              {home?.badge && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={home.badge} alt="" />
              )}
            </span>
          )}
          <span>{match ? match.title : "Live Sport"}</span>
          {match?.leagueName && <span className="sport-player-league">· {match.leagueName}</span>}
        </div>
      </div>

      <div className="player-stage">
        {currentSource ? (
          <>
            {showAdNotice && (
              <div className="ad-notice">
                <span>
                  Ce flux externe peut afficher des publicités tierces. Un bloqueur de publicités (ex. uBlock Origin) évite ce désagrément.
                </span>
                <button onClick={() => setShowAdNotice(false)} aria-label="Fermer">
                  ×
                </button>
              </div>
            )}
            <iframe
              key={currentSource.url}
              src={currentSource.url}
              title={match?.title || "Live Sport"}
              allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
              referrerPolicy="no-referrer"
              allowFullScreen
            />
          </>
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
                <div style={{ marginTop: 22, display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
                  {onRetry && (
                    <button type="button" className="btn btn-primary btn-sm" onClick={onRetry}>
                      <RefreshIcon size={14} />
                      Réessayer
                    </button>
                  )}
                  <button type="button" className="btn btn-secondary btn-sm" onClick={onBack}>
                    Retour au programme
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
