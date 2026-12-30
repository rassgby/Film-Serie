"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CheckIcon, ChevronIcon, CloseIcon, PlayIcon, PlusIcon, StarIcon } from "./Icons";
import { collectionPath, isPlainClick, playerPath, searchPath, titlePath } from "../lib/routes";
import { tmdbImage } from "../lib/vidzy";
import { formatLangBadge } from "../lib/lang";
import { kindOf } from "./PosterCard";

/* ==========================================================================
   Accueil, sous le haut de page : rangées denses de cartes paysage (image + logo
   du titre), top 10 à grands chiffres, aperçu qui s'agrandit au survol, et un
   panneau « collection ». Surfaces en verre « liquide » sur le fond brumeux.
   ========================================================================== */

const RAIL_LIMIT = 30;
const PREVIEW_DELAY = 420;

// Apparition douce quand la section entre à l'écran (une seule fois).
function useReveal() {
  const ref = useRef(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || shown) return;
    if (typeof IntersectionObserver === "undefined") {
      setShown(true);
      return;
    }
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setShown(true);
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.02 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [shown]);
  return [ref, shown];
}

// Reflet qui suit la souris (et légère inclinaison 3D quand « tilt » est donné, en degrés).
export function sheen(tilt = 0) {
  return {
    onPointerMove(e) {
      if (e.pointerType !== "mouse") return;
      const el = e.currentTarget;
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = (e.clientY - r.top) / r.height;
      el.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
      el.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
      if (tilt) {
        el.style.setProperty("--rx", `${((0.5 - y) * tilt).toFixed(2)}deg`);
        el.style.setProperty("--ry", `${((x - 0.5) * tilt).toFixed(2)}deg`);
      }
    },
    onPointerLeave(e) {
      const el = e.currentTarget;
      ["--mx", "--my", "--rx", "--ry"].forEach((p) => el.style.removeProperty(p));
    },
  };
}

// Lien natif (nouvel onglet, copie) qui navigue sans recharger sur un clic simple.
export function Go({ href, run, className, children, ...rest }) {
  return (
    <a
      className={className}
      href={href}
      onClick={(e) => {
        if (!isPlainClick(e)) return;
        e.preventDefault();
        run();
      }}
      {...rest}
    >
      {children}
    </a>
  );
}

function seasonsLabel(item) {
  const n = (item.seasons || []).filter((s) => s.season > 0).length;
  return n ? `${n} saison${n > 1 ? "s" : ""}` : null;
}

const ratingText = (r) => (r ? r.toFixed(1).replace(".", ",") : null);

function artOf(item, size = "w780") {
  if (item.backdrop) return tmdbImage(item.backdrop, size);
  if (item.poster) return tmdbImage(item.poster, "w500");
  return null;
}

/* ------------------------------------------------------- aperçu au survol */

// Un seul aperçu pour toute la page : la carte survolée s'agrandit (après un court délai)
// avec les boutons Regarder / Ma liste / Fiche, les genres et le début du résumé.
export function usePreview() {
  const [state, setState] = useState(null); // { item, left, top, width, origin }
  const timer = useRef(null);
  const canHover = useRef(false);

  useEffect(() => {
    const m = window.matchMedia("(hover: hover) and (pointer: fine)");
    const update = () => (canHover.current = m.matches);
    update();
    m.addEventListener("change", update);
    const close = () => setState(null);
    window.addEventListener("scroll", close, { passive: true });
    window.addEventListener("resize", close);
    return () => {
      m.removeEventListener("change", update);
      window.removeEventListener("scroll", close);
      window.removeEventListener("resize", close);
      clearTimeout(timer.current);
    };
  }, []);

  const enter = useCallback((e, item) => {
    if (!canHover.current) return;
    const el = e.currentTarget;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const r = el.getBoundingClientRect();
      const width = Math.round(r.width * 1.42);
      const vw = document.documentElement.clientWidth;
      const margin = 16;
      let left = r.left + r.width / 2 - width / 2;
      let origin = "center";
      if (left < margin) {
        left = Math.max(margin, r.left);
        origin = "left";
      } else if (left + width > vw - margin) {
        left = Math.min(vw - margin - width, r.right - width);
        origin = "right";
      }
      const top = r.top + window.scrollY - r.height * 0.24;
      setState({ item, left: left + window.scrollX, top, width, origin });
    }, PREVIEW_DELAY);
  }, []);

  const leave = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState(null), 140);
  }, []);

  const keep = useCallback(() => clearTimeout(timer.current), []);
  const close = useCallback(() => {
    clearTimeout(timer.current);
    setState(null);
  }, []);

  return { state, enter, leave, keep, close };
}

