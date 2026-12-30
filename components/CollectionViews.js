"use client";
import { useRef, useState } from "react";
import { PlayIcon } from "./Icons";
import { COLLECTION_CATEGORIES, interleaveByCategory } from "../lib/collectionCategories";
import { playerPath, titlePath } from "../lib/routes";
import { tmdbImage } from "../lib/vidzy";
import { CollectionCard, Go, LandscapeCard, Preview, Rail, RowHead, Section, usePreview } from "./HomeSections";

/* ==========================================================================
   Collections : la page de toutes les sagas, et la page d'une saga avec ses
   films dans l'ordre de sortie (mêmes cartes et même aperçu que l'accueil).
   ========================================================================== */

/**
 * /collections : toutes les sagas, une rangée par catégorie (super-héros, science-fiction,
 * horreur, animation, comédies françaises…). Une pastille n'affiche qu'une catégorie, en grille.
 */
export function CollectionsView({ collections = [], onOpenCollection }) {
  const [active, setActive] = useState("all");
  const topRef = useRef(null);
  const groups = COLLECTION_CATEGORIES.map((cat) => ({
    ...cat,
    items: collections.filter((c) => c.category === cat.id),
  })).filter((g) => g.items.length > 0);
  const filmCount = collections.reduce((n, c) => n + (c.count || 0), 0);
  const current = groups.find((g) => g.id === active);

  const pick = (id) => {
    setActive(id);
    const top = topRef.current;
    if (top && top.getBoundingClientRect().top < 0) top.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <main className="page collections-page">
      <div className="container">
        <header className="page-head">
          <p className="kicker">Collections</p>
          <h1 className="page-title">Les sagas</h1>
          <p className="page-sub">
            {collections.length} sagas, {filmCount} films : chaque saga réunie et dans l'ordre — super-héros, science-fiction,
            horreur, animation, comédies françaises…
          </p>
        </header>
        <div className="chip-row collections-chips" ref={topRef} role="group" aria-label="Catégories">
          <button type="button" className={`chip-btn${active === "all" ? " active" : ""}`} onClick={() => pick("all")}>
            Toutes <span className="chip-count">{collections.length}</span>
          </button>
          {groups.map((g) => (
            <button key={g.id} type="button" className={`chip-btn${active === g.id ? " active" : ""}`} onClick={() => pick(g.id)}>
              {g.label} <span className="chip-count">{g.items.length}</span>
            </button>
          ))}
        </div>
      </div>

      {current ? (
        <div className="container">
          <div className="collections-grid" key={current.id}>
            {current.items.map((c, i) => (
              <CollectionCard key={c.slug} collection={c} i={i} onOpenCollection={onOpenCollection} size="grid" />
            ))}
          </div>
        </div>
      ) : (
        <div className="home-sections tone-dark collections-rows">
          {groups.map((g) => (
            <Section key={g.id} className="hs-row hs-collections">
              <RowHead title={`${g.label} · ${g.items.length}`} link={{ href: "/collections", run: () => pick(g.id) }} />
              <Rail label={g.label}>
                {g.items.map((c, i) => (
                  <CollectionCard key={c.slug} collection={c} i={i} onOpenCollection={onOpenCollection} />
                ))}
              </Rail>
            </Section>
          ))}
        </div>
      )}
    </main>
  );
}

const pad2 = (n) => String(n).padStart(2, "0");

/**
 * /collection/avengers : grande image de la saga, son nom en géant, puis tous les films dans
 * l'ordre. `collection` peut n'être qu'un résumé (sans films) le temps du chargement.
 */
