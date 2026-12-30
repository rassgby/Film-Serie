import { unstable_cache } from "next/cache";
import { fetchFrembedInfo, mapLimit } from "./frembed";
import { fetchTmdbDetails, fetchTmdbIdList } from "./tmdb";

// A curated pool of real TMDB ids. Chaque titre est ensuite vérifié sur frembed (VF / VOSTFR) ;
// ceux qu'il n'a pas restent lisibles via les lecteurs de secours (VidSrc & co).
// Specific collections for dynamic rows & tags
export const SPIDERMAN_IDS = new Set([
  634649, // Spider-Man: No Way Home
  569094, // Spider-Man: Across the Spider-Verse
  324857, // Spider-Man: Into the Spider-Verse
  429617, // Spider-Man: Far From Home
  315635, // Spider-Man: Homecoming
  557,    // Spider-Man (2002)
  558,    // Spider-Man 2 (2004)
  559,    // Spider-Man 3 (2007)
  1930,   // The Amazing Spider-Man
  102382, // The Amazing Spider-Man 2
  533535, // Deadpool & Wolverine
  912649, // Venom: The Last Dance
  539972, // Kraven the Hunter
]);

export const ANIME_IDS = new Set([
  // Nouveautés & Saisons Récents (2024-2026)
  127532, // Solo Leveling
  207468, // Kaiju No. 8
  1311031,// Demon Slayer : La Forteresse Infinie (2025/2026)
  240411, // DAN DA DAN (2024)
  236994, // Dragon Ball DAIMA (2024)
  209867, // Frieren (2024)
  223500, // Wind Breaker (2024)
  131041, // Blue Lock (2024)
  117465, // Hell's Paradise (2024)
  204832, // Mashle : Magic and Muscles (2024)
  120089, // SPY x FAMILY (2024)
  95479,  // Jujutsu Kaisen
  114410, // Chainsaw Man

  // Grands Classiques et Shonen incontournables
  85937,  // Demon Slayer (Série)
  37854,  // One Piece
  13916,  // Death Note
  30984,  // Bleach
  129,    // Le Voyage de Chihiro (Spirited Away)
  372058, // Your Name.
  94605,  // Arcane
  31910,  // Naruto Shippuden
  46298,  // Hunter x Hunter
  65930,  // My Hero Academia
  61374,  // Tokyo Ghoul
  568160, // Les Enfants du Temps
]);

export const RECENT_IDS = new Set([
  // Nouveautés & Sorties du mois / mois dernier (Juillet - Août 2026)
  969681,  // Spider-Man : Brand New Day (Juillet 2026)
  1368337, // L'Odyssée (Juillet 2026)
  1081003, // Supergirl (Juin/Juillet 2026)
  1275779, // Disclosure Day (Juin 2026)
  1339713, // Obsession (Mai/Juin 2026)
  1284465, // On l'appelait Robin des Bois (Juin 2026)
  454639,  // Les Maîtres de l'Univers (Juin 2026)
  1084244, // Toy Story 5 (Juin 2026)
  1481343, // La Bouche du Diable (Juillet 2026)
  1108427, // Vaiana (Live-Action, Juillet 2026)
  1315772, // Des Minions et des monstres (Juin 2026)
  1083381, // Backrooms (Mai/Juin 2026)
  980431,  // La Légende de Aang (Juillet 2026)
  1375646, // Colony (Mai 2026)
  1212763, // Evil Dead Burn (Juillet 2026)
  1273221, // Scary Movie (Juin 2026)
  936075,  // Michael (2026)
  1314481, // Le Diable s'habille en Prada 2 (2026)
  1226863, // Super Mario Galaxy, le film (2026)
  687163,  // Project Hail Mary (2026)
  1316092, // Wuthering Heights (2026)
  1159559, // Scream 7 (2026)

  // Blockbusters 2024-2025 à l'affiche
  558449,  // Gladiator II (2024)
  402431,  // Wicked (2024)
  653346,  // La Planète des Singes : Le Nouveau Royaume (2024)
  933260,  // The Substance (2024)
  1100782, // Smile 2 (2024)
  718821,  // Twisters (2024)
  917496,  // Beetlejuice Beetlejuice (2024)
  1241982, // Vaiana 2 (2024)
  693134,  // Dune: Deuxième partie (2024)
  533535,  // Deadpool & Wolverine (2024)
  1022789, // Vice-Versa 2 (2024)
  912649,  // Venom: The Last Dance (2024)
  519182,  // Moi, moche et méchant 4 (2024)
  823464,  // Godzilla x Kong (2024)
]);

