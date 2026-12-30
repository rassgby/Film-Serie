import { unstable_cache } from "next/cache";
import { getCatalog } from "./catalog";
import { mapLimit } from "./frembed";
import { genreNamesFromIds } from "./genres";
import { COLLECTION_CATEGORIES } from "./collectionCategories";
import { slugify } from "./routes";
import { TMDB_HOST, TMDB_KEY } from "./tmdb";

// Collections (sagas) : une ou plusieurs collections TMDB regroupées sous un même nom, ou une
// recherche TMDB (l'univers Marvel), rangées par catégorie. Chaque collection a sa page :
// /collection/avengers. S'y ajoutent d'elles-mêmes les sagas des films du catalogue qui ne sont
// pas dans la liste (ouvertes par leur id TMDB : /collection/12345-nom-de-la-saga), comme le lien
// « Fait partie de la collection… » de la fiche d'un film.

const IMG = "https://image.tmdb.org/t/p";

// [slug, nom, ids TMDB (une ou plusieurs collections réunies), présentation facultative]
const G = (category, list) =>
  list.map(([slug, name, ids, overview]) => ({ slug, name, ids, category, ...(overview ? { overview } : {}) }));

export const COLLECTION_GROUPS = [
  {
    slug: "marvel",
    name: "Marvel Cinematic Universe",
    category: "super-heros",
    // Films Marvel Studios sortis au cinéma (sans les courts métrages ni les documentaires).
    discover: "with_keywords=180547&with_runtime.gte=75&without_genres=99&with_release_type=2|3",
    overview: "Tous les films des studios Marvel, d'Iron Man aux dernières sorties, dans l'ordre où ils sont sortis au cinéma.",
  },
  ...G("super-heros", [
    ["avengers", "Avengers", [86311]],
    ["spider-man", "Spider-Man", [556, 125574, 531241, 573436],
      "Toutes les toiles de Spider-Man : la trilogie de Sam Raimi, The Amazing Spider-Man, les films du MCU et l'univers animé Spider-Verse."],
    ["iron-man", "Iron Man", [131292]],
    ["captain-america", "Captain America", [131295]],
    ["thor", "Thor", [131296]],
    ["gardiens-de-la-galaxie", "Les Gardiens de la Galaxie", [284433]],
    ["black-panther", "Black Panther", [529892]],
    ["ant-man", "Ant-Man", [422834]],
    ["deadpool", "Deadpool", [448150]],
    ["x-men", "X-Men", [748]],
    ["wolverine", "Wolverine", [453993]],
    ["venom", "Venom", [558216]],
    ["batman", "The Dark Knight", [263]],
    ["superman", "Superman", [8537, 1540907], "De Christopher Reeve au Superman de James Gunn : tous les films de l'homme d'acier."],
    ["wonder-woman", "Wonder Woman", [468552]],
    ["aquaman", "Aquaman", [573693]],
    ["shazam", "Shazam!", [724848]],
    ["4-fantastiques", "Les 4 Fantastiques", [9744]],
    ["kick-ass", "Kick-Ass", [179892]],
    ["hellboy", "Hellboy", [17235]],
  ]),
  ...G("science-fiction", [
    ["star-wars", "Star Wars", [10]],
    ["dune", "Dune", [726871]],
    ["avatar", "Avatar", [87096]],
    ["matrix", "Matrix", [2344]],
    ["jurassic-park", "Jurassic Park", [328]],
    ["alien", "Alien", [8091]],
    ["predator", "Predator", [399, 115762], "Tous les films Predator, et les deux duels Alien vs. Predator."],
    ["terminator", "Terminator", [528]],
    ["retour-vers-le-futur", "Retour vers le futur", [264]],
    ["planete-des-singes", "La Planète des singes", [1709, 173710], "Des films originaux des années 60–70 à la saga moderne de César."],
    ["transformers", "Transformers", [8650]],
    ["godzilla-kong", "Godzilla & Kong", [535313, 1539140], "Le MonsterVerse : Godzilla, Kong et les titans, film après film."],
    ["men-in-black", "Men in Black", [86055]],
    ["hunger-games", "Hunger Games", [131635, 1701563], "Les quatre films de Katniss Everdeen et la prélogie de Panem."],
    ["mad-max", "Mad Max", [8945]],
    ["star-trek", "Star Trek", [115575]],
    ["le-labyrinthe", "Le Labyrinthe", [295130]],
    ["divergente", "Divergente", [283579]],
    ["pacific-rim", "Pacific Rim", [363369]],
    ["riddick", "Les Chroniques de Riddick", [2794]],
    ["independence-day", "Independence Day", [304378]],
    ["tron", "Tron", [63043]],
    ["blade-runner", "Blade Runner", [422837]],
  ]),
  ...G("action", [
    ["fast-and-furious", "Fast & Furious", [9485]],
    ["john-wick", "John Wick", [404609]],
    ["mission-impossible", "Mission Impossible", [87359]],
    ["james-bond", "James Bond 007", [645]],
    ["jason-bourne", "Jason Bourne", [31562]],
    ["taken", "Taken", [135483]],
    ["expendables", "Expendables", [126125]],
    ["die-hard", "Die Hard", [1570]],
    ["l-arme-fatale", "L'Arme fatale", [945]],
    ["rambo", "Rambo", [5039]],
    ["bad-boys", "Bad Boys", [14890]],
    ["equalizer", "Equalizer", [523855]],
    ["kingsman", "Kingsman", [391860]],
    ["le-transporteur", "Le Transporteur", [9518]],
    ["top-gun", "Top Gun", [531330]],
    ["rush-hour", "Rush Hour", [90863]],
    ["jack-reacher", "Jack Reacher", [403374]],
    ["la-chute", "La Chute de la Maison Blanche", [386534]],
    ["xxx", "xXx", [52785]],
    ["tyler-rake", "Tyler Rake", [735127]],
    ["the-raid", "The Raid", [257960]],
    ["gladiator", "Gladiator", [1069584]],
  ]),
  ...G("fantastique", [
    ["harry-potter", "Harry Potter", [1241, 435259],
      "Les huit films Harry Potter et la saga des Animaux fantastiques : tout le monde des sorciers."],
    ["seigneur-des-anneaux", "Le Seigneur des anneaux", [119, 121938],
      "La Terre du Milieu au complet : la trilogie du Seigneur des anneaux et celle du Hobbit."],
    ["pirates-des-caraibes", "Pirates des Caraïbes", [295]],
    ["indiana-jones", "Indiana Jones", [84]],
    ["narnia", "Le Monde de Narnia", [420]],
    ["twilight", "Twilight", [33514]],
    ["jumanji", "Jumanji", [495527]],
    ["la-momie", "La Momie", [1733]],
    ["percy-jackson", "Percy Jackson", [179919]],
    ["malefique", "Maléfique", [531331]],
    ["sherlock-holmes", "Sherlock Holmes", [102322]],
  ]),
  ...G("animation", [
    ["toy-story", "Toy Story", [10194]],
    ["moi-moche-et-mechant", "Moi, moche et méchant", [86066, 544669],
      "Gru, ses filles et ses Minions : tous les films Moi, moche et méchant et Les Minions."],
    ["shrek", "Shrek", [2150, 94602], "Shrek, l'âne, Fiona… et les aventures du Chat Potté."],
    ["la-reine-des-neiges", "La Reine des neiges", [386382]],
    ["kung-fu-panda", "Kung Fu Panda", [77816]],
    ["l-age-de-glace", "L'Âge de glace", [8354]],
    ["dragons", "Dragons", [89137, 1458864], "Harold et Krokmou : la trilogie animée et son adaptation en prises de vues réelles."],
    ["madagascar", "Madagascar", [14740]],
    ["cars", "Cars", [87118]],
    ["les-indestructibles", "Les Indestructibles", [468222]],
    ["vice-versa", "Vice-Versa", [1022790]],
    ["le-monde-de-nemo", "Le Monde de Nemo", [137697]],
    ["monstres-et-cie", "Monstres & Cie", [137696]],
    ["le-roi-lion", "Le Roi lion", [94032, 762512]],
    ["hotel-transylvanie", "Hôtel Transylvanie", [185103]],
    ["zootopie", "Zootopie", [1084247]],
    ["vaiana", "Vaiana", [1241984]],
    ["comme-des-betes", "Comme des bêtes", [427084]],
    ["les-trolls", "Les Trolls", [489724]],
    ["tous-en-scene", "Tous en scène", [544670]],
    ["rio", "Rio", [229932]],
    ["paddington", "Paddington", [488924]],
    ["asterix-animation", "Astérix (animation)", [94039]],
  ]),
  ...G("horreur", [
    ["conjuring", "Conjuring", [313086]],
    ["annabelle", "Annabelle", [402074]],
    ["saw", "Saw", [656]],
    ["scream", "Scream", [2602]],
    ["halloween", "Halloween", [91361]],
    ["insidious", "Insidious", [228446]],
    ["destination-finale", "Destination finale", [8864]],
    ["american-nightmare", "American Nightmare", [256322]],
    ["ca", "Ça", [477962]],
    ["sans-un-bruit", "Sans un bruit", [521226]],
    ["paranormal-activity", "Paranormal Activity", [41437]],
    ["freddy", "Freddy Krueger", [8581]],
    ["vendredi-13", "Vendredi 13", [9735]],
    ["massacre-a-la-tronconneuse", "Massacre à la tronçonneuse", [111751]],
    ["evil-dead", "Evil Dead", [1960, 1826734], "La trilogie de Sam Raimi puis les nouveaux Evil Dead."],
    ["rec", "[REC]", [74508]],
    ["le-cercle", "Le Cercle", [14563]],
  ]),
  ...G("comedie", [
    ["very-bad-trip", "Very Bad Trip", [86119]],
    ["scary-movie", "Scary Movie", [4246]],
    ["american-pie", "American Pie", [2806]],
    ["la-nuit-au-musee", "La Nuit au musée", [85943]],
    ["mon-beau-pere", "Mon beau-père et moi", [51509]],
    ["austin-powers", "Austin Powers", [1006]],
    ["ace-ventura", "Ace Ventura", [3167]],
    ["jump-street", "21 & 22 Jump Street", [212562]],
    ["ted", "Ted", [266672]],
    ["pitch-perfect", "Pitch Perfect", [306031]],
  ]),
  ...G("francais", [
    ["asterix-et-obelix", "Astérix & Obélix", [2396]],
    ["les-visiteurs", "Les Visiteurs", [52888]],
    ["taxi", "Taxi", [211721]],
    ["oss-117", "OSS 117", [1413999]],
    ["les-tuche", "Les Tuche", [389544]],
    ["bon-dieu", "Qu'est-ce qu'on a fait au Bon Dieu ?", [579870]],
    ["le-gendarme", "Le Gendarme de Saint-Tropez", [10517]],
    ["camping", "Camping", [52097]],
    ["les-bronzes", "Les Bronzés", [52835]],
    ["babysitting", "Babysitting", [331841]],
    ["la-verite-si-je-mens", "La Vérité si je mens !", [115840]],
    ["les-profs", "Les Profs", [377491]],
  ]),
  ...G("drame", [
    ["le-parrain", "Le Parrain", [230]],
    ["rocky", "Rocky & Creed", [1575, 553717], "Du premier Rocky aux films Creed : toute la saga de boxe de Philadelphie."],
    ["kill-bill", "Kill Bill", [2883]],
    ["ocean-s", "Ocean's", [304]],
    ["insaisissables", "Insaisissables", [382685]],
    ["hannibal-lecter", "Hannibal Lecter", [9743]],
    ["sicario", "Sicario", [496796]],
    ["mesrine", "Mesrine", [85945]],
    ["karate-kid", "Karate Kid", [8580]],
    ["bridget-jones", "Bridget Jones", [8936]],
    ["mamma-mia", "Mamma Mia!", [458558]],
    ["cinquante-nuances", "Cinquante nuances", [344830]],
    ["after", "After", [702624]],
    ["sexy-dance", "Sexy Dance", [86092]],
  ]),
];

