"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PlayIcon } from "./Icons";
import { isPlainClick, playerPath, sportPlayerPath, titlePath } from "../lib/routes";
import { tmdbImage } from "../lib/vidzy";
import { useImageTone } from "../lib/useImageTone";
import { kindOf } from "./PosterCard";
import HomeSections from "./HomeSections";

const HERO_INTERVAL_MS = 8000;

/**
 * Taille du titre géant (maquette Seetaan) : un titre court remplit près des deux tiers de
 * la largeur sur une ligne, un titre long passe sur deux ou trois lignes, sans dépasser la
 * hauteur disponible ni couper un mot. Renvoie une valeur CSS (ex. « min(38vw, 55vh) »).
 */
export function giantTitleSize(title = "", { width = 128, height = 50, max = 40 } = {}) {
  const len = Math.max(String(title).length, 3);
  const longest = Math.max(3, ...String(title).split(/\s+/).map((w) => w.length));
  const lines = len <= 12 ? 1 : len <= 26 ? 2 : 3;
  const vw = Math.min(max, (width * lines) / len, width / longest);
  const vh = height / lines / 0.9;
  return `min(${vw.toFixed(2)}vw, ${vh.toFixed(2)}vh)`;
}

// Plus petite longueur possible de la ligne la plus longue en coupant le titre en
// « lines » lignes au plus, sans couper de mot.
function longestLine(words, lines) {
  const memo = new Map();
  const best = (start, left) => {
    if (start === words.length) return 0;
    const key = `${start}-${left}`;
    if (memo.has(key)) return memo.get(key);
    let out = Infinity;
    let len = -1;
    for (let end = start; end < words.length; end++) {
      len += words[end].length + 1;
      if (left === 1 && end < words.length - 1) continue;
      out = Math.min(out, Math.max(len, left > 1 ? best(end + 1, left - 1) : 0));
    }
    memo.set(key, out);
    return out;
  };
  return best(0, lines);
}

/**
 * Titre géant sur téléphone : il n'a que la largeur laissée par le bandeau vertical
 * (environ l'écran moins 150 px). On choisit le nombre de lignes qui donne le plus gros
 * titre sans couper de mot ni dépasser « height » pixels.
 */
export function giantMobileSize(title = "", height = 320) {
  const words = String(title).split(/\s+/).filter(Boolean);
  if (!words.length) return "48px";
  let pick = null;
  for (let n = 1; n <= Math.min(4, words.length); n++) {
    const chars = Math.max(longestLine(words, n), 3);
    const ratio = 1 / (chars * 0.58);
    const cap = height / (n * 0.92);
    const size = Math.min(240 * ratio, cap); // 240 px : largeur utile d'un écran de 390 px
    if (!pick || size > pick.size + 0.5) pick = { ratio, cap, size };
  }
  return `min(calc((100vw - 150px) * ${pick.ratio.toFixed(4)}), ${Math.round(pick.cap)}px, 132px)`;
}

export function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(m.matches);
    update();
    m.addEventListener("change", update);
    return () => m.removeEventListener("change", update);
  }, []);
  return reduced;
}

function kickoffLabel(timestamp) {
  if (!timestamp) return "Bientôt";
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "Bientôt";
  const time = date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  const today = new Date();
  if (date.toDateString() === today.toDateString()) return `${date.getHours() >= 18 ? "Ce soir" : "Aujourd'hui"} à ${time}`;
  return `${date.toLocaleDateString("fr-FR", { weekday: "long" })} à ${time}`;
}

// Une entrée du bandeau : un titre du catalogue ou un match en direct.
function titleEntry(item, label) {
  const seasons = item.type === "tv" ? (item.seasons || []).filter((s) => s.season > 0).length : 0;
  const meta = [
    kindOf(item),
    item.year,
    seasons ? `${seasons} saison${seasons > 1 ? "s" : ""}` : item.genres?.[0],
  ].filter(Boolean);
  return {
    key: `t-${item.type}-${item.id}`,
    kind: "title",
    group: label,
    title: item.title,
    meta: meta.join(", "),
    overview: item.overview,
    image: item.backdrop ? tmdbImage(item.backdrop, "w1280") : item.poster ? tmdbImage(item.poster, "w780") : null,
    thumb: item.backdrop ? tmdbImage(item.backdrop, "w300") : item.poster ? tmdbImage(item.poster, "w185") : null,
    toneSrc: item.backdrop ? tmdbImage(item.backdrop, "w300") : item.poster ? tmdbImage(item.poster, "w185") : null,
    bg: item.bg,
    playable: item.playable !== false,
    item,
  };
}