// Séries en cours / saisons récentes.
// Sert de base garantie à la rangée "Séries du Mois & Nouveautés Tendance" ; le vrai statut
// "récent" est ensuite affiné avec la date de diffusion réelle (TMDB) au chargement du catalogue.
export const RECENT_SERIES_IDS = new Set([
  94997,  // House of the Dragon
  66732,  // Stranger Things
  119051, // Mercredi (Wednesday)
  93405,  // Squid Game
  76479,  // The Boys
  95396,  // Severance
  83867,  // Star Wars : Andor
  71912,  // The Witcher
  106379, // Fallout
  95557,  // Invincible
  97546,  // Ted Lasso
  95480,  // Slow Horses
  136315, // The Bear
  117488, // Yellowjackets
  82856,  // The Mandalorian
  125988, // Silo
  113962, // Lioness
  103516, // Star Trek: Strange New Worlds
]);

// Combined pool of real TMDB ids (deduplicated).
export const CATALOG_IDS = Array.from(
  new Set([
    ...RECENT_IDS,
    ...RECENT_SERIES_IDS,
    ...SPIDERMAN_IDS,
    ...ANIME_IDS,

    // -- Classic library --
    27205,  // Inception
    238,    // Le Parrain
    155,    // The Dark Knight
    550,    // Fight Club
    680,    // Pulp Fiction
    13,     // Forrest Gump
    122,    // Le Seigneur des anneaux : Le Retour du roi
    496243, // Parasite
    603,    // Matrix
    872585, // Oppenheimer
    76341,  // Mad Max : Fury Road
    502356, // Super Mario Bros. le film
    1396,   // Breaking Bad
    1399,   // Game of Thrones
    66732,  // Stranger Things
    60625,  // Rick et Morty
    71446,  // La Casa de Papel
    60574,  // Peaky Blinders
    94997,  // House of the Dragon
    1668,   // Friends
    63174,  // Lucifer
    84958,  // Loki
  ])
);


// Type (film / série) des ids du pool curé (les ids TMDB de films et de séries peuvent se
// recouper, il faut donc connaître le type).
const CLASSIC_TV_IDS = new Set([1396, 1399, 66732, 60625, 71446, 60574, 94997, 1668, 63174, 84958]);
const ANIME_MOVIE_IDS = new Set([129, 372058, 568160, 1311031]);
function curatedType(id) {
  if (RECENT_SERIES_IDS.has(id) || CLASSIC_TV_IDS.has(id)) return "tv";
  if (ANIME_IDS.has(id)) return ANIME_MOVIE_IDS.has(id) ? "movie" : "tv";
  return "movie";
}

function gradient(h1, h2) {
  return `radial-gradient(120% 90% at 28% 18%, hsla(${h1},58%,48%,.55), transparent 58%), linear-gradient(158deg, hsl(${h1} 46% 20%), hsl(${h2} 52% 8%))`;
}

const TMDB_IMG = "https://image.tmdb.org/t/p";

// Image de fond horizontale (paysage) d'un titre TMDB, en taille originale :
// les composants choisissent la taille affichée avec tmdbImage().
function backdropOf(details) {
  return details?.backdrop_path ? `${TMDB_IMG}/original${details.backdrop_path}` : null;
}

