// Ancien client Vidzy : vidzy.org n'est plus une API d'embed par id TMDB (c'est devenu un
// hébergeur de fichiers), le lecteur principal est maintenant frembed (voir lib/frembed.js).
// Il ne reste ici que l'utilitaire d'images TMDB, importé par de nombreux composants.

/**
 * Les affiches arrivent dans une taille TMDB fixe ("w400" — assez pour une carte de 190px,
 * mais floue en plein écran). Remplace le segment de taille `/t/p/{size}/...` par un plus grand.
 */
export function tmdbImage(url, size = "original") {
  if (!url) return url;
  return url.replace(/\/t\/p\/[^/]+\//, `/t/p/${size}/`);
}