function matchEntry(match, label) {
  return {
    key: `m-${match.id}`,
    kind: "match",
    group: label,
    title: match.title,
    meta: [match.isLive ? "En direct" : kickoffLabel(match.date), match.leagueName].filter(Boolean).join(", "),
    overview: match.teams?.home && match.teams?.away ? `${match.teams.home.name} reçoit ${match.teams.away.name}.` : "",
    image: match.thumbnail,
    thumb: match.thumbnail,
    toneSrc: match.thumbnail,
    badges: [match.teams?.home?.badge, match.teams?.away?.badge].filter(Boolean),
    bg: match.bg,
    playable: true,
    isLive: match.isLive,
    match,
  };
}

// Boutons d'une entrée, selon qu'il s'agit d'un titre, d'une reprise ou d'un match.
function actionsFor(entry, h) {
  if (entry.kind === "match") {
    return {
      primary: { label: "Regarder", href: sportPlayerPath(entry.match.id), run: () => h.onWatchMatch(entry.match) },
      secondary: { label: "Tout le direct", href: "/sport", run: () => h.onOpenSports() },
      open: () => h.onWatchMatch(entry.match),
    };
  }
  const { item } = entry;
  return {
    primary: entry.playable
      ? { label: "Regarder", href: playerPath(item), run: () => h.onPlay(item.id) }
      : { label: "Voir la fiche", href: titlePath(item), run: () => h.onOpen(item.id) },
    secondary: { label: "En savoir plus", href: titlePath(item), run: () => h.onOpen(item.id) },
    open: () => h.onOpen(item.id),
  };
}

// Lien qui garde le comportement natif (nouvel onglet, copie) mais navigue sans recharger.
export function ActionLink({ action, className, title, children }) {
  return (
    <a
      className={className}
      title={title}
      href={action.href}
      onClick={(e) => {
        if (!isPlainClick(e)) return;
        e.preventDefault();
        action.run();
      }}
    >
      {children}
    </a>
  );
}

function StripThumb({ entry, index, active, onSelect }) {
  const [failed, setFailed] = useState(false);
  return (
    <button
      type="button"
      data-idx={index}
      className={`strip-thumb${active ? " is-active" : ""}`}
      style={{ background: entry.bg }}
      aria-pressed={active}
      aria-label={`${entry.title} — ${entry.meta}`}
      tabIndex={active ? 0 : -1}
      onClick={() => onSelect(index)}
    >
      {entry.thumb && !failed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={entry.thumb} alt="" decoding="async" onError={() => setFailed(true)} />
      ) : (
        <span className="strip-badges">
          {entry.badges?.map((b) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={b} src={b} alt="" loading="lazy" />
          ))}
        </span>
      )}
      {entry.isLive && <span className="live-dot strip-live" aria-hidden="true" />}
    </button>
  );
}

/**
 * Haut de l'accueil (maquette Seetaan) : image plein écran, titre géant, dock de verre avec
 * les infos à gauche et le bandeau de vignettes groupées à droite. Défile tout seul.
 */