export function Preview({ preview, inList, onOpen, onPlay, onToggleList }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const s = preview.state;
  if (!mounted || !s) return null;
  const { item } = s;
  const listed = inList?.has(item.id);
  const badge = formatLangBadge(item);
  const meta = [item.year, seasonsLabel(item)].filter(Boolean);
  const art = artOf(item, "w780");
  const run = (fn) => () => {
    preview.close();
    fn();
  };

  return createPortal(
    <div
      className={`hp liquid origin-${s.origin}`}
      style={{ left: s.left, top: s.top, width: s.width }}
      onPointerEnter={preview.keep}
      onPointerLeave={preview.leave}
      key={item.id}
    >
      <Go className="hp-media" href={titlePath(item)} run={run(() => onOpen(item.id, item))} aria-label={`Ouvrir la fiche de ${item.title}`}>
        <span className="hp-art" style={{ background: item.bg }}>
          {art && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={art} alt="" decoding="async" />
          )}
        </span>
        <span className="lcard-shade" aria-hidden="true" />
        <span className="lcard-brand">
          {item.logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="lcard-logo" src={tmdbImage(item.logo, "w300")} alt="" />
          ) : (
            <span className="lcard-name">{item.title}</span>
          )}
        </span>
      </Go>
      <div className="hp-body">
        <div className="hp-actions">
          {item.playable !== false && (
            <Go className="hp-play" href={playerPath(item)} run={run(() => onPlay(item.id, item))} aria-label={`Regarder ${item.title}`}>
              <PlayIcon size={18} />
            </Go>
          )}
          {onToggleList && (
            <button
              type="button"
              className={`hp-round${listed ? " is-on" : ""}`}
              onClick={() => onToggleList(item.id, item)}
              aria-pressed={!!listed}
              aria-label={listed ? `Retirer ${item.title} de ma liste` : `Ajouter ${item.title} à ma liste`}
              title={listed ? "Retirer de ma liste" : "Ajouter à ma liste"}
            >
              {listed ? <CheckIcon size={17} /> : <PlusIcon size={17} />}
            </button>
          )}
          <Go className="hp-round hp-info" href={titlePath(item)} run={run(() => onOpen(item.id, item))} aria-label="Plus d'infos" title="Plus d'infos">
            <ChevronIcon dir="down" size={18} />
          </Go>
        </div>
        <p className="hp-meta">
          <span className="hp-kind">{kindOf(item)}</span>
          {meta.map((m) => (
            <span key={m}>{m}</span>
          ))}
          {item.rating ? (
            <span className="hp-rating">
              <StarIcon size={12} />
              {ratingText(item.rating)}
            </span>
          ) : null}
          {badge && <span className="hp-chip">{badge}</span>}
        </p>
        {item.genres?.length > 0 && <p className="hp-genres">{item.genres.slice(0, 3).join(" • ")}</p>}
        {item.overview && <p className="hp-overview">{item.overview}</p>}
      </div>
    </div>,
    document.body
  );
}

/* ---------------------------------------------------------- carte paysage */

