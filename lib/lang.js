// Helpers partagés pour gérer le choix de langue (VF / VOSTFR) sur les films, séries et animés.
//
// Sources : frembed (Serveur 1) peut avoir, pour un même film ou épisode, la VF, la VOSTFR et la
// VO (sans sous-titres), ou une partie seulement, ou rien. Les langues exactes viennent de
// /api/frembed-langs (useFrembedLangs) ; à défaut, de l'étiquette de l'API publique (indice).
// Les serveurs de secours (VidLink & co) sont en VO, sous-titres à choisir dans leur menu (CC).
// Donc : VF et VOSTFR garanties seulement là où frembed les a ; sinon on le signale et on
// propose la meilleure solution (VOSTFR frembed, ou VO sur un serveur de secours).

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

/**
 * Langues disponibles sur frembed pour ce film / cet épisode : ["vf", "vostfr", "vo"] (sous-ensemble).
 * exact : réponse de /api/frembed-langs (tableau) ; sinon (null, pas encore là ou échec) on se
 * contente de l'étiquette publique.
 */
export function frembedLangsFor(item, season, episode, exact = null) {
  if (!item || item.provider !== "frembed") return [];
  if (Array.isArray(exact)) return exact;
  const hint = frembedVersionFor(item, season, episode);
  return hint ? [hint] : [];
}

/**
 * Ce que l'on lit réellement pour la langue demandée.
 *   lang    : "vf" | "vostfr" | "vo" — langue entendue (vo = serveur de secours, sous-titres via CC)
 *   source  : "frembed" | "alt" — lecteur à utiliser
 *   version : version frembed à lancer ("vf" | "vostfr"), si source = frembed
 *   reason  : null | "vf-missing" | "vostfr-missing"
 */
export function resolvePlayback(item, preferred = "vf", season = 1, episode = 1, exact = null) {
  const pref = normalizeLang(preferred) || "vf";
  const avail = frembedLangsFor(item, season, episode, exact);

  if (avail.includes(pref)) return { lang: pref, source: "frembed", version: pref, reason: null };
  const reason = pref === "vf" ? "vf-missing" : "vostfr-missing";
  // VF absente : la VOSTFR de frembed est la meilleure solution de repli.
  if (pref === "vf" && avail.includes("vostfr")) return { lang: "vostfr", source: "frembed", version: "vostfr", reason };
  // Sinon : VO sur un serveur de secours, avec les sous-titres de son menu.
  return { lang: "vo", source: "alt", version: null, reason };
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

export const SUBS_HINT = "activez les sous-titres français avec le bouton CC du lecteur";

/** Message à afficher quand la lecture ne correspond pas exactement au choix (sinon null). */
export function playbackNotice(playback, isSeries = false) {
  if (!playback?.reason) return null;
  const what = isSeries ? "cet épisode" : "ce film";
  const missing = playback.reason === "vf-missing" ? "VF" : "VOSTFR";
  if (playback.source === "frembed") return `${missing} indisponible pour ${what} — lecture en VOSTFR.`;
  return `${missing} indisponible pour ${what} — lecture en VO sur un serveur de secours : ${SUBS_HINT}.`;
}
