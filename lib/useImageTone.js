"use client";
import { useEffect, useState } from "react";

// Ton d'une image (« light » ou « dark »), pour poser par-dessus du verre clair et du texte
// sombre, ou l'inverse — comme la maquette Seetaan, où l'interface prend la teinte de l'image.
// On lit une vignette réduite dans un petit canvas : les images TMDB autorisent le CORS. Si
// l'image refuse (autre domaine sans CORS), on garde la valeur par défaut.

const toneCache = new Map(); // url → "light" | "dark"
const LIGHT_THRESHOLD = 0.58;

function measure(img) {
  const w = 32;
  const h = 18;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  let sum = 0;
  for (let i = 0; i < data.length; i += 4) {
    sum += (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
  }
  return sum / (w * h);
}

export function useImageTone(url, fallback = "dark") {
  const [tone, setTone] = useState(() => (url && toneCache.get(url)) || fallback);

  useEffect(() => {
    if (!url) {
      setTone(fallback);
      return;
    }
    if (toneCache.has(url)) {
      setTone(toneCache.get(url));
      return;
    }
    let alive = true;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => {
      try {
        const value = measure(img) > LIGHT_THRESHOLD ? "light" : "dark";
        toneCache.set(url, value);
        if (alive) setTone(value);
      } catch {
        toneCache.set(url, fallback);
        if (alive) setTone(fallback);
      }
    };
    img.onerror = () => alive && setTone(fallback);
    // Adresse distincte : la même image, déjà affichée sans CORS (vignettes), est en cache
    // sans en-tête Access-Control-Allow-Origin (TMDB n'envoie pas « Vary: Origin »).
    img.src = `${url}${url.includes("?") ? "&" : "?"}tone`;
    return () => {
      alive = false;
    };
  }, [url, fallback]);

  return tone;
}