function HeroStage({ groups, handlers, onToneChange, onAmbient }) {
  const entries = useMemo(() => groups.flatMap((g) => g.entries), [groups]);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const stripRef = useRef(null);
  const reduced = useReducedMotion();

  const current = Math.min(index, entries.length - 1);
  const entry = entries[current];
  const tone = useImageTone(entry?.toneSrc, "dark");

  useEffect(() => {
    onToneChange?.(tone);
  }, [tone, onToneChange]);

  // L'image affichée sert aussi de lumière d'ambiance au bas de la page (floutée, assombrie).
  const ambientSrc = entry?.thumb || entry?.image || null;
  const ambientKey = entry?.key;
  useEffect(() => {
    if (ambientKey) onAmbient?.({ key: ambientKey, src: ambientSrc });
  }, [ambientKey, ambientSrc, onAmbient]);

  // Défilement automatique, relancé à chaque changement (manuel ou non).
  useEffect(() => {
    if (entries.length <= 1 || paused || reduced) return;
    const id = setTimeout(() => setIndex((i) => (i + 1) % entries.length), HERO_INTERVAL_MS);
    return () => clearTimeout(id);
  }, [current, entries.length, paused, reduced]);

  // Garde la vignette choisie visible dans le bandeau (horizontal sur ordinateur, vertical sur téléphone).
  useEffect(() => {
    const strip = stripRef.current;
    if (!strip) return;
    const id = setTimeout(() => {
      const el = strip.querySelector(`[data-idx="${current}"]`);
      if (!el) return;
      const vertical = strip.scrollHeight > strip.clientHeight + 2 && strip.scrollWidth <= strip.clientWidth + 2;
      const behavior = reduced ? "auto" : "smooth";
      if (vertical) strip.scrollTo({ top: el.offsetTop - (strip.clientHeight - el.offsetHeight) / 2, behavior });
      else strip.scrollTo({ left: el.offsetLeft - (strip.clientWidth - el.offsetWidth) / 2, behavior });
    }, 260);
    return () => clearTimeout(id);
  }, [current, reduced]);

  if (!entry) return null;

  const actions = actionsFor(entry, handlers);
  const count = entries.length;

  const select = (i) => {
    // Deuxième clic sur la vignette déjà choisie : on ouvre la fiche (ou le match).
    if (i === current) actions.open();
    else setIndex(i);
  };

  const onStripKey = (e) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = (current + step + count) % count;
    setIndex(next);
    requestAnimationFrame(() => stripRef.current?.querySelector(`[data-idx="${next}"]`)?.focus({ preventScroll: true }));
  };

  let offset = 0;

  return (
    <section
      className={`hero-stage tone-${tone}`}
      aria-roledescription="carrousel"
      aria-label="À la une"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setPaused(false)}
    >
      <div className="hero-media" aria-hidden="true">
        {entries.map((it, i) => {
          // Seules l'image affichée et ses deux voisines sont chargées.
          const gap = Math.min((i - current + count) % count, (current - i + count) % count);
          if (gap > 1) return null;
          return (
            <div key={it.key} className={`hero-slide${i === current ? " is-active" : ""}`} style={{ background: it.bg }}>
              {it.image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={it.image} alt="" decoding="async" fetchPriority={i === current ? "high" : "low"} />
              )}
            </div>
          );
        })}
      </div>
      <div className="hero-veil" aria-hidden="true" />

      <div className="hero-giant" aria-hidden="true">
        <span
          key={entry.key}
          style={{ "--giant": giantTitleSize(entry.title), "--giant-m": giantMobileSize(entry.title, 420) }}
        >
          {entry.title}
        </span>
      </div>

      <div className="hero-dock">
        <div className="hero-info" key={entry.key}>
          <h1 className="sr-only">{entry.title}</h1>
          <p className="hero-meta">
            {entry.isLive && <span className="live-dot" aria-hidden="true" />}
            {entry.meta}
          </p>
          {entry.overview && <p className="hero-overview">{entry.overview}</p>}
          <div className="hero-actions">
            <ActionLink action={actions.primary} className="btn btn-dark">
              <PlayIcon size={17} />
              {actions.primary.label}
            </ActionLink>
            <ActionLink action={actions.secondary} className="btn btn-outline hero-more">
              {actions.secondary.label}
            </ActionLink>
          </div>
        </div>

        <div className="hero-strip noscroll" ref={stripRef} role="group" aria-label="Choisir un titre" onKeyDown={onStripKey}>
          {groups.map((g) => {
            const start = offset;
            offset += g.entries.length;
            return (
              <div key={g.label} className="strip-group">
                <span className="strip-label">{g.label}</span>
                <div className="strip-items">
                  {g.entries.map((it, j) => (
                    <StripThumb key={it.key} entry={it} index={start + j} active={start + j === current} onSelect={select} />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export default function HomeView({
  heroGroups = [],
  liveMatches = [],
  historyItems = [],
  rows,
  onOpen,
  onPlay,
  onResume,
  onRemoveHistory,
  onWatchMatch,
  onOpenSports,
  onBrowse,
  onNav,
  inList,
  onToggleList,
  onOpenCollection,
  onBrowseCollections,
  onToneChange,
}) {
  const groups = useMemo(() => {
    const out = heroGroups
      .filter((g) => g.items.length)
      .map((g) => ({ label: g.label, entries: g.items.map((it) => titleEntry(it, g.label)) }));
    if (liveMatches.length) out.push({ label: "Direct", entries: liveMatches.map((m) => matchEntry(m, "Direct")) });
    return out;
  }, [heroGroups, liveMatches]);

  const handlers = { onOpen, onPlay, onWatchMatch, onOpenSports };

  // Calques d'ambiance : le nouveau apparaît en fondu par-dessus le précédent (deux au plus).
  const [ambient, setAmbient] = useState([]);
  const onAmbient = useCallback((layer) => {
    setAmbient((prev) => (prev[prev.length - 1]?.key === layer.key ? prev : [...prev.slice(-1), layer]));
  }, []);

  return (
    <main className="home">
      <div className="home-ambient" aria-hidden="true">
        {ambient.map((l) => (
          <span key={l.key} className="ambient-layer">
            {l.src && (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={l.src} alt="" decoding="async" />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className="is-mirror" src={l.src} alt="" decoding="async" />
              </>
            )}
          </span>
        ))}
      </div>

      {groups.length > 0 && (
        <HeroStage groups={groups} handlers={handlers} onToneChange={onToneChange} onAmbient={onAmbient} />
      )}

      <HomeSections
        sections={rows}
        historyItems={historyItems}
        onOpen={onOpen}
        onPlay={onPlay}
        onResume={onResume}
        onRemoveHistory={onRemoveHistory}
        onBrowse={onBrowse}
        onNav={onNav}
        inList={inList}
        onToggleList={onToggleList}
        onOpenCollection={onOpenCollection}
        onBrowseCollections={onBrowseCollections}
      />
    </main>
  );
}