export function LandscapeCard({ item, i = 0, mono = false, onOpen, preview }) {
  const art = artOf(item, "w780");
  const badge = formatLangBadge(item);
  return (
    <div
      className={`lcard rv${mono ? " is-mono" : ""}`}
      style={{ "--i": Math.min(i, 8) }}
      onPointerEnter={(e) => preview?.enter(e, item)}
      onPointerLeave={() => preview?.leave()}
    >
      <div className="lcard-frame" {...sheen()}>
        <Go
          className="lcard-link"
          href={titlePath(item)}
          run={() => {
            preview?.close();
            onOpen(item.id, item);
          }}
          aria-label={`${item.title}, ${kindOf(item)}${item.year ? `, ${item.year}` : ""}`}
        >
          <span className={`lcard-art${item.backdrop ? "" : " is-poster"}`} style={{ background: item.bg }}>
            {art && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={art} alt="" loading="lazy" decoding="async" />
            )}
          </span>
          <span className="lcard-shade" aria-hidden="true" />
          <span className="lcard-brand" aria-hidden="true">
            {item.logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="lcard-logo" src={tmdbImage(item.logo, "w300")} alt="" loading="lazy" decoding="async" />
            ) : (
              <span className="lcard-name">{item.title}</span>
            )}
            <span className="lcard-meta">
              {item.year}
              {item.rating ? (
                <>
                  <StarIcon size={10} />
                  {ratingText(item.rating)}
                </>
              ) : null}
            </span>
          </span>
        </Go>
        <span className="ptile-shine" aria-hidden="true" />
        {badge && (
          <span className="glass-chip lcard-badge" aria-hidden="true">
            {badge}
          </span>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------ carte collection */

// Carte d'une saga : son image, son nom en grand et le nombre de films.
export function CollectionCard({ collection: c, i = 0, onOpenCollection, size = "" }) {
  const art = c.backdrop ? tmdbImage(c.backdrop, "w780") : c.poster ? tmdbImage(c.poster, "w500") : null;
  return (
    <div className={`colcard rv${size ? ` is-${size}` : ""}`} style={{ "--i": Math.min(i, 8) }}>
      <Go
        className="colcard-link"
        href={collectionPath(c)}
        run={() => onOpenCollection(c.slug)}
        aria-label={`Collection ${c.name}, ${c.count} films`}
        {...sheen()}
      >
        <span className="colcard-art">
          {art && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={art} alt="" loading="lazy" decoding="async" />
          )}
        </span>
        <span className="colcard-shade" aria-hidden="true" />
        <span className="ptile-shine" aria-hidden="true" />
        <span className="glass-chip colcard-count">{c.count} films</span>
        <span className="colcard-text">
          <span className="colcard-kicker">Collection{c.years ? ` · ${c.years}` : ""}</span>
          <span className="colcard-name">{c.name}</span>
        </span>
      </Go>
    </div>
  );
}

function CollectionsRow({ section, onOpenCollection, onBrowseCollections }) {
  if (!onOpenCollection) return null;
  const link = onBrowseCollections ? { href: "/collections", run: onBrowseCollections } : null;
  return (
    <Section className="hs-row hs-collections">
      <RowHead title={section.title} link={link} />
      <Rail label={section.title}>
        {section.items.map((c, i) => (
          <CollectionCard key={c.slug} collection={c} i={i} onOpenCollection={onOpenCollection} />
        ))}
      </Rail>
    </Section>
  );
}

/* ------------------------------------------------- rangée et en-têtes */

// Rangée qui défile, avec des flèches de verre sur les bords (visibles au survol).
export function Rail({ label, className = "", children, as: Tag = "div" }) {
  const ref = useRef(null);
  const [edges, setEdges] = useState({ start: true, end: false });
  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setEdges({ start: el.scrollLeft <= 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 });
  }, []);
  useEffect(() => {
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [update]);
  const scroll = (dir) => {
    const el = ref.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.82, behavior: "smooth" });
  };
  return (
    <div className="rail-wrap">
      <Tag className={`hs-rail noscroll ${className}`} ref={ref} onScroll={update}>
        {children}
      </Tag>
      <button
        type="button"
        className="liquid liquid-round rail-arrow is-prev"
        onClick={() => scroll(-1)}
        disabled={edges.start}
        aria-label={`Précédents — ${label}`}
      >
        <ChevronIcon dir="left" size={20} />
      </button>
      <button
        type="button"
        className="liquid liquid-round rail-arrow is-next"
        onClick={() => scroll(1)}
        disabled={edges.end}
        aria-label={`Suivants — ${label}`}
      >
        <ChevronIcon size={20} />
      </button>
    </div>
  );
}

export function RowHead({ title, link }) {
  return (
    <header className="row-head rv">
      {link ? (
        <Go className="row-title row-link" href={link.href} run={link.run}>
          <h2>{title}</h2>
          <span className="row-more">
            <span className="row-more-text">Tout voir</span>
            <ChevronIcon size={16} />
          </span>
        </Go>
      ) : (
        <h2 className="row-title">{title}</h2>
      )}
    </header>
  );
}

export function Section({ className = "", children }) {
  const [ref, shown] = useReveal();
  return (
    <section ref={ref} className={`hs ${className}`} data-reveal={shown ? "in" : "out"}>
      {children}
    </section>
  );
}

const browseLink = (section, onBrowse) =>
  section.category && onBrowse ? { href: searchPath(section.category), run: () => onBrowse(section.category) } : null;

/* ----------------------------------------------------------------- sections */

