"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CloseIcon } from "./Icons";

// Compléments d'une fiche (casting, bande-annonce, recommandations) — /api/extras.
// Gardés pendant la visite : revenir sur une fiche déjà vue est instantané.
const extrasCache = new Map(); // "type:id" → { cast, trailer, recommendations, facts }
const EMPTY = { cast: [], trailer: null, recommendations: [], facts: null, collection: null };

export function useTitleExtras(id, type) {
  const key = `${type}:${id}`;
  const [extras, setExtras] = useState(() => extrasCache.get(key) || null);

  useEffect(() => {
    if (extrasCache.has(key)) {
      setExtras(extrasCache.get(key));
      return;
    }
    setExtras(null);
    let alive = true;
    fetch(`/api/extras?id=${id}&type=${type}`)
      .then((res) => (res.ok ? res.json() : EMPTY))
      .then((data) => {
        const value = { ...EMPTY, ...data };
        extrasCache.set(key, value);
        if (alive) setExtras(value);
      })
      .catch(() => alive && setExtras(EMPTY));
    return () => {
      alive = false;
    };
  }, [key, id, type]);

  return extras; // null pendant le chargement
}

/**
 * Bande-annonce YouTube en fenêtre par-dessus la page. Échap ou clic à côté pour fermer.
 * Rendue directement dans <body> : l'animation d'entrée de la page l'enfermerait sinon dans
 * son cadre (une animation de transform/filter crée un nouveau repère pour position: fixed).
 */
export function TrailerModal({ trailer, title, onClose }) {
  const closeRef = useRef(null);

  useEffect(() => {
    const previous = document.activeElement;
    closeRef.current?.focus();
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, [onClose]);

  return createPortal(
    <div className="trailer-overlay" role="dialog" aria-modal="true" aria-label={`Bande-annonce : ${title}`} onClick={onClose}>
      <div className="trailer-frame" onClick={(e) => e.stopPropagation()}>
        <button ref={closeRef} type="button" className="icon-btn trailer-close" aria-label="Fermer la bande-annonce" onClick={onClose}>
          <CloseIcon size={18} />
        </button>
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${trailer.key}?autoplay=1&rel=0&modestbranding=1`}
          title={trailer.name || `Bande-annonce : ${title}`}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        />
      </div>
    </div>,
    document.body
  );
}

function initials(name = "") {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

/** Rangée du casting : portraits ronds, nom et rôle. */
export function CastRow({ cast }) {
  return (
    <div className="row cast-row noscroll" role="list">
      {cast.map((p) => (
        <div key={p.id} className="cast-card" role="listitem">
          <div className="cast-photo">
            {p.photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.photo} alt="" loading="lazy" decoding="async" />
            ) : (
              <span aria-hidden="true">{initials(p.name)}</span>
            )}
          </div>
          <div className="cast-name">{p.name}</div>
          {p.character && <div className="cast-role">{p.character}</div>}
        </div>
      ))}
    </div>
  );
}
