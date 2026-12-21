"use client";
import { useMemo, useState } from "react";
import { PlayIcon, RefreshIcon, SearchIcon } from "./Icons";
import { isPlainClick, sportPlayerPath } from "../lib/routes";

const COUNTRIES = [
  { value: "France", label: "France" },
  { value: "all", label: "Tous les pays" },
  { value: "United Kingdom", label: "Royaume-Uni" },
  { value: "Spain", label: "Espagne" },
  { value: "United States", label: "États-Unis" },
  { value: "Morocco", label: "Maroc" },
];

function formatKickoff(timestamp) {
  if (!timestamp) return "Horaire TBD";
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "Horaire TBD";

  const now = new Date();
  const time = date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  const sameDay = (a, b) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();

  if (sameDay(date, now)) return time;

  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  if (sameDay(date, tomorrow)) return `Dem. ${time}`;

  const day = date.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
  return `${day} · ${time}`;
}

function formatUpdatedAt(timestamp) {
  if (!timestamp) return "";
  return new Date(timestamp).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}

function GuideEventCard({ event, hasStream, onWatch }) {
  const hasScore = event.home?.score != null || event.away?.score != null;

  return (
    <article className="guide-card" style={{ background: event.bg }}>
      <div className="guide-card-head">
        <span className="guide-league">
          {event.leagueIcon && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={event.leagueIcon} alt="" loading="lazy" />
          )}
          <span>{event.leagueName}</span>
        </span>
        <span className={`guide-status ${event.status}`} suppressHydrationWarning>
          {event.isLive && <span className="live-dot" aria-hidden="true" />}
          {event.isLive
            ? event.clock || event.statusLabel
            : event.status === "finished"
            ? event.clock || "Terminé"
            : formatKickoff(event.date)}
        </span>
      </div>

      {event.home && event.away ? (
        <div className="guide-matchup">
          <div className="guide-team-row">
            <span className="guide-team">
              {event.home.badge && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={event.home.badge} alt="" loading="lazy" />
              )}
              <span>{event.home.name}</span>
            </span>
            <span className="guide-score">{hasScore ? (event.home.score ?? "-") : ""}</span>
          </div>
          <div className="guide-team-row">
            <span className="guide-team">
              {event.away.badge && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={event.away.badge} alt="" loading="lazy" />
              )}
              <span>{event.away.name}</span>
            </span>
            <span className="guide-score">{hasScore ? (event.away.score ?? "-") : ""}</span>
          </div>
        </div>
      ) : (
        <div className="guide-title-only">{event.title}</div>
      )}

      <div className="guide-card-foot">
        <div className="guide-channels">
          {event.channels?.length > 0 ? (
            event.channels.slice(0, 4).map((ch) => (
              <span key={`${ch.id}-${ch.country || ""}`} className={`guide-channel${ch.isBein ? " is-bein" : ""}`}>
                {ch.logo && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={ch.logo} alt="" loading="lazy" />
                )}
                <span>{ch.name}</span>
              </span>
            ))
          ) : (
            <span className="guide-channel muted">Diffuseur non renseigné</span>
          )}
          {event.channels?.length > 4 && (
            <span className="guide-channel muted">+{event.channels.length - 4}</span>
          )}
        </div>

        <div className="guide-foot-right">
          {hasStream && event.streamId ? (
            <a
              href={sportPlayerPath(event.streamId)}
              className="guide-watch-btn"
              onClick={(e) => {
                if (!isPlainClick(e)) return;
                e.preventDefault();
                onWatch?.(event.streamId);
              }}
            >
              <PlayIcon size={11} />
              Regarder
            </a>
          ) : (
            <span className="guide-provider">{event.providerLabel}</span>
          )}
        </div>
      </div>
    </article>
  );
}

function ProviderPill({ label, state }) {
  const cls = !state?.configured ? "off" : state.ok ? "on" : "err";
  const text = !state?.configured
    ? "Optionnel"
    : state.ok
    ? `${state.count} match${state.count > 1 ? "s" : ""}`
    : state.error || "Erreur";
  return (
    <span className={`provider-pill ${cls}`}>
      <span className="provider-dot" aria-hidden="true" />
      <strong>{label}</strong>
      <span>· {text}</span>
    </span>
  );
}