// Logo du titre (texte détouré) : français, sinon anglais, sinon sans langue ; le mieux noté.
function logoOf(details) {
  const rank = (l) => (l.iso_639_1 === "fr" ? 3 : l.iso_639_1 === "en" ? 2 : l.iso_639_1 == null ? 1 : 0);
  const best = (details?.images?.logos || [])
    .filter((l) => l.file_path && rank(l) > 0)
    .sort((a, b) => rank(b) - rank(a) || (b.vote_average || 0) - (a.vote_average || 0))[0];
  return best ? `${TMDB_IMG}/w500${best.file_path}` : null;
}

// TMDB ne donne que le nombre d'épisodes par saison : on génère 1..n.
function seasonsFromTmdb(details) {
  return (details?.seasons || [])
    .filter((s) => s.episode_count > 0)
    .map((s) => ({
      season: s.season_number,
      episodes: Array.from({ length: s.episode_count }, (_, i) => i + 1),
    }));
}

const RECENT_WINDOW_DAYS = 45; // "sorti il y a 1 mois ou moins" with a little slack for slow air dates

/**
 * Fetch + shape the catalog from TMDB (genres/dates/popularity), with VF / VOSTFR availability
 * from frembed. Runs server-side (Server Component / route handler) so the browser never has to
 * make the individual requests itself.
 */
async function buildCatalog() {
  // Listes TMDB en direct : tendances de la semaine + films actuellement en salle (FR) + séries
  // en cours. Elles s'ajoutent au catalogue et se rafraîchissent toutes seules (cache 1 h).
  const [trendingMovies, nowPlaying, trendingTv, onTheAir] = await Promise.all([
    fetchTmdbIdList("trending/movie/week"),
    fetchTmdbIdList("movie/now_playing", "&region=FR"),
    fetchTmdbIdList("trending/tv/week"),
    fetchTmdbIdList("tv/on_the_air"),
  ]);
  const trendingSet = new Set([...trendingMovies, ...trendingTv]);
  const nowPlayingSet = new Set([...nowPlaying, ...onTheAir]);

  const allIds = Array.from(new Set([...CATALOG_IDS, ...trendingSet, ...nowPlayingSet]));
  const listType = new Map([
    ...trendingMovies.map((id) => [id, "movie"]),
    ...nowPlaying.map((id) => [id, "movie"]),
    ...trendingTv.map((id) => [id, "tv"]),
    ...onTheAir.map((id) => [id, "tv"]),
  ]);

  // Fiches TMDB + disponibilité frembed, quelques requêtes à la fois (cache 1 h côté serveur).
  const enriched = (
    await mapLimit(allIds, 8, async (id) => {
      const type = listType.get(id) || curatedType(id);
      const [details, frembed] = await Promise.all([fetchTmdbDetails(id, type), fetchFrembedInfo(id, type)]);
      if (!details) return null;
      const dateStr = type === "tv" ? details.first_air_date : details.release_date;
      return {
        tmdb_id: id,
        type,
        details,
        frembed,
        title: details.title || details.name,
        year: dateStr ? parseInt(dateStr.slice(0, 4), 10) : null,
        poster: details.poster_path ? `${TMDB_IMG}/w400${details.poster_path}` : null,
        seasons: type === "tv" ? seasonsFromTmdb(details) : null,
      };
    })
  ).filter((r) => r && r.title);

  const now = Date.now();

  return enriched.map((r, i) => {
    const { type, details } = r;
    const isAnime = ANIME_IDS.has(r.tmdb_id);
    const isSpiderman = SPIDERMAN_IDS.has(r.tmdb_id);

    const dateStr = type === "tv"
      ? details?.last_air_date || details?.first_air_date
      : details?.release_date;
    const daysSinceRelease = dateStr ? (now - new Date(dateStr).getTime()) / 86400000 : Infinity;

    const isTrending = trendingSet.has(r.tmdb_id);
    const isNowPlaying = nowPlayingSet.has(r.tmdb_id);

    const isRecent = type === "tv"
      ? RECENT_SERIES_IDS.has(r.tmdb_id) || isTrending || isNowPlaying || daysSinceRelease <= RECENT_WINDOW_DAYS
      : RECENT_IDS.has(r.tmdb_id) || (r.year && r.year >= 2024) || isTrending || isNowPlaying || daysSinceRelease <= RECENT_WINDOW_DAYS;

    return {
      id: r.tmdb_id,
      tmdbId: r.tmdb_id,
      type,
      provider: r.frembed.available ? "frembed" : "vidsrc",
      playable: true,
      isAnime,
      isSpiderman,
      isRecent,
      isTrending,
      isNowPlaying,
      genres: details?.genres?.map((g) => g.name) || [],
      overview: details?.overview || "",
      rating: details?.vote_average || null,
      releaseDate: dateStr || null,
      popularity: details?.popularity || 0,
      title: r.title,
      year: r.year,
      poster: r.poster || null,
      backdrop: backdropOf(details),
      logo: logoOf(details),
      // Saga du film (page /collection/…) : seulement l'id et le nom.
      collection:
        type === "movie" && details?.belongs_to_collection?.id
          ? { id: details.belongs_to_collection.id, name: details.belongs_to_collection.name || "" }
          : null,
      languages: r.frembed.languages,
      episodeLangs: type === "tv" ? r.frembed.episodeLangs || {} : undefined,
      seasons: type === "tv" ? r.seasons || [] : null,
      bg: gradient((i * 53) % 360, ((i * 53) + 38) % 360), // fallback tint behind/under the poster
    };
  });
}