// Reprendre la lecture : cartes paysage plus grandes, plaque de verre et lecture directe.
function ContinueSection({ items, onResume, onRemove }) {
  return (
    <Section className="hs-continue">
      <RowHead title="Reprendre la lecture" />
      <Rail label="Reprendre la lecture">
        {items.map((item, i) => {
          const isTv = item.type === "tv";
          const s = item.season || 1;
          const e = item.episode || 1;
          const img = artOf(item, "w780");
          return (
            <article key={`${item.id}-${i}`} className="ccard rv" style={{ "--i": Math.min(i, 8) }} {...sheen()}>
              <Go
                className="ccard-link"
                href={playerPath(item, s, e)}
                run={() => onResume(item.id, s, e)}
                aria-label={`Reprendre ${item.title}${isTv ? `, épisode ${e}, saison ${s}` : ""}`}
              >
                <span className="ccard-art" style={{ background: item.bg }}>
                  {img && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={img} alt="" loading="lazy" decoding="async" />
                  )}
                </span>
                <span className="ptile-shine" aria-hidden="true" />
                <span className="liquid dark ccard-plate" aria-hidden="true">
                  <span className="ccard-text">
                    <span className="ccard-kicker">{isTv ? `Épisode ${e} · Saison ${s}` : `Film · ${item.year || "Reprendre"}`}</span>
                    <span className="ccard-title">{item.title}</span>
                  </span>
                  <span className="ccard-play">
                    <PlayIcon size={18} />
                  </span>
                </span>
              </Go>
              {onRemove && (
                <button
                  type="button"
                  className="liquid dark liquid-round ccard-remove"
                  title="Retirer de « Reprendre la lecture »"
                  aria-label={`Retirer ${item.title} de « Reprendre la lecture »`}
                  onClick={() => onRemove(item.id)}
                >
                  <CloseIcon size={15} />
                </button>
              )}
            </article>
          );
        })}
      </Rail>
    </Section>
  );
}

// Top 10 : grands chiffres de verre, chacun suivi de sa carte paysage.
export function TopTenSection({ section, onOpen, preview }) {
  return (
    <Section className="hs-top">
      <RowHead title={section.title} />
      <Rail label={section.title} as="ol" className="top-rail">
        {section.items.slice(0, 10).map((item, i) => (
          <li key={`${item.id}-${i}`} className="top-item" style={{ "--digits": String(i + 1).length }}>
            <span className="top-num rv" style={{ "--i": Math.min(i, 8) }} aria-hidden="true">
              {i + 1}
            </span>
            <LandscapeCard item={item} i={i} onOpen={onOpen} preview={preview} />
          </li>
        ))}
      </Rail>
    </Section>
  );
}

// Rangée de cartes paysage (option « mono » : noir et blanc, la couleur revient au survol).
function RailSection({ section, onOpen, onBrowse, preview }) {
  return (
    <Section className={`hs-row${section.mono ? " is-mono" : ""}`}>
      <RowHead title={section.title} link={browseLink(section, onBrowse)} />
      <Rail label={section.title}>
        {section.items.slice(0, RAIL_LIMIT).map((item, i) => (
          <LandscapeCard key={`${item.id}-${i}`} item={item} i={i} mono={section.mono} onOpen={onOpen} preview={preview} />
        ))}
      </Rail>
    </Section>
  );
}

// Affiche portrait du panneau collection.
function PosterTile({ item, i = 0, onOpen, onPlay, onFocusItem }) {
  const poster = item.poster ? tmdbImage(item.poster, "w342") : null;
  return (
    <div className="ptile rv" style={{ "--i": Math.min(i, 8) }} onPointerEnter={onFocusItem} onFocus={onFocusItem}>
      <div className="ptile-card" {...sheen(10)}>
        <Go className="ptile-link" href={titlePath(item)} run={() => onOpen(item.id)} aria-label={`${item.title}, ${item.metaLine || kindOf(item)}`}>
          <span className="ptile-art" style={{ background: item.bg }}>
            {poster && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={poster} alt="" loading="lazy" decoding="async" />
            )}
          </span>
        </Go>
        <span className="ptile-shine" aria-hidden="true" />
        {item.playable !== false && (
          <Go
            className="liquid liquid-round ptile-play"
            href={playerPath(item)}
            run={() => onPlay(item.id)}
            aria-label={`Regarder ${item.title}`}
            tabIndex={-1}
          >
            <PlayIcon size={17} />
          </Go>
        )}
      </div>
      <div className="ptile-title">{item.title}</div>
      <div className="ptile-meta">{item.metaLine}</div>
    </div>
  );
}