export default function SportsGuideSection({
  guide,
  loading = false,
  date,
  country,
  playableIds,
  onDateChange,
  onCountryChange,
  onRefresh,
  onWatchStream,
}) {
  const [query, setQuery] = useState("");
  const [channelFilter, setChannelFilter] = useState("all");
  const [leagueFilter, setLeagueFilter] = useState("all");

  const events = guide?.events || [];
  const channels = guide?.channels || [];
  const leagues = guide?.leagues || [];
  const hasOptionalKeys = Boolean(guide?.hasOptionalKeys);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return events.filter((ev) => {
      if (leagueFilter !== "all" && ev.leagueName !== leagueFilter) return false;
      if (channelFilter === "bein" && !ev.hasBein) return false;
      if (channelFilter === "live" && !ev.isLive) return false;
      if (
        channelFilter !== "all" &&
        channelFilter !== "bein" &&
        channelFilter !== "live" &&
        !(ev.channels || []).some((c) => c.name.toLowerCase() === channelFilter.toLowerCase())
      ) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        ev.title,
        ev.leagueName,
        ev.sport,
        ev.home?.name,
        ev.away?.name,
        ...(ev.channels || []).map((c) => c.name),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [events, query, channelFilter, leagueFilter]);

  const topChannels = useMemo(
    () => channels.filter((c) => !c.isBein).slice(0, 6),
    [channels]
  );

  return (
    <div className="guide-section">
      <div className="guide-providers-bar">
        <ProviderPill label="ESPN (sans clé)" state={guide?.providers?.espn || { configured: true, ok: true, count: 0 }} />
        {guide?.providers?.sportmonks?.configured && (
          <ProviderPill label="Sportmonks v3" state={guide.providers.sportmonks} />
        )}
        {guide?.providers?.thesportsdb?.configured && (
          <ProviderPill label="TheSportsDB" state={guide.providers.thesportsdb} />
        )}
      </div>

      <div className="guide-controls">
        <label className="search-field guide-search">
          <SearchIcon size={18} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher une équipe, une ligue ou une chaîne (ex. beIN)…"
          />
          {loading && <small>Chargement…</small>}
        </label>

        <div className="guide-selects">
          <select
            className="guide-input"
            value={leagueFilter}
            onChange={(e) => setLeagueFilter(e.target.value)}
            aria-label="Filtrer par ligue"
          >
            <option value="all">Toutes les ligues</option>
            {leagues.map((l) => (
              <option key={l.name} value={l.name}>
                {l.name} ({l.count})
              </option>
            ))}
          </select>
          <input
            type="date"
            className="guide-input"
            value={date}
            onChange={(e) => onDateChange(e.target.value)}
            aria-label="Date du programme"
          />
          {date && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => onDateChange("")}>
              En cours
            </button>
          )}
          {hasOptionalKeys && (
            <select
              className="guide-input"
              value={country || "all"}
              onChange={(e) => onCountryChange(e.target.value)}
              aria-label="Pays des diffuseurs TV"
            >
              {COUNTRIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      <div className="chip-row noscroll sports-chips">
        <button
          type="button"
          className={`chip-btn${channelFilter === "all" ? " active" : ""}`}
          onClick={() => setChannelFilter("all")}
        >
          Tout ({events.length})
        </button>
        <button
          type="button"
          className={`chip-btn sports-chip-live${channelFilter === "live" ? " active" : ""}`}
          onClick={() => setChannelFilter("live")}
        >
          <span className="live-dot" aria-hidden="true" />
          En direct ({guide?.liveCount || 0})
        </button>
        <button
          type="button"
          className={`chip-btn sports-chip-bein${channelFilter === "bein" ? " active" : ""}`}
          onClick={() => setChannelFilter("bein")}
        >
          beIN Sports ({guide?.beinCount || 0})
        </button>
        {topChannels.map((ch) => (
          <button
            key={ch.name}
            type="button"
            className={`chip-btn${channelFilter === ch.name ? " active" : ""}`}
            onClick={() => setChannelFilter(ch.name)}
          >
            {ch.name} ({ch.count})
          </button>
        ))}
      </div>

      <div className="toolbar">
        <div className="count">
          {loading && events.length === 0
            ? "Chargement des scores et diffuseurs…"
            : `${filtered.length} match${filtered.length > 1 ? "s" : ""}${date ? "" : " · journée en cours"}`}
        </div>
        <div className="sports-toolbar-right">
          {guide?.fetchedAt && (
            <span className="sports-updated" suppressHydrationWarning>
              Actualisé à {formatUpdatedAt(guide.fetchedAt)}
            </span>
          )}
          <button
            type="button"
            className={`btn btn-secondary btn-sm sports-refresh${loading ? " is-loading" : ""}`}
            onClick={onRefresh}
            disabled={loading}
          >
            <RefreshIcon size={14} />
            Actualiser
          </button>
        </div>
      </div>

      {loading && events.length === 0 && (
        <div className="guide-grid" aria-busy="true">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="guide-card skeleton" style={{ minHeight: 170 }}>
              <span className="skeleton-line short" />
              <span className="skeleton-line" />
              <span className="skeleton-line" style={{ width: "65%" }} />
            </div>
          ))}
        </div>
      )}

      {filtered.length > 0 && (
        <div className="guide-grid">
          {filtered.map((ev) => (
            <GuideEventCard
              key={ev.id}
              event={ev}
              hasStream={Boolean(ev.streamId && playableIds?.has(ev.streamId))}
              onWatch={onWatchStream}
            />
          ))}
        </div>
      )}

      {!loading && filtered.length === 0 && (
        <div className="empty">
          <h2>Aucun match affiché</h2>
          <p>
            {channelFilter === "bein"
              ? "Aucune diffusion beIN Sports trouvée avec les filtres actuels."
              : "Essayez une autre date, une autre ligue ou réinitialisez les filtres."}
          </p>
          {(leagueFilter !== "all" || channelFilter !== "all" || query.trim() || date) && (
            <div style={{ marginTop: 20 }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setLeagueFilter("all");
                  setChannelFilter("all");
                  setQuery("");
                  if (date) onDateChange("");
                }}
              >
                Réinitialiser les filtres
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