// Le catalogue (~150 titres × 2 appels TMDB/frembed) n'est construit qu'une fois par heure,
// et non à chaque visite : la page est dynamique (elle lit l'adresse), sans ce cache chaque
// affichage relançait tous les appels et faisait exploser la durée des fonctions.
const cachedCatalog = unstable_cache(buildCatalog, ["catalog-v4"], { revalidate: 3600 });
let memoCatalog = null; // { promise, expires } — instance chaude, et repli si le cache Next refuse (> 2 Mo)

export function getCatalog() {
  if (memoCatalog && memoCatalog.expires > Date.now()) return memoCatalog.promise;
  const promise = cachedCatalog().catch(() => buildCatalog());
  memoCatalog = { promise, expires: Date.now() + 60 * 60 * 1000 };
  promise.catch(() => { memoCatalog = null; });
  return promise;
}

/**
 * Un seul titre, pour une adresse ouverte directement (/film/…, /serie/…) qui ne fait pas
 * partie du catalogue chargé (ex. un titre trouvé par la recherche). Même forme que les
 * entrées de getCatalog(). Renvoie null si TMDB ne connaît pas ce titre.
 */
export async function getTitle(id, type) {
  const [details, frembed] = await Promise.all([fetchTmdbDetails(id, type), fetchFrembedInfo(id, type)]);
  if (!details || !(details.title || details.name)) return null;

  const firstDate = type === "tv" ? details.first_air_date : details.release_date;
  const dateStr = type === "tv" ? details.last_air_date || details.first_air_date : details.release_date;
  const isJapaneseAnimation = (details.genres || []).some((g) => g.id === 16) && details.original_language === "ja";

  return {
    id,
    tmdbId: id,
    type,
    provider: frembed.available ? "frembed" : "vidsrc",
    playable: true,
    isAnime: ANIME_IDS.has(id) || isJapaneseAnimation,
    isSpiderman: SPIDERMAN_IDS.has(id),
    isRecent: false,
    isTrending: false,
    isNowPlaying: false,
    genres: (details.genres || []).map((g) => g.name),
    overview: details.overview || "",
    rating: details.vote_average || null,
    releaseDate: dateStr || null,
    popularity: details.popularity || 0,
    title: details.title || details.name,
    year: firstDate ? parseInt(firstDate.slice(0, 4), 10) : null,
    poster: details.poster_path ? `${TMDB_IMG}/w400${details.poster_path}` : null,
    backdrop: backdropOf(details),
    logo: logoOf(details),
    languages: frembed.languages,
    episodeLangs: type === "tv" ? frembed.episodeLangs || {} : undefined,
    seasons: type === "tv" ? seasonsFromTmdb(details) : null,
    bg: gradient(220, 262),
  };
}