function gradient(h1, h2) {
  return `radial-gradient(120% 90% at 28% 18%, hsla(${h1},58%,48%,.55), transparent 58%), linear-gradient(158deg, hsl(${h1} 46% 20%), hsl(${h2} 52% 8%))`;
}

async function tmdb(path, params = "") {
  try {
    const res = await fetch(`${TMDB_HOST}/${path}?api_key=${TMDB_KEY}&language=fr-FR${params}`, {
      // TMDB lent : on abandonne vite plutôt que de faire attendre (et facturer) la fonction.
      signal: AbortSignal.timeout(5000),
      next: { revalidate: 86400 },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

// Un film de la collection, même forme que les recommandations de la fiche : langues et lecteur
// sont complétés à l'ouverture (/api/title).
function partItem(r, i) {
  const date = r.release_date || "";
  return {
    id: r.id,
    tmdbId: r.id,
    type: "movie",
    isAnime: Boolean(r.genre_ids?.includes(16) && r.original_language === "ja"),
    available: true,
    playable: true,
    provider: "vidsrc",
    title: r.title || r.name,
    year: date ? parseInt(date.slice(0, 4), 10) : null,
    releaseDate: date || null,
    poster: r.poster_path ? `${IMG}/w400${r.poster_path}` : null,
    backdrop: r.backdrop_path ? `${IMG}/original${r.backdrop_path}` : null,
    overview: r.overview || "",
    rating: r.vote_average || null,
    popularity: r.popularity || 0,
    languages: [],
    seasons: null,
    genres: genreNamesFromIds(r.genre_ids),
    bg: gradient((i * 53) % 360, ((i * 53) + 38) % 360),
  };
}

// Sortis seulement (une date future ou inconnue = pas encore regardable), sans doublon, par date.
function releasedParts(raw) {
  const today = new Date().toISOString().slice(0, 10);
  const seen = new Set();
  return raw
    .filter((r) => r?.id && r.release_date && r.release_date <= today && !seen.has(r.id) && seen.add(r.id))
    .sort((a, b) => a.release_date.localeCompare(b.release_date))
    .map(partItem);
}

const imageOf = (path, size) => (path ? `${IMG}/${size}${path}` : null);

function yearsOf(parts) {
  const ys = parts.map((p) => p.year).filter(Boolean);
  if (!ys.length) return null;
  const a = Math.min(...ys);
  const b = Math.max(...ys);
  return a === b ? String(a) : `${a}–${b}`;
}

// Image de la collection : celle de TMDB, sinon l'image du film le plus populaire.
function artOf(collections, parts) {
  const c = collections.find((x) => x?.backdrop_path);
  if (c) return { backdrop: imageOf(c.backdrop_path, "original"), poster: imageOf(c.poster_path, "w500") };
  const top = [...parts].sort((a, b) => (b.popularity || 0) - (a.popularity || 0)).find((p) => p.backdrop);
  return { backdrop: top?.backdrop || null, poster: top?.poster || null };
}

async function buildGroup(group) {
  let collections = [];
  let raw = [];
  if (group.discover) {
    const pages = await Promise.all(
      [1, 2, 3].map((page) => tmdb("discover/movie", `&${group.discover}&sort_by=primary_release_date.asc&page=${page}`))
    );
    raw = pages.flatMap((p) => p?.results || []);
  } else {
    collections = await Promise.all(group.ids.map((id) => tmdb(`collection/${id}`)));
    raw = collections.flatMap((c) => c?.parts || []);
  }
  const parts = releasedParts(raw);
  if (!parts.length) return null;
  const art = group.discover
    ? artOf([], parts.filter((p) => p.year >= 2018))
    : artOf(collections, parts);
  return {
    slug: group.slug,
    name: group.name,
    category: group.category,
    overview: group.overview || collections.find((c) => c?.overview)?.overview || "",
    backdrop: art.backdrop,
    poster: art.poster,
    count: parts.length,
    years: yearsOf(parts),
    parts,
  };
}

// Nom d'une collection TMDB sans « - Saga » / « Collection » ; s'il n'est pas traduit dans un
// alphabet latin (nom coréen, par ex.), on reprend le titre français de son premier film.
function collectionName(raw, parts) {
  const name = String(raw || "")
    .replace(/\s*[-–]\s*(Saga|Collection)$/i, "")
    .replace(/\s+(Collection|Koleksiyonu|Saga)$/i, "")
    .trim();
  if (slugify(name)) return name;
  const first = parts[0]?.title || "";
  return first.replace(/\s*[:\-–]?\s*\d+$/, "").trim() || first;
}

async function buildTmdbCollection(id) {
  const c = await tmdb(`collection/${id}`);
  if (!c?.parts?.length) return null;
  const parts = releasedParts(c.parts);
  if (!parts.length) return null;
  const art = artOf([c], parts);
  const name = collectionName(c.name, parts);
  return {
    slug: `${c.id}-${slugify(name)}`,
    name,
    overview: c.overview || "",
    backdrop: art.backdrop,
    poster: art.poster,
    count: parts.length,
    years: yearsOf(parts),
    parts,
  };
}

const cachedGroup = unstable_cache(
  async (slug) => {
    const group = COLLECTION_GROUPS.find((g) => g.slug === slug);
    return group ? buildGroup(group) : null;
  },
  ["collection-group-v3"],
  { revalidate: 86400 }
);

const cachedTmdbCollection = unstable_cache(async (id) => buildTmdbCollection(id), ["collection-tmdb-v2"], {
  revalidate: 86400,
});

/** Une collection complète (avec ses films) : slug d'une saga regroupée, ou « 86311-… » (id TMDB). */
export async function getCollection(key) {
  const k = String(key || "");
  if (COLLECTION_GROUPS.some((g) => g.slug === k)) return cachedGroup(k).catch(() => null);
  const m = /^(\d+)(?:-|$)/.exec(k);
  if (m) {
    const id = Number(m[1]);
    // Une collection TMDB déjà regroupée ouvre la page de la saga.
    const group = COLLECTION_GROUPS.find((g) => g.ids?.includes(id));
    if (group) return cachedGroup(group.slug).catch(() => null);
    return cachedTmdbCollection(id).catch(() => null);
  }
  return null;
}

// Catégorie d'une saga trouvée dans le catalogue, d'après les genres de son film.
function categoryOf(item) {
  const g = new Set(item.genres || []);
  if (item.isAnime || g.has("Animation")) return "animation";
  if (g.has("Horreur")) return "horreur";
  if (g.has("Science-Fiction")) return "science-fiction";
  if (g.has("Fantastique") || g.has("Aventure")) return "fantastique";
  if (g.has("Action") || g.has("Thriller")) return "action";
  if (g.has("Comédie")) return "comedie";
  return "drame";
}

// Sagas des films du catalogue absentes de la liste : chaque film récent d'une saga y fait entrer
// toute sa saga (au moins deux films sortis).
async function catalogCollections() {
  let catalog = [];
  try {
    catalog = await getCatalog();
  } catch {
    return [];
  }
  const known = new Set(COLLECTION_GROUPS.flatMap((g) => g.ids || []));
  const found = new Map(); // id TMDB → catégorie
  for (const item of catalog) {
    const id = item.collection?.id;
    if (id && !known.has(id) && !found.has(id)) found.set(id, categoryOf(item));
  }
  const ids = [...found.keys()].slice(0, 60);
  const built = await mapLimit(ids, 6, (id) => cachedTmdbCollection(id).catch(() => null));
  return built
    .map((c, i) => (c && c.count >= 2 ? { ...c, category: found.get(ids[i]), fromCatalog: true } : null))
    .filter(Boolean);
}

// Résumé léger d'une saga : la liste part avec chaque page, donc ni films, ni texte de
// présentation (la page de la saga les charge via /api/collection, en cache CDN).
// eslint-disable-next-line no-unused-vars
const summaryOf = ({ parts, overview, ...summary }) => summary;

/** Toutes les sagas, sans la liste des films (accueil, page Collections), rangées par catégorie. */
export const getCollectionsIndex = unstable_cache(
  async () => {
    const [groups, extra] = await Promise.all([
      mapLimit(COLLECTION_GROUPS, 8, (g) => cachedGroup(g.slug).catch(() => null)),
      catalogCollections(),
    ]);
    const all = [...groups.filter(Boolean), ...extra];
    const rank = new Map(COLLECTION_CATEGORIES.map((c, i) => [c.id, i]));
    // Tri stable : catégorie d'abord, l'ordre de la liste ensuite (sagas du catalogue en dernier).
    return all
      .map((c, i) => ({ c, i }))
      .sort((a, b) => (rank.get(a.c.category) ?? 99) - (rank.get(b.c.category) ?? 99) || a.i - b.i)
      .map(({ c }) => summaryOf(c));
  },
  ["collections-index-v4"],
  { revalidate: 86400 }
);
