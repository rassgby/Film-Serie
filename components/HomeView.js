"use client";
import { useEffect, useRef, useState } from "react";
import { PlayIcon, InfoIcon, ChevronIcon, CloseIcon } from "./Icons";
import { isPlainClick, playerPath, titlePath } from "../lib/routes";
import { tmdbImage } from "../lib/vidzy";
import { formatLangBadge } from "../lib/lang";
import PosterCard, { kindOf } from "./PosterCard";

const HERO_INTERVAL_MS = 6000;

// Rangée horizontale avec boutons précédent / suivant (utile à la souris).
function Row({ title, children }) {
  const ref = useRef(null);
  const scroll = (dir) => {
    const el = ref.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: "smooth" });
  };
  return (
    <section className="section">
      <div className="section-head">
        <h2 className="section-title">{title}</h2>
        <div className="row-ctrl">
          <button className="icon-btn" onClick={() => scroll(-1)} aria-label="Précédent">
            <ChevronIcon dir="left" size={18} />
          </button>
          <button className="icon-btn" onClick={() => scroll(1)} aria-label="Suivant">
            <ChevronIcon size={18} />
          </button>
        </div>
      </div>
      <div className="row noscroll" ref={ref}>
        {children}
      </div>
    </section>
  );
}

function HeroCarousel({ items, onOpen, onPlay }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (items.length <= 1 || paused) return;
    const id = setInterval(() => setIndex((i) => (i + 1) % items.length), HERO_INTERVAL_MS);
    return () => clearInterval(id);
  }, [items.length, paused]);

  const hero = items[Math.min(index, items.length - 1)];
  if (!hero) return null;
  const playable = hero.playable !== false;

  return (
    <section
      className={`hero${hero.backdrop ? " hero--backdrop" : ""}`}
      aria-roledescription="carrousel"
      aria-label="À la une"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setPaused(false)}
    >
      {items.map((item, i) => {
        // Seules la diapo courante, la précédente et la suivante chargent leur image.
        const gap = Math.min((i - index + items.length) % items.length, (index - i + items.length) % items.length);
        if (gap > 1) return null;
        return (
          <div key={item.id} className="tint" style={{ background: item.bg, opacity: i === index ? 1 : 0 }}>
            {item.backdrop ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="tint-backdrop" src={tmdbImage(item.backdrop, "w1280")} alt="" decoding="async" />
            ) : (
              item.poster && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={tmdbImage(item.poster, "w500")} alt="" decoding="async" />
              )
            )}
          </div>
        );
      })}
      <div className="tint-wash" />

      <div className="hero-body" key={hero.id}>
        <div className="hero-copy">
          <div className="kicker">
            {kindOf(hero)}
            {hero.year ? ` · ${hero.year}` : ""}
          </div>
          <h1 className="hero-title">{hero.title}</h1>
          {(hero.genres || []).length > 0 && (
            <div className="chip-row" style={{ marginBottom: 22 }}>
              {hero.genres.slice(0, 3).map((g) => (
                <span key={g} className="chip">{g}</span>
              ))}
              {(hero.languages || []).map((l) => (
                <span key={l} className="chip chip-solid" style={{ textTransform: "uppercase" }}>{l}</span>
              ))}
            </div>
          )}
          {hero.overview && <p className="lead">{hero.overview}</p>}
          <div className="hero-actions">
            <button className="btn btn-primary" onClick={() => onPlay(hero.id)}>
              {playable ? <PlayIcon /> : <InfoIcon />}
              {playable ? "Lecture" : "Voir la fiche"}
            </button>
            {playable && (
              <button className="btn btn-secondary" onClick={() => onOpen(hero.id)}>
                <InfoIcon />
                Plus d&apos;infos
              </button>
            )}
          </div>
        </div>

        {hero.poster && !hero.backdrop && (
          <a
            className="hero-poster"
            href={titlePath(hero)}
            aria-label={`Voir la fiche : ${hero.title}`}
            onClick={(e) => {
              if (!isPlainClick(e)) return;
              e.preventDefault();
              onOpen(hero.id);
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={tmdbImage(hero.poster, "w500")} fetchPriority="high" alt="" />
          </a>
        )}
      </div>

      {items.length > 1 && (
        <div className="hero-dots">
          {items.map((item, i) => (
            <button
              key={item.id}
              type="button"
              className={i === index ? "active" : ""}
              aria-label={`Afficher ${item.title}`}
              aria-current={i === index ? "true" : undefined}
              onClick={() => setIndex(i)}
            />
          ))}
        </div>
      )}
    </section>
  );
}

// Carte « Reprendre » : vrai lien vers le lecteur, au bon épisode.
function HistoryCard({ item, onResume, onRemove }) {
  const isTv = item.type === "tv";
  const s = item.season || 1;
  const e = item.episode || 1;
  const epText = isTv ? `S${s} · E${e}` : null;
  const image = item.backdrop ? tmdbImage(item.backdrop, "w780") : item.poster ? tmdbImage(item.poster, "w500") : null;

  return (
    <div className="history-card">
      <a
        className="history-link"
        href={playerPath(item, s, e)}
        aria-label={`Reprendre ${item.title}${epText ? `, ${epText}` : ""}`}
        onClick={(ev) => {
          if (!isPlainClick(ev)) return;
          ev.preventDefault();
          onResume(item.id, s, e);
        }}
      >
        <div className="history-thumb" style={{ background: item.bg }}>
          {image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={image} alt="" loading="lazy" decoding="async" />
          )}
          <div className="history-shade" />
          <div className="history-play">
            <span>
              <PlayIcon size={18} />
            </span>
          </div>
          {epText && <span className="kind-badge">{epText}</span>}
        </div>
        <div className="card-title">{item.title}</div>
        <div className="card-meta">{isTv ? `Reprendre l'épisode ${e} · saison ${s}` : "Reprendre le film"}</div>
      </a>
      {onRemove && (
        <button
          type="button"
          className="icon-btn history-remove"
          title="Retirer de « Reprendre »"
          aria-label={`Retirer ${item.title} de « Reprendre la lecture »`}
          onClick={() => onRemove(item.id)}
        >
          <CloseIcon size={14} />
        </button>
      )}
    </div>
  );
}

export default function HomeView({ heroItems, historyItems = [], rows, onOpen, onPlay, onResume, onRemoveHistory }) {
  return (
    <main className="page">
      <div className="container">
        <HeroCarousel items={heroItems} onOpen={onOpen} onPlay={onPlay} />

        {historyItems.length > 0 && (
          <Row title="Reprendre la lecture">
            {historyItems.map((item) => (
              <HistoryCard key={item.id} item={item} onResume={onResume} onRemove={onRemoveHistory} />
            ))}
          </Row>
        )}

        {rows.map((row) => (
          <Row key={row.label} title={row.label}>
            {row.items.map((item, idx) => (
              <PosterCard key={`${item.id}-${idx}`} item={item} badge={formatLangBadge(item)} onOpen={(it) => onOpen(it.id)} />
            ))}
          </Row>
        ))}
      </div>
    </main>
  );
}
