import { cache } from "react";
import { notFound } from "next/navigation";
import LumaApp from "../../components/LumaApp";
import { getCatalog, getTitle } from "../../lib/catalog";
import { getCollection, getCollectionsIndex } from "../../lib/collections";
import { parseRoute } from "../../lib/routes";
import { getSportsSchedule } from "../../lib/sports";
import { tmdbImage } from "../../lib/vidzy";

// Server Component : le catalogue est construit ici, côté serveur (mis en cache 1 h), et la
// page de départ est lue dans l'adresse — chaque film, série, catégorie a sa propre URL.
// cache() : generateMetadata et la page partagent le même chargement pendant une requête.
const loadCatalog = cache(getCatalog);
const loadSports = cache(getSportsSchedule);
const loadCollections = cache(() => getCollectionsIndex().catch(() => []));

const loadPage = cache(async (slugKey, q, genre, league, lang) => {
  const initialRoute = parseRoute(slugKey ? slugKey.split("/") : [], { q, genre, league, lang });
  if (!initialRoute) return null;

  const isSportRoute = initialRoute.route === "sports" || initialRoute.route === "sportPlayer";
  const isCollection = initialRoute.route === "collection";
  const [catalog, initialSports, collections, initialCollection] = await Promise.all([
    loadCatalog(),
    isSportRoute ? loadSports() : Promise.resolve(null),
    loadCollections(),
    isCollection ? getCollection(initialRoute.collection) : Promise.resolve(null),
  ]);
  if (isCollection && !initialCollection) return null;

  let initialItem = null;
  if (initialRoute.id != null && !catalog.some((t) => t.id === initialRoute.id)) {
    // Titre hors catalogue (ex. trouvé par la recherche puis partagé) : on le charge seul.
    initialItem = await getTitle(initialRoute.id, initialRoute.type);
    if (!initialItem) return null;
  }

  let initialMatch = null;
  if (initialRoute.route === "sportPlayer") {
    initialMatch = initialSports?.matches?.find((m) => m.id === initialRoute.matchId) || null;
    if (!initialMatch && initialSports?.ok) return null;
  }

  const item = initialItem || catalog.find((t) => t.id === initialRoute.id) || null;
  return { initialRoute, catalog, initialItem, item, initialSports, initialMatch, collections, initialCollection };
});

async function resolve(props) {
  const { slug = [] } = await props.params;
  const sp = await props.searchParams;
  const one = (v) => (Array.isArray(v) ? v[0] : v);
  return loadPage(
    slug.map((s) => decodeURIComponent(s)).join("/"),
    one(sp?.q) || "",
    one(sp?.genre) || "",
    one(sp?.league) || "",
    one(sp?.lang) || ""
  );
}

const SECTION_TITLES = { Tout: "Rechercher", Films: "Films", Séries: "Séries", Animés: "Animés" };

export async function generateMetadata(props) {
  const page = await resolve(props);
  if (!page) return {};
  const { initialRoute: r, item, initialMatch, initialCollection: col } = page;

  if (r.route === "collection" && col) {
    const backdrop = col.backdrop ? tmdbImage(col.backdrop, "w1280") : null;
    return {
      title: `${col.name} — Collection — SMRGSTREAM`,
      description: col.overview || `Les ${col.count} films de la saga ${col.name}, dans l'ordre, sur SMRGSTREAM.`,
      openGraph: { title: `${col.name} — ${col.count} films`, images: backdrop ? [backdrop] : undefined },
    };
  }
  if (r.route === "collections") {
    return {
      title: "Collections — SMRGSTREAM",
      description: "Marvel, Avengers, Harry Potter, Star Wars… tous les films de chaque saga réunis et dans l'ordre.",
    };
  }

  if (r.route === "sportPlayer" && initialMatch) {
    return {
      title: `${initialMatch.title} — Direct — SMRGSTREAM`,
      description: `Regarder ${initialMatch.title} (${initialMatch.leagueName}) en direct sur SMRGSTREAM.`,
      openGraph: {
        title: `${initialMatch.title} — ${initialMatch.leagueName}`,
        images: initialMatch.thumbnail ? [initialMatch.thumbnail] : undefined,
      },
    };
  }
  if (r.route === "sports") {
    return {
      title: "Direct — SMRGSTREAM",
      description: "Regardez les matchs et événements sportifs en direct et à venir sur SMRGSTREAM.",
    };
  }
  if (item) {
    const backdrop = item.backdrop ? tmdbImage(item.backdrop, "w1280") : null;
    return {
      title: `${item.title}${item.year ? ` (${item.year})` : ""} — SMRGSTREAM`,
      description: item.overview || undefined,
      openGraph: {
        title: item.title,
        description: item.overview || undefined,
        images: backdrop ? [backdrop] : item.poster ? [item.poster] : undefined,
      },
    };
  }
  if (r.route === "search") return { title: `${SECTION_TITLES[r.category] || "Rechercher"} — SMRGSTREAM` };
  if (r.route === "watchlist") return { title: "Ma liste — SMRGSTREAM" };
  return {};
}

export default async function Page(props) {
  const page = await resolve(props);
  if (!page) notFound();
  return (
    <LumaApp
      mode="light"
      theme="sky"
      catalog={page.catalog}
      initialRoute={page.initialRoute}
      initialItem={page.initialItem}
      initialSports={page.initialSports}
      collections={page.collections}
      initialCollection={page.initialCollection}
    />
  );
}