// Collection : un grand panneau sombre dont le fond suit l'affiche survolée.
function CollectionSection({ section, onOpen, onPlay }) {
  const items = section.items.slice(0, RAIL_LIMIT);
  const [active, setActive] = useState(() => Math.max(0, items.findIndex((t) => t.backdrop)));
  // Fonds déjà affichés : on les garde pour un fondu enchaîné d'une affiche à l'autre.
  const [seen, setSeen] = useState(() => new Set([active]));
  const item = items[active] || items[0];
  if (!item) return null;
  const show = (i) => {
    setActive(i);
    setSeen((prev) => (prev.has(i) ? prev : new Set(prev).add(i)));
  };
  const meta = [kindOf(item), item.year, item.genres?.[0]].filter(Boolean).join(" · ");
  return (
    <Section className="hs-collection">
      <div className="coll tone-dark rv">
        <div className="coll-bg" aria-hidden="true">
          {items.map((t, i) =>
            seen.has(i) ? (
              <span key={`${t.id}-${i}`} className={`coll-layer${i === active ? " is-on" : ""}`} style={{ background: t.bg }}>
                {artOf(t, "w1280") && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={artOf(t, "w1280")} alt="" decoding="async" />
                )}
              </span>
            ) : null
          )}
        </div>
        <span className="coll-veil" aria-hidden="true" />
        <div className="coll-inner">
          <header className="hs-head">
            <div className="hs-head-main">
              <p className="hs-kicker">
                <span className="hs-rule" aria-hidden="true" />
                {section.kicker}
              </p>
              <h2 className="hs-title">{section.title}</h2>
            </div>
            {section.blurb && <p className="hs-blurb">{section.blurb}</p>}
          </header>
          <div className="coll-now" key={item.id} aria-live="polite">
            <p className="coll-meta">{meta}</p>
            {item.logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="coll-logo" src={tmdbImage(item.logo, "w500")} alt={item.title} />
            ) : (
              <p className="coll-name">{item.title}</p>
            )}
            {item.overview && <p className="coll-overview">{item.overview}</p>}
            <div className="coll-actions">
              {item.playable !== false && (
                <Go className="btn btn-light" href={playerPath(item)} run={() => onPlay(item.id)}>
                  <PlayIcon size={16} />
                  Regarder
                </Go>
              )}
              <Go className="liquid dark liquid-pill" href={titlePath(item)} run={() => onOpen(item.id)}>
                En savoir plus
              </Go>
            </div>
          </div>
          <div className="liquid dark coll-tray">
            <Rail label={section.title} className="coll-rail">
              {items.map((t, i) => (
                <PosterTile key={`${t.id}-${i}`} item={t} i={i} onOpen={onOpen} onPlay={onPlay} onFocusItem={() => show(i)} />
              ))}
            </Rail>
          </div>
        </div>
      </div>
    </Section>
  );
}

const LAYOUTS = {
  top10: TopTenSection,
  collection: CollectionSection,
  collections: CollectionsRow,
  rail: RailSection,
};

/* -------------------------------------------------------------------- coda */

function Coda({ onNav }) {
  const links = [
    { key: "films", href: "/films", label: "Films" },
    { key: "series", href: "/series", label: "Séries" },
    { key: "anime", href: "/animes", label: "Animés" },
    { key: "collections", href: "/collections", label: "Collections" },
    { key: "sports", href: "/sport", label: "Direct" },
    { key: "watchlist", href: "/ma-liste", label: "Ma liste" },
    { key: "search", href: "/recherche", label: "Rechercher" },
  ];
  return (
    <footer className="home-coda">
      <div className="coda-top">
        <p className="coda-line">Films, séries, animés et sport en direct.</p>
        <nav className="liquid coda-nav" aria-label="Parcourir SMRGSTREAM">
          {links.map((l) => (
            <Go key={l.key} className="coda-link" href={l.href} run={() => onNav(l.key)}>
              {l.label}
            </Go>
          ))}
        </nav>
      </div>
      <div className="coda-word" aria-hidden="true">
        SMRGSTREAM
      </div>
    </footer>
  );
}

export default function HomeSections({
  sections = [],
  historyItems = [],
  inList,
  onOpen,
  onPlay,
  onResume,
  onRemoveHistory,
  onBrowse,
  onNav,
  onToggleList,
  onOpenCollection,
  onBrowseCollections,
}) {
  const preview = usePreview();
  return (
    <div className="home-sections tone-dark">
      {historyItems.length > 0 && <ContinueSection items={historyItems} onResume={onResume} onRemove={onRemoveHistory} />}
      {sections.map((section) => {
        if (!section.items?.length) return null;
        const Layout = LAYOUTS[section.layout] || RailSection;
        return (
          <Layout
            key={section.id}
            section={section}
            onOpen={onOpen}
            onPlay={onPlay}
            onBrowse={onBrowse}
            onOpenCollection={onOpenCollection}
            onBrowseCollections={onBrowseCollections}
            preview={preview}
          />
        );
      })}
      {onNav && <Coda onNav={onNav} />}
      <Preview preview={preview} inList={inList} onOpen={onOpen} onPlay={onPlay} onToggleList={onToggleList} />
    </div>
  );
}
