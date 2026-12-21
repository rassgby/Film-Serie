// Static TMDB genre id -> French label. TMDB's genre lists are stable, so a hardcoded map
// (movie + tv ids merged) avoids an extra network round-trip just to translate ids to names.
export const GENRE_MAP = {
  28: "Action",
  12: "Aventure",
  16: "Animation",
  35: "Comédie",
  80: "Crime",
  99: "Documentaire",
  18: "Drame",
  10751: "Familial",
  14: "Fantastique",
  36: "Histoire",
  27: "Horreur",
  10402: "Musique",
  9648: "Mystère",
  10749: "Romance",
  878: "Science-Fiction",
  10770: "Téléfilm",
  53: "Thriller",
  10752: "Guerre",
  37: "Western",
  // TV-specific ids
  10759: "Action & Aventure",
  10762: "Enfants",
  10763: "Actualités",
  10764: "Réalité",
  10765: "Science-Fiction & Fantastique",
  10766: "Feuilleton",
  10767: "Talk-show",
  10768: "Guerre & Politique",
};

export function genreNamesFromIds(ids = []) {
  return ids.map((id) => GENRE_MAP[id]).filter(Boolean);
}
