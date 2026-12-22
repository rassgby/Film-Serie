// Helpers partagés pour gérer le choix de langue (VF / VOSTFR) sur les films, séries et animés.
//
// Sources : frembed (lecteur 1) a, pour chaque film ou épisode, une seule version : VF ou VOSTFR
// (parfois VO sans sous-titres, traitée comme absente).
// Les lecteurs de secours (VidSrc & co) n'ont que la VO, avec sous-titres français à la demande.
// Donc : la VF n'existe que là où frembed l'a ; la VOSTFR est toujours possible (frembed si
// c'est sa version, sinon VO + sous-titres FR sur un lecteur de secours).

export const LANG_CHOICES = [
  { id: "vf", label: "VF" },
  { id: "vostfr", label: "VOSTFR" },
];

// La VOSTFR étant possible partout, seul le filtre « VF » a un sens.
export const LANG_FILTER_CHOICES = [
  { id: "all", label: "Toutes" },
  { id: "vf", label: "VF" },
];

export function normalizeLang(value) {
  const s = String(value || "").toLowerCase().trim();
  if (s === "vf" || s === "fr" || s === "french" || s === "truefrench") return "vf";
  if (s === "vostfr" || s === "vo" || s === "sub" || s === "subfr") return "vostfr";
  return null;
}

/** Retourne les langues normalisées et dédupliquées connues pour un titre (ex. ["vf", "vostfr"]). */
export function getKnownLanguages(item) {
  const raw = Array.isArray(item?.languages) ? item.languages : [];
  const seen = new Set();
  const out = [];
  for (const entry of raw) {
    const n = normalizeLang(entry);
    if (n && !seen.has(n)) {
      seen.add(n);
      out.push(n);
    }
  }
  return out;
}

/**
 * Version proposée par frembed pour ce film / cet épisode : "vf" | "vostfr" | "vo" (VO sans
 * sous-titres français), ou null s'il ne l'a pas.
 */
export function frembedVersionFor(item, season, episode) {
  if (!item || item.provider !== "frembed") return null;
  const raw =
    item.type === "tv" && item.episodeLangs && typeof item.episodeLangs === "object"
      ? [item.episodeLangs[`${season}:${episode}`]]
      : // Épisodes pas encore chargés : on se fie aux langues du titre.
        Array.isArray(item.languages)
        ? item.languages
        : [];
  for (const entry of raw) {
    // normalizeLang range « vo » avec la VOSTFR (choix de l'utilisateur) : pas ici, une VO
    // frembed n'a pas de sous-titres français.
    if (String(entry || "").toLowerCase().trim() === "vo") return "vo";
    const n = normalizeLang(entry);
    if (n) return n;
  }
  return null;
}

/** Version frembed utilisable pour la langue choisie ("vf" | "vostfr"), ou null (absent, ou VO sans sous-titres). */
export function frembedLangFor(item, season, episode) {
  const version = frembedVersionFor(item, season, episode);
  return version === "vo" ? null : version;
}

/**
 * Ce que l'on lit réellement pour la langue demandée.
 *   lang   : "vf" | "vostfr" — langue effective
 *   source : "frembed" | "vidsrc" — lecteur à utiliser
 *   reason : null | "vf-missing" (VF indisponible → VOSTFR) | "subs-fallback" (VOSTFR via VO + sous-titres FR)
 */
export function resolvePlayback(item, preferred = "vf", season = 1, episode = 1) {
  const pref = normalizeLang(preferred) || "vf";
  const fr = frembedLangFor(item, season, episode);

  if (fr === pref) return { lang: pref, source: "frembed", reason: null };
  if (pref === "vf") {
    // Pas de VF : on se rabat sur la VOSTFR, de frembed si possible.
    return fr === "vostfr"
      ? { lang: "vostfr", source: "frembed", reason: "vf-missing" }
      : { lang: "vostfr", source: "vidsrc", reason: "vf-missing" };
  }
  // VOSTFR demandée mais frembed n'a que la VF (ou rien) : VO + sous-titres FR en secours.
  return { lang: "vostfr", source: "vidsrc", reason: "subs-fallback" };
}

/** Langue effective pour la lecture (voir resolvePlayback). */
export function resolveEffectiveLang(item, preferred = "vf", season = 1, episode = 1) {
  return resolvePlayback(item, preferred, season, episode).lang;
}

/** Indique si le titre est disponible dans la langue demandée. */
export function hasLanguage(item, lang) {
  const target = normalizeLang(lang);
  if (!target || target === "vostfr") return true; // VOSTFR toujours possible
  return getKnownLanguages(item).includes(target);
}

/** Libellé court pour badge de carte (ex. "VF", "VOSTFR", "VF · VOSTFR"). */
export function formatLangBadge(item) {
  if (item?.provider !== "frembed") return undefined;
  const known = getKnownLanguages(item);
  if (known.length === 0) return undefined;
  return known.map((l) => l.toUpperCase()).join(" · ");
}

export function langLabel(lang) {
  return (normalizeLang(lang) || "vf").toUpperCase();
}

/** Message à afficher quand la lecture ne correspond pas exactement au choix (sinon null). */
export function playbackNotice(playback, isSeries = false) {
  if (!playback?.reason) return null;
  const what = isSeries ? "cet épisode" : "ce titre";
  if (playback.reason === "vf-missing") {
    return playback.source === "frembed"
      ? `VF indisponible pour ${what} — lecture en VOSTFR.`
      : `VF indisponible pour ${what} — lecture en VO sous-titrée français, via un lecteur de secours.`;
  }
  return "VOSTFR via un lecteur de secours : VO avec sous-titres français (activables avec le bouton CC si besoin).";
}
