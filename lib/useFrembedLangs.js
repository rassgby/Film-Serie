"use client";
import { useEffect, useState } from "react";

// Langues réellement disponibles sur frembed pour le film ou l'épisode affiché (/api/frembed-langs),
// gardées pour la session : revenir sur un épisode ne refait pas la requête.
const cache = new Map();

/**
 * Retourne { langs, pending } : langs = ["vf", "vostfr", "vo"] (sous-ensemble, [] = rien sur
 * frembed) ou null si la vérification a échoué ; pending tant que la réponse n'est pas là.
 * enabled = false (titre absent de frembed) : rien n'est demandé.
 */
export function useFrembedLangs({ type, tmdbId, season, episode, enabled = true }) {
  const key = enabled && tmdbId ? (type === "tv" ? `tv:${tmdbId}:${season}:${episode}` : `movie:${tmdbId}`) : null;
  const [state, setState] = useState(() => (key && cache.has(key) ? { key, langs: cache.get(key) } : null));

  useEffect(() => {
    if (!key) return;
    if (cache.has(key)) {
      setState({ key, langs: cache.get(key) });
      return;
    }
    let alive = true;
    const qs = type === "tv" ? `type=tv&id=${tmdbId}&sa=${season}&epi=${episode}` : `type=movie&id=${tmdbId}`;
    fetch(`/api/frembed-langs?${qs}`, { signal: AbortSignal.timeout(5000) })
      .then((res) => (res.ok ? res.json() : { langs: null }))
      .catch(() => ({ langs: null }))
      .then(({ langs }) => {
        const value = Array.isArray(langs) ? langs : null;
        if (value) cache.set(key, value);
        if (alive) setState({ key, langs: value });
      });
    return () => {
      alive = false;
    };
  }, [key, type, tmdbId, season, episode]);

  if (!key) return { langs: null, pending: false };
  const ready = state?.key === key;
  return { langs: ready ? state.langs : null, pending: !ready };
}
