"use client";
import { useMemo, useState } from "react";
import { LiveIcon, PlayIcon, RefreshIcon, SearchIcon } from "./Icons";
import { sportPath, sportPlayerPath } from "../lib/routes";
import SportsGuideSection from "./SportsGuideSection";
import { Go, Rail, RowHead, Section, sheen } from "./HomeSections";

function formatKickoff(timestamp) {
  if (!timestamp) return "Horaire à venir";
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "Horaire à venir";

  const now = new Date();
  const time = date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

  const sameDay = (a, b) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();

  if (sameDay(date, now)) return `Aujourd'hui · ${time}`;

  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  if (sameDay(date, tomorrow)) return `Demain · ${time}`;

  const day = date.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" });
  return `${day} · ${time}`;
}

function formatUpdatedAt(timestamp) {
  if (!timestamp) return "";
  return new Date(timestamp).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}

function formatClock(timestamp) {
  if (!timestamp) return "";
  return new Date(timestamp).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}

const fluxLabel = (match) => {
  const n = match.sources?.length || 0;
  return n > 1 ? `${n} flux` : null;
};

// Les deux équipes, l'une sous l'autre (domicile d'abord), ou le titre de l'événement.
function Teams({ match, size = "sm" }) {
  const home = match.teams?.home;
  const away = match.teams?.away;
  if (!home?.name && !away?.name) return <p className={`mteams-title is-${size}`}>{match.title}</p>;
  return (
    <ul className={`mteams is-${size}`}>
      {[home, away].filter((t) => t?.name).map((t) => (
        <li key={t.name}>
          <span className="mteams-badge">
            {t.badge && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={t.badge} alt="" loading="lazy" decoding="async" />
            )}
          </span>
          <span className="mteams-name">{t.name}</span>
        </li>
      ))}
    </ul>
  );
}

function MatchArt({ match }) {
  const [failed, setFailed] = useState(false);
  const home = match.teams?.home;
  const away = match.teams?.away;
  if (match.thumbnail && !failed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img className="mcard-img" src={match.thumbnail} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />
    );
  }
  return (
    <span className="mcard-fallback">
      {home?.badge && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={home.badge} alt="" loading="lazy" />
      )}
      <span className="mcard-vs">VS</span>
      {away?.badge && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={away.badge} alt="" loading="lazy" />
      )}
    </span>
  );
}

function StatusChip({ match, className = "" }) {
  return match.isLive ? (
    <span className={`glass-chip mstatus is-live ${className}`}>
      <span className="live-dot" aria-hidden="true" />
      En direct
    </span>
  ) : (
    <span className={`glass-chip mstatus ${className}`} suppressHydrationWarning>
      {formatKickoff(match.date)}
    </span>
  );
}

/** Carte d'un match, au format paysage des autres pages : image, statut, ligue, équipes. */
function MatchCard({ match, i = 0, onWatch }) {
  const flux = fluxLabel(match);
  return (
    <article className="mcard rv" style={{ "--i": Math.min(i, 8) }}>
      <div className="mcard-frame" {...sheen()}>
        <Go
          className="mcard-link"
          href={sportPlayerPath(match.id)}
          run={() => onWatch(match)}
          aria-label={`${match.title}, ${match.leagueName}${match.isLive ? ", en direct" : ""}`}
        >
          <span className="mcard-art" style={{ background: match.bg }}>
            <MatchArt match={match} />
          </span>
          <span className="mcard-shade" aria-hidden="true" />
          <span className="mcard-play" aria-hidden="true">
            <PlayIcon size={18} />
          </span>
        </Go>
        <span className="ptile-shine" aria-hidden="true" />
        <StatusChip match={match} className="mcard-status" />
        <span className="glass-chip mcard-league" aria-hidden="true">
          {match.leagueIcon && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={match.leagueIcon} alt="" loading="lazy" />
          )}
          {match.leagueName}
        </span>
      </div>
      <div className="mcard-info">
        <Teams match={match} />
        {flux && <span className="mcard-flux">{flux}</span>}
      </div>
    </article>
  );
}