export function CollectionView({
  collection,
  loading = false,
  others = [],
  inList,
  onOpen,
  onPlay,
  onToggleList,
  onOpenCollection,
}) {
  const preview = usePreview();
  if (!collection) {
    return (
      <main className="cpage">
        <section className="cstage is-empty">
          <div className="cstage-inner">
            <p className="cstage-kicker">Collection</p>
            {loading ? (
              <>
                <span className="skeleton-line" style={{ width: "min(520px, 70%)", height: 64, borderRadius: 18 }} />
                <span className="skeleton-line" style={{ width: "min(420px, 60%)" }} />
              </>
            ) : (
              <>
                <h1 className="cstage-title">Introuvable</h1>
                <p className="cstage-overview">Cette collection n'existe pas ou n'est plus disponible.</p>
              </>
            )}
          </div>
        </section>
      </main>
    );
  }

  const parts = collection.parts || [];
  const first = parts[0];
  const art = collection.backdrop ? tmdbImage(collection.backdrop, "original") : null;
  const category = COLLECTION_CATEGORIES.find((c) => c.id === collection.category);
  const pool = others.filter((c) => c.slug !== collection.slug);
  const sameCategory = category ? pool.filter((c) => c.category === category.id).slice(0, 18) : [];
  const elsewhere = interleaveByCategory(
    pool.filter((c) => !sameCategory.includes(c)),
    18
  );
  const titleSize = collection.name.length > 22 ? "is-long" : collection.name.length > 12 ? "is-mid" : "";

  return (
    <main className="cpage">
      <section className="cstage tone-dark">
        <div className="cstage-media" aria-hidden="true">
          {art && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={art} alt="" decoding="async" fetchPriority="high" />
          )}
        </div>
        <div className="cstage-veil" aria-hidden="true" />
        <div className="cstage-inner">
          <p className="cstage-kicker">
            Collection
            <span aria-hidden="true">·</span>
            {collection.count} films
            {collection.years && (
              <>
                <span aria-hidden="true">·</span>
                {collection.years}
              </>
            )}
          </p>
          <h1 className={`cstage-title ${titleSize}`}>{collection.name}</h1>
          {collection.overview && <p className="cstage-overview">{collection.overview}</p>}
          <div className="cstage-actions">
            {first && (
              <Go className="btn btn-light" href={playerPath(first)} run={() => onPlay(first.id, first)}>
                <PlayIcon size={16} />
                Regarder le premier film
              </Go>
            )}
            {first && first.title !== collection.name && (
              <Go className="liquid liquid-pill" href={titlePath(first)} run={() => onOpen(first.id, first)}>
                {first.title}
              </Go>
            )}
          </div>
        </div>
      </section>

      <div className="home-sections tone-dark cpage-body">
        <Section className="hs-parts">
          <RowHead title="Tous les films, dans l'ordre" />
          <ol className="cparts">
            {loading && !parts.length
              ? Array.from({ length: Math.min(collection.count || 6, 12) }, (_, i) => (
                  <li key={i} className="cpart">
                    <span className="cpart-num">{pad2(i + 1)}</span>
                    <span className="cpart-skeleton skeleton-block" />
                  </li>
                ))
              : parts.map((item, i) => (
                  <li key={`${item.id}-${i}`} className="cpart">
                    <span className="cpart-num">
                      {pad2(i + 1)}
                      {item.year && <small>{item.year}</small>}
                    </span>
                    <LandscapeCard item={item} i={i} onOpen={onOpen} preview={preview} />
                  </li>
                ))}
          </ol>
        </Section>

        {sameCategory.length > 0 && (
          <Section className="hs-row hs-collections">
            <RowHead title={`Plus de sagas · ${category.label}`} />
            <Rail label={`Plus de sagas ${category.label}`}>
              {sameCategory.map((c, i) => (
                <CollectionCard key={c.slug} collection={c} i={i} onOpenCollection={onOpenCollection} />
              ))}
            </Rail>
          </Section>
        )}

        {elsewhere.length > 0 && (
          <Section className="hs-row hs-collections">
            <RowHead title="Autres collections" />
            <Rail label="Autres collections">
              {elsewhere.map((c, i) => (
                <CollectionCard key={c.slug} collection={c} i={i} onOpenCollection={onOpenCollection} />
              ))}
            </Rail>
          </Section>
        )}
      </div>
      <Preview preview={preview} inList={inList} onOpen={onOpen} onPlay={onPlay} onToggleList={onToggleList} />
    </main>
  );
}
