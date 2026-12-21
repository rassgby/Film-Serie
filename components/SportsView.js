"use client";
import { useMemo, useState } from "react";
import { LiveIcon, PlayIcon, RefreshIcon, SearchIcon } from "./Icons";
import { isPlainClick, sportPlayerPath } from "../lib/routes";
import SportsGuideSection from "./SportsGuideSection";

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

function SportCard({ match, onWatch }) {
  const [thumbFailed, setThumbFailed] = useState(false);
  const showThumb = Boolean(match.thumbnail) && !thumbFailed;
  const home = match.teams?.home;
  const away = match.teams?.away;
  const sourceCount = match.sources?.length || 0;

  return (
    <a
      href={sportPlayerPath(match.id)}
      className="sport-card"
      onClick={(e) => {
        if (!isPlainClick(e)) return;
        e.preventDefault();
        onWatch(match);
      }}
    >
      <div className="sport-thumb" style={{ background: match.bg }}>
        {showThumb ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            className="sport-thumb-img"
            src={match.thumbnail}
            alt=""
            loading="lazy"
            decoding="async"
            onError={() => setThumbFailed(true)}
          />
        ) : (
          <div className="sport-fallback">
            {away?.badge && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={away.badge} alt="" loading="lazy" />
            )}
            <span className="sport-vs">VS</span>
            {home?.badge && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={home.badge} alt="" loading="lazy" />
            )}
          </div>
        )}

        <div className="sport-shade" />

        {match.isLive ? (
          <span className="sport-status live">
            <span className="live-dot" aria-hidden="true" />
            En direct
          </span>
        ) : (
          <span className="sport-status" suppressHydrationWarning>
            {formatKickoff(match.date)}
          </span>
        )}

        <span className="sport-league-pill">
          {match.leagueIcon && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={match.leagueIcon} alt="" loading="lazy" />
          )}
          <span>{match.leagueName}</span>
        </span>

        <div className="history-play">
          <span>
            <PlayIcon size={18} />
          </span>
        </div>
      </div>

      <div className="sport-info">
        <div className="sport-title">{match.title}</div>
        <div className="sport-meta-row">
          {(home || away) ? (
            <span className="sport-teams">
              {away?.badge && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={away.badge} alt="" loading="lazy" />
              )}
              {home?.badge && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={home.badge} alt="" loading="lazy" />
              )}
              <span className="sport-meta-text">
                {match.leagueName}
                {sourceCount > 1 ? ` · ${sourceCount} flux` : ""}
              </span>
            </span>
          ) : (
            <span className="sport-meta-text">
              {match.leagueName}
              {sourceCount > 1 ? ` · ${sourceCount} flux` : ""}
            </span>
          )}
        </div>
      </div>
    </a>
  );
}

function SportSkeleton() {
  return (
    <div className="sport-card skeleton" aria-hidden="true">
      <div className="sport-thumb loading" />
      <span className="skeleton-line" style={{ width: "80%" }} />
      <span className="skeleton-line short" />
    </div>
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

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return matches.filter((m) => {
      if (league === "live" && !m.isLive) return false;
      if (league !== "all" && league !== "live" && m.category !== league) return false;
      if (!q) return true;
      const haystack = [
        m.title,
        m.leagueName,
        m.category,
        m.teams?.home?.name,
        m.teams?.away?.name,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [matches, league, query]);

  const countLabel = useMemo(() => {
    const total = filtered.length;
    const liveInView = filtered.filter((m) => m.isLive).length;
    const base = `${total} match${total > 1 ? "s" : ""}`;
    if (liveInView > 0 && league !== "live") return `${base} · ${liveInView} en direct`;
    return base;
  }, [filtered, league]);

  return (
    <main className="page">
      <div className="container">
        <div className="page-head sports-head">
          <div className="kicker sports-kicker">
            <LiveIcon size={16} />
            Live Sport
            {liveCount > 0 && (
              <span className="sports-live-count">
                <span className="live-dot" aria-hidden="true" />
                {liveCount} en direct
              </span>
            )}
          </div>
          <h1 className="page-title">Sports en direct</h1>
          <p className="page-sub">
            Suivez les rencontres en cours, les scores en direct et les diffuseurs TV officiels (beIN Sports, Canal+, etc.).
          </p>
        </div>

        <div className="sports-tabs-wrap">
          <div className="segmented" role="tablist" aria-label="Section Live Sport">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "live"}
              className={activeTab === "live" ? "active" : ""}
              onClick={() => handleTab("live")}
            >
              En direct &amp; Flux ({matches.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "guide"}
              className={activeTab === "guide" ? "active" : ""}
              onClick={() => handleTab("guide")}
            >
              Guide TV &amp; Scores{guide?.events?.length ? ` (${guide.events.length})` : ""}
            </button>
          </div>
        </div>

        {activeTab === "guide" ? (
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
        ) : (
        <>

        <label className="search-field">
          <SearchIcon size={18} />
          <input
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Rechercher une équipe, une ligue ou un match…"
          />
          {loading && <small>Mise à jour…</small>}
        </label>

        <div className="chip-row noscroll sports-chips">
          <button
            type="button"
            className={`chip-btn${league === "all" ? " active" : ""}`}
            onClick={() => onLeagueChange("all")}
          >
            Tout ({matches.length})
          </button>
          <button
            type="button"
            className={`chip-btn sports-chip-live${league === "live" ? " active" : ""}`}
            onClick={() => onLeagueChange("live")}
          >
            <span className="live-dot" aria-hidden="true" />
            En direct ({liveCount})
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

        <div className="toolbar">
          <div className="count">{loading && matches.length === 0 ? "Chargement du programme…" : countLabel}</div>
          <div className="sports-toolbar-right">
            {fetchedAt && (
              <span className="sports-updated" suppressHydrationWarning>
                Actualisé à {formatUpdatedAt(fetchedAt)}
              </span>
            )}
            <button
              type="button"
              className={`btn btn-secondary btn-sm sports-refresh${loading ? " is-loading" : ""}`}
              onClick={onRefresh}
              disabled={loading}
              aria-label="Actualiser le programme sportif"
            >
              <RefreshIcon size={14} />
              Actualiser
            </button>
          </div>
        </div>

        {loading && matches.length === 0 && (
          <div className="sports-grid" aria-busy="true">
            {Array.from({ length: 6 }, (_, i) => (
              <SportSkeleton key={i} />
            ))}
          </div>
        )}

        {filtered.length > 0 && (
          <div className="sports-grid">
            {filtered.map((match) => (
              <SportCard key={match.id} match={match} onWatch={onWatch} />
            ))}
          </div>
        )}

        {!loading && filtered.length === 0 && (
          <div className="empty">
            <h2>{!ok ? "Programme indisponible" : "Aucun match trouvé"}</h2>
            <p>
              {!ok
                ? "Le flux sportif ne répond pas pour le moment. Réessayez dans quelques instants."
                : league === "live"
                ? "Aucun événement n'est en direct actuellement. Consultez tout le programme du jour."
                : "Essayez une autre ligue ou modifiez votre recherche."}
            </p>
            <div style={{ marginTop: 22, display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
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
        </>
        )}
      </div>
    </main>
  );
}