function MatchSkeleton() {
  return (
    <div className="mcard is-skeleton" aria-hidden="true">
      <div className="mcard-frame sport-thumb loading" />
      <span className="skeleton-line" style={{ width: "70%" }} />
      <span className="skeleton-line short" />
    </div>
  );
}

/**
 * Le match à la une : la grande image à gauche, les équipes et le bouton Regarder à droite,
 * avec les autres matchs en cours juste en dessous.
 */
function SportsStage({ match, also, onWatch }) {
  const flux = fluxLabel(match);
  return (
    <section className="sstage" aria-label="À la une">
      <Go className="sstage-art" href={sportPlayerPath(match.id)} run={() => onWatch(match)} aria-label={`Regarder ${match.title}`}>
        <span className="sstage-media" style={{ background: match.bg }}>
          <MatchArt match={match} />
        </span>
        <span className="sstage-play" aria-hidden="true">
          <PlayIcon size={26} />
        </span>
      </Go>

      <div className="sstage-info glass-panel">
        <div className="sstage-top">
          <StatusChip match={match} />
          <span className="sstage-kicker">À la une</span>
          <span className="sstage-league">
            {match.leagueIcon && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={match.leagueIcon} alt="" />
            )}
            {match.leagueName}
          </span>
        </div>

        <Teams match={match} size="lg" />

        <p className="sstage-meta" suppressHydrationWarning>
          {match.isLive && match.date ? `Coup d'envoi à ${formatClock(match.date)}` : formatKickoff(match.date)}
          {flux ? ` · ${flux}` : ""}
        </p>

        <Go className="btn btn-light sstage-cta" href={sportPlayerPath(match.id)} run={() => onWatch(match)}>
          <PlayIcon size={17} />
          Regarder
        </Go>

        {also.length > 0 && (
          <div className="sstage-also">
            <p className="sstage-also-title">{also.some((m) => m.isLive) ? "Aussi en direct" : "Ensuite"}</p>
            <ul>
              {also.map((m) => (
                <li key={m.id}>
                  <Go className="sstage-also-row" href={sportPlayerPath(m.id)} run={() => onWatch(m)}>
                    <span className="sstage-also-badges" aria-hidden="true">
                      {[m.teams?.home?.badge, m.teams?.away?.badge].filter(Boolean).map((b) => (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img key={b} src={b} alt="" loading="lazy" />
                      ))}
                    </span>
                    <span className="sstage-also-name">{m.title}</span>
                    <span className="sstage-also-side" suppressHydrationWarning>
                      {m.isLive ? <span className="live-dot" aria-hidden="true" /> : formatClock(m.date)}
                      <span>{m.leagueName}</span>
                    </span>
                  </Go>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}

// Rangées de la page : les matchs en cours, puis une rangée par compétition (les petites
// compétitions sont réunies dans « Autres compétitions »).
function buildShelves(matches, categories) {
  const shelves = [];
  const live = matches.filter((m) => m.isLive);
  if (live.length) shelves.push({ id: "live", title: "En direct maintenant", league: "live", matches: live, live: true });
  const others = [];
  for (const cat of categories) {
    const list = matches.filter((m) => m.category === cat.id);
    if (list.length >= 3) shelves.push({ id: cat.id, title: cat.label, icon: cat.icon, league: cat.id, matches: list });
    else others.push(...list);
  }
  if (others.length) shelves.push({ id: "others", title: "Autres compétitions", matches: others });
  return shelves;
}

function ShelfTitle({ shelf }) {
  return (
    <span className="sshelf-title">
      {shelf.live && <span className="live-dot" aria-hidden="true" />}
      {shelf.icon && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={shelf.icon} alt="" />
      )}
      {shelf.title}
      <span className="sshelf-count">{shelf.matches.length}</span>
    </span>
  );
}

export default function SportsView({
  matches = [],
  categories = [],
  liveCount = 0,
  fetchedAt = null,
  ok = true,
  loading = false,
  league = "all",
  onLeagueChange,
  query = "",
  onQueryChange,
  onWatch,
  onRefresh,
  guide = null,
  guideLoading = false,
  guideDate,
  guideCountry,
  onGuideDateChange,
  onGuideCountryChange,
  onGuideRefresh,
  onOpenGuideTab,
}) {
  const [activeTab, setActiveTab] = useState("live");
  const playableIds = useMemo(() => new Set(matches.map((m) => m.id)), [matches]);

  const handleTab = (tab) => {
    setActiveTab(tab);
    if (tab === "guide" && onOpenGuideTab) onOpenGuideTab();
  };

  const browsing = league === "all" && !query.trim();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return matches.filter((m) => {
      if (league === "live" && !m.isLive) return false;
      if (league !== "all" && league !== "live" && m.category !== league) return false;
      if (!q) return true;
      const haystack = [m.title, m.leagueName, m.category, m.teams?.home?.name, m.teams?.away?.name]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [matches, league, query]);

  // Match à la une : un match en cours (le plus suivi d'abord), sinon le prochain.
  const featured = useMemo(() => {
    const live = matches.filter((m) => m.isLive);
    const pool = live.length ? live : matches;
    return [...pool].sort((a, b) => Number(b.popular) - Number(a.popular) || (b.sources?.length || 0) - (a.sources?.length || 0))[0] || null;
  }, [matches]);

  const also = useMemo(() => {
    if (!featured) return [];
    const rest = matches.filter((m) => m.id !== featured.id);
    const live = rest.filter((m) => m.isLive);
    return (live.length ? live : rest).slice(0, 3);
  }, [matches, featured]);

  const shelves = useMemo(() => buildShelves(matches, categories), [matches, categories]);

  const countLabel = useMemo(() => {
    const total = filtered.length;
    const liveInView = filtered.filter((m) => m.isLive).length;
    const base = `${total} match${total > 1 ? "s" : ""}`;
    if (liveInView > 0 && league !== "live") return `${base} · ${liveInView} en direct`;
    return base;
  }, [filtered, league]);

  const filterTitle =
    league === "live" ? "En direct" : league !== "all" ? categories.find((c) => c.id === league)?.label || "Compétition" : "Résultats";

  return (
    <main className="page sports-page">
      {activeTab === "live" && featured?.thumbnail && (
        <div className="sports-ambient" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img key={featured.thumbnail} src={featured.thumbnail} alt="" />
        </div>
      )}

      <div className="container">
        <header className="page-head sports-head">
          <div className="sports-head-main">
            <p className="kicker sports-kicker">
              <LiveIcon size={16} />
              Direct
              {liveCount > 0 && (
                <span className="sports-live-count">
                  <span className="live-dot" aria-hidden="true" />
                  {liveCount} en direct
                </span>
              )}
            </p>
            <h1 className="page-title">Le direct</h1>
            <p className="page-sub">Les matchs en cours et à venir, les scores et les chaînes qui les diffusent.</p>
          </div>

          <div className="sports-head-side">
            <div className="segmented" role="tablist" aria-label="Section Direct">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "live"}
                className={activeTab === "live" ? "active" : ""}
                onClick={() => handleTab("live")}
              >
                Matchs <span className="tab-count">{matches.length}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "guide"}
                className={activeTab === "guide" ? "active" : ""}
                onClick={() => handleTab("guide")}
              >
                Guide TV &amp; scores
                {guide?.events?.length ? <span className="tab-count">{guide.events.length}</span> : null}
              </button>
            </div>
            {activeTab === "live" && (
              <div className="sports-refresh-row">
                {fetchedAt && (
                  <span className="sports-updated" suppressHydrationWarning>
                    Actualisé à {formatUpdatedAt(fetchedAt)}
                  </span>
                )}
                <button
                  type="button"
                  className={`round-btn outline sports-refresh${loading ? " is-loading" : ""}`}
                  onClick={onRefresh}
                  disabled={loading}
                  aria-label="Actualiser le programme"
                  title="Actualiser"
                >
                  <RefreshIcon size={16} />
                </button>
              </div>
            )}
          </div>
        </header>
      </div>

      {activeTab === "guide" ? (
        <div className="container">
          <SportsGuideSection
            guide={guide}
            loading={guideLoading}
            date={guideDate}
            country={guideCountry}
            playableIds={playableIds}
            onDateChange={onGuideDateChange}
            onCountryChange={onGuideCountryChange}
            onRefresh={onGuideRefresh}
            onWatchStream={(streamId) => onWatch({ id: streamId })}
          />
        </div>
      ) : (
        <>
          {browsing && featured && (
            <div className="container">
              <SportsStage match={featured} also={also} onWatch={onWatch} />
            </div>
          )}

          <div className="container sports-controls">
            <label className="search-field">
              <SearchIcon size={18} />
              <input value={query} onChange={(e) => onQueryChange(e.target.value)} placeholder="Rechercher une équipe, une ligue ou un match…" />
              {loading && <small>Mise à jour…</small>}
            </label>

            <div className="chip-row browse-genres sports-leagues" role="group" aria-label="Compétitions">
              <button type="button" className={`chip-btn${league === "all" ? " active" : ""}`} onClick={() => onLeagueChange("all")}>
                Tout <span className="chip-count">{matches.length}</span>
              </button>
              <button
                type="button"
                className={`chip-btn sports-chip-live${league === "live" ? " active" : ""}`}
                onClick={() => onLeagueChange("live")}
              >
                <span className="live-dot" aria-hidden="true" />
                En direct <span className="chip-count">{liveCount}</span>
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  className={`chip-btn sports-chip-league${league === cat.id ? " active" : ""}`}
                  onClick={() => onLeagueChange(cat.id)}
                >
                  {cat.icon && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={cat.icon} alt="" loading="lazy" />
                  )}
                  <span>{cat.label}</span>
                  <span className="chip-count">{cat.count}</span>
                </button>
              ))}
            </div>
          </div>

          {loading && matches.length === 0 ? (
            <div className="container">
              <div className="sports-grid" aria-busy="true">
                {Array.from({ length: 8 }, (_, i) => (
                  <MatchSkeleton key={i} />
                ))}
              </div>
            </div>
          ) : browsing && shelves.length > 0 ? (
            <div className="home-sections tone-dark sports-shelves">
              {shelves.map((shelf) => (
                <Section key={shelf.id} className="hs-row">
                  <RowHead
                    title={<ShelfTitle shelf={shelf} />}
                    link={shelf.league ? { href: sportPath(shelf.league), run: () => onLeagueChange(shelf.league) } : null}
                  />
                  <Rail label={shelf.title}>
                    {shelf.matches.map((m, i) => (
                      <MatchCard key={m.id} match={m} i={i} onWatch={onWatch} />
                    ))}
                  </Rail>
                </Section>
              ))}
            </div>
          ) : (
            <div className="container">
              {filtered.length > 0 && (
                <>
                  <div className="toolbar sports-toolbar">
                    <h2 className="browse-all-title">
                      {filterTitle} <span>{countLabel}</span>
                    </h2>
                  </div>
                  <div className="sports-grid" key={`${league}-${query}`}>
                    {filtered.map((m, i) => (
                      <MatchCard key={m.id} match={m} i={i} onWatch={onWatch} />
                    ))}
                  </div>
                </>
              )}

              {!loading && filtered.length === 0 && (
                <div className="empty">
                  <h2>{!ok ? "Programme indisponible" : "Aucun match trouvé"}</h2>
                  <p>
                    {!ok
                      ? "Le programme ne répond pas pour le moment. Réessayez dans quelques instants."
                      : league === "live"
                        ? "Aucun match n'est en direct pour l'instant. Regardez tout le programme du jour."
                        : "Essayez une autre compétition ou modifiez votre recherche."}
                  </p>
                  <div className="empty-actions">
                    {!ok && (
                      <button type="button" className="btn btn-primary btn-sm" onClick={onRefresh}>
                        Réessayer
                      </button>
                    )}
                    {(league !== "all" || query.trim()) && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          onLeagueChange("all");
                          onQueryChange("");
                        }}
                      >
                        Voir tout le programme
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </main>
  );
}
