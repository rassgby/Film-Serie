// Catégories des collections (sagas), partagées entre le serveur (lib/collections.js) et la page
// Collections dans le navigateur.
/** Catégories de la page Collections, dans l'ordre d'affichage. */
export const COLLECTION_CATEGORIES = [
  { id: "super-heros", label: "Super-héros" },
  { id: "science-fiction", label: "Science-fiction" },
  { id: "action", label: "Action & espionnage" },
  { id: "fantastique", label: "Fantastique & aventure" },
  { id: "animation", label: "Animation & famille" },
  { id: "horreur", label: "Horreur & frissons" },
  { id: "comedie", label: "Comédie" },
  { id: "francais", label: "Comédies françaises" },
  { id: "drame", label: "Drame, crime & romance" },
];

/**
 * Sagas mêlées catégorie par catégorie (une super-héros, une science-fiction, une action…) :
 * la rangée de l'accueil montre ainsi d'emblée toute la variété des collections.
 */
export function interleaveByCategory(collections, limit = Infinity) {
  const buckets = COLLECTION_CATEGORIES.map((cat) => collections.filter((c) => c.category === cat.id));
  const rest = collections.filter((c) => !COLLECTION_CATEGORIES.some((cat) => cat.id === c.category));
  if (rest.length) buckets.push(rest);
  const out = [];
  for (let i = 0; out.length < limit && buckets.some((b) => i < b.length); i++) {
    for (const b of buckets) if (i < b.length && out.length < limit) out.push(b[i]);
  }
  return out;
}
