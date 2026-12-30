// Clients serveur pour les scores en direct & guides TV officiels :
//   1. ESPN Public Scoreboard API (aucune clé requise, toujours actif)
//      https://site.api.espn.com/apis/site/v2/sports/{sport}/{league}/scoreboard[?dates=YYYYMMDD]
//      Fournit : scores en direct, minute/horloge, logos, stades et diffuseurs TV (ex. beIN Sports).
//   2. Sportmonks Football API v3 (optionnel — SPORTMONKS_API_TOKEN)
//   3. TheSportsDB v1 (optionnel — THESPORTSDB_API_KEY)
//
// Aucun flux vidéo pirate : ces API retournent uniquement les horaires, scores en direct
// et chaînes de diffusion officielles.

const ESPN_HOST = "https://site.api.espn.com/apis/site/v2/sports";
const SPORTMONKS_HOST = "https://api.sportmonks.com/v3/football";
const THESPORTSDB_HOST = "https://www.thesportsdb.com/api/v1/json";

export const ESPN_LEAGUES = [
  { key: "fra.1", path: "soccer/fra.1", label: "Ligue 1", sport: "Football" },
  { key: "eng.1", path: "soccer/eng.1", label: "Premier League", sport: "Football" },
  { key: "esp.1", path: "soccer/esp.1", label: "LALIGA", sport: "Football" },
  { key: "uefa.champions", path: "soccer/uefa.champions", label: "Champions League", sport: "Football" },
  { key: "uefa.europa", path: "soccer/uefa.europa", label: "Europa League", sport: "Football" },
  { key: "ita.1", path: "soccer/ita.1", label: "Serie A", sport: "Football" },
  { key: "ger.1", path: "soccer/ger.1", label: "Bundesliga", sport: "Football" },
  { key: "nba", path: "basketball/nba", label: "NBA", sport: "Basketball" },
  { key: "nhl", path: "hockey/nhl", label: "NHL", sport: "Hockey" },
  { key: "nfl", path: "football/nfl", label: "NFL", sport: "Foot US" },
];

const LIVE_SPORTMONKS_STATES = new Set([
  "INPLAY_1ST_HALF",
  "INPLAY_2ND_HALF",
  "INPLAY_ET",
  "INPLAY_ET_SECOND_HALF",
  "INPLAY_PENALTIES",
  "HT",
  "BREAK",
  "EXTRA_TIME_BREAK",
  "PEN_BREAK",
  "LIVE",
]);

const FINISHED_SPORTMONKS_STATES = new Set([
  "FT",
  "AET",
  "FT_PEN",
  "AWARDED",
  "WO",
  "FINISHED",
]);

const POSTPONED_SPORTMONKS_STATES = new Set([
  "POSTPONED",
  "CANCELLED",
  "ABANDONED",
  "SUSPENDED",
  "DELETED",
]);

const STATUS_RANK = {
  live: 0,
  scheduled: 1,
  finished: 2,
  postponed: 3,
};

function safeUrl(value) {
  if (typeof value !== "string" || !value.trim()) return null;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function todayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

function hashHue(str = "") {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return hash % 360;
}

function gradient(h1, h2) {
  return `radial-gradient(120% 90% at 28% 18%, hsla(${h1},56%,46%,.45), transparent 58%), linear-gradient(158deg, hsl(${h1} 40% 16%), hsl(${h2} 46% 8%))`;
}

function parseScore(value) {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function parseUtcTimestamp(dateStr) {
  if (!dateStr || typeof dateStr !== "string") return null;
  const normalized = dateStr.includes("T") ? dateStr : `${dateStr.replace(" ", "T")}Z`;
  const ms = Date.parse(normalized);
  return Number.isFinite(ms) ? ms : null;
}

/* --------------------------------------------------------------------------
   ESPN Public Scoreboard API (sans clé)
   -------------------------------------------------------------------------- */

function extractEspnChannels(competition) {
  const seen = new Set();
  const out = [];

  const push = (name, market = null) => {
    const clean = typeof name === "string" ? name.trim() : "";
    if (!clean) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push({
      id: key,
      name: clean,
      country: market || null,
      logo: null,
      url: null,
      isBein: /bein/i.test(clean),
    });
  };

  for (const b of competition?.broadcasts || []) {
    for (const n of b?.names || []) push(n, b?.market);
  }
  for (const g of competition?.geoBroadcasts || []) {
    if (g?.media?.shortName) push(g.media.shortName, g?.market?.type);
  }

  return out.sort((a, b) => Number(b.isBein) - Number(a.isBein) || a.name.localeCompare(b.name, "fr"));
}

function normalizeEspnStatus(statusObj) {
  const state = String(statusObj?.type?.state || "").toLowerCase();
  const shortDetail = statusObj?.type?.shortDetail ? String(statusObj.type.shortDetail).trim() : "";
  const clock = statusObj?.displayClock ? String(statusObj.displayClock).trim() : "";

  if (state === "in") {
    return { status: "live", statusLabel: shortDetail || clock || "En cours", clock: shortDetail || clock || null };
  }
  if (state === "post") {
    const completed = statusObj?.type?.completed !== false;
    return completed
      ? { status: "finished", statusLabel: "Terminé", clock: shortDetail || "FT" }
      : { status: "postponed", statusLabel: shortDetail || "Reporté", clock: null };
  }
  return { status: "scheduled", statusLabel: "À venir", clock: null };
}

export function normalizeEspnEvent(rawEvent, leagueMeta, leagueLogo = null) {
  const rawId = rawEvent?.id != null ? String(rawEvent.id).trim() : "";
  if (!rawId) return null;

  const competition = rawEvent?.competitions?.[0] || null;
  const competitors = Array.isArray(competition?.competitors) ? competition.competitors : [];
  const homeC = competitors.find((c) => c?.homeAway === "home") || competitors[0];
  const awayC = competitors.find((c) => c?.homeAway === "away") || competitors[1];

  const { status, statusLabel, clock } = normalizeEspnStatus(competition?.status || rawEvent?.status);
  const channels = extractEspnChannels(competition);
  const date = parseUtcTimestamp(rawEvent?.date || competition?.date);
  const id = `espn-g-${rawId}`;
  const hue = hashHue(id);

  const mapTeam = (c) => {
    const name = c?.team?.shortDisplayName || c?.team?.displayName || c?.team?.name;
    if (!name) return null;
    return {
      name: String(name).trim(),
      badge: safeUrl(c?.team?.logo),
      score: status === "scheduled" ? null : parseScore(c?.score),
    };
  };

  const home = mapTeam(homeC);
  const away = mapTeam(awayC);
  const title = rawEvent?.name
    ? String(rawEvent.name).trim()
    : home && away
    ? `${home.name} vs ${away.name}`
    : "Match";

  return {
    id,
    streamId: `espn-${rawId}`,
    provider: "espn",
    providerLabel: "ESPN",
    sport: leagueMeta.sport,
    leagueKey: leagueMeta.key,
    leagueName: leagueMeta.label,
    leagueIcon: safeUrl(leagueLogo),
    title,
    date,
    dateIso: date ? new Date(date).toISOString() : null,
    status,
    statusLabel,
    clock,
    isLive: status === "live",
    thumbnail: null,
    venue: competition?.venue?.fullName ? String(competition.venue.fullName).trim() : null,
    home,
    away,
    channels,
    hasBein: channels.some((c) => c.isBein),
    bg: gradient(hue, (hue + 40) % 360),
  };
}

async function fetchEspnLeague(leagueMeta, dateCompact) {
  const qs = dateCompact ? `?dates=${encodeURIComponent(dateCompact)}` : "";
  const url = `${ESPN_HOST}/${leagueMeta.path}/scoreboard${qs}`;
  try {
    const res = await fetch(url, { next: { revalidate: 60 }, signal: AbortSignal.timeout(6000) });
    if (!res.ok) return { ok: false, events: [] };
    const payload = await res.json();
    const logo = payload?.leagues?.[0]?.logos?.[0]?.href || null;
    const rows = Array.isArray(payload?.events) ? payload.events : [];
    const events = rows.map((ev) => normalizeEspnEvent(ev, leagueMeta, logo)).filter(Boolean);
    return { ok: true, events };
  } catch {
    return { ok: false, events: [] };
  }
}

async function fetchEspnGuide(explicitDate) {
  const dateCompact = explicitDate ? explicitDate.replaceAll("-", "") : "";
  const results = await Promise.all(ESPN_LEAGUES.map((l) => fetchEspnLeague(l, dateCompact)));
  const okCount = results.filter((r) => r.ok).length;
  const events = results.flatMap((r) => r.events);

  return {
    configured: true,
    ok: okCount > 0,
    events,
    error: okCount === 0 ? "ESPN indisponible" : null,
  };
}

/* --------------------------------------------------------------------------
   Sportmonks Football API v3 (optionnel — SPORTMONKS_API_TOKEN)
   -------------------------------------------------------------------------- */

function normalizeSportmonksStatus(stateObj) {
  const code = String(stateObj?.developer_name || stateObj?.state || stateObj?.short_name || "")
    .toUpperCase()
    .trim();
  const label = stateObj?.name ? String(stateObj.name).trim() : null;

  if (LIVE_SPORTMONKS_STATES.has(code)) {
    return { status: "live", statusLabel: code === "HT" ? "Mi-temps" : label || "En cours" };
  }
  if (FINISHED_SPORTMONKS_STATES.has(code)) {
    return { status: "finished", statusLabel: "Terminé" };
  }
  if (POSTPONED_SPORTMONKS_STATES.has(code)) {
    return { status: "postponed", statusLabel: label || "Reporté" };
  }
  return { status: "scheduled", statusLabel: "À venir" };
}

function extractSportmonksScores(scores = []) {
  if (!Array.isArray(scores) || scores.length === 0) return { home: null, away: null };
  const current = scores.filter((s) => String(s?.description || "").toUpperCase() === "CURRENT");
  const pool = current.length ? current : scores;
  let home = null;
  let away = null;
  for (const entry of pool) {
    const side = String(entry?.score?.participant || "").toLowerCase();
    const goals = entry?.score?.goals;
    if (typeof goals !== "number") continue;
    if (side === "home") home = goals;
    if (side === "away") away = goals;
  }
  return { home, away };
}

function extractSportmonksChannels(rawList = [], countryFilter = "") {
  if (!Array.isArray(rawList)) return [];
  const filterLower = countryFilter.trim().toLowerCase();
  const seen = new Set();
  const out = [];

  for (const entry of rawList) {
    const station = entry?.tvstation || entry?.tvStation || null;
    const country = entry?.country || null;
    const name = station?.name ? String(station.name).trim() : "";
    if (!name) continue;

    const countryName = country?.name ? String(country.name).trim() : "";
    if (filterLower && filterLower !== "all" && countryName && !countryName.toLowerCase().includes(filterLower)) {
      continue;
    }

    const key = `${name.toLowerCase()}|${countryName.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);

    out.push({
      id: String(station?.id || entry?.tvstation_id || key),
      name,
      country: countryName || null,
      logo: safeUrl(station?.image_path),
      url: safeUrl(station?.url),
      isBein: /bein/i.test(name),
    });
  }

  return out.sort((a, b) => Number(b.isBein) - Number(a.isBein) || a.name.localeCompare(b.name, "fr"));
}

export function normalizeSportmonksFixture(raw, countryFilter = "") {
  const id = raw?.id != null ? `sm-${raw.id}` : null;
  if (!id) return null;

  const participants = Array.isArray(raw?.participants) ? raw.participants : [];
  const homeP = participants.find((p) => String(p?.meta?.location || "").toLowerCase() === "home") || participants[0];
  const awayP = participants.find((p) => String(p?.meta?.location || "").toLowerCase() === "away") || participants[1];

  const scores = extractSportmonksScores(raw?.scores);
  const { status, statusLabel } = normalizeSportmonksStatus(raw?.state);
  const rawTv = raw?.tvstations || raw?.tvStations || [];
  const channels = extractSportmonksChannels(rawTv, countryFilter);

  const date = parseUtcTimestamp(raw?.starting_at);
  const hue = hashHue(id);
  const homeName = homeP?.name ? String(homeP.name).trim() : null;
  const awayName = awayP?.name ? String(awayP.name).trim() : null;
  const title = raw?.name
    ? String(raw.name).trim()
    : homeName && awayName
    ? `${homeName} vs ${awayName}`
    : "Match";

  return {
    id,
    streamId: null,
    provider: "sportmonks",
    providerLabel: "Sportmonks",
    sport: "Football",
    leagueKey: raw?.league?.id ? `sm-${raw.league.id}` : "football",
    leagueName: raw?.league?.name ? String(raw.league.name).trim() : "Football",
    leagueIcon: safeUrl(raw?.league?.image_path),
    title,
    date,
    dateIso: date ? new Date(date).toISOString() : null,
    status,
    statusLabel,
    clock: null,
    isLive: status === "live",
    thumbnail: null,
    venue: null,
    home: homeName ? { name: homeName, badge: safeUrl(homeP?.image_path), score: scores.home } : null,
    away: awayName ? { name: awayName, badge: safeUrl(awayP?.image_path), score: scores.away } : null,
    channels,
    hasBein: channels.some((c) => c.isBein),
    bg: gradient(hue, (hue + 38) % 360),
  };
}

async function fetchSportmonksGuide(date, countryFilter) {
  const token = process.env.SPORTMONKS_API_TOKEN?.trim();
  if (!token) return { configured: false, ok: false, events: [], error: null };

  const include = "participants;scores;state;league;tvStations.tvStation;tvStations.country";
  const url = `${SPORTMONKS_HOST}/fixtures/date/${encodeURIComponent(date)}?api_token=${encodeURIComponent(token)}&include=${encodeURIComponent(include)}`;

  try {
    const res = await fetch(url, { next: { revalidate: 60 }, signal: AbortSignal.timeout(6000) });
    if (!res.ok) {
      return { configured: true, ok: false, events: [], error: `Sportmonks HTTP ${res.status}` };
    }
    const payload = await res.json();
    const rows = Array.isArray(payload?.data) ? payload.data : [];
    const events = rows.map((r) => normalizeSportmonksFixture(r, countryFilter)).filter(Boolean);
    return { configured: true, ok: true, events, error: null };
  } catch {
    return { configured: true, ok: false, events: [], error: "Erreur réseau Sportmonks" };
  }
}

/* --------------------------------------------------------------------------
   TheSportsDB v1 (optionnel — THESPORTSDB_API_KEY)
   -------------------------------------------------------------------------- */

function normalizeSportsDbStatus(rawStatus) {
  const s = String(rawStatus || "").toLowerCase().trim();
  if (!s || s === "not started" || s === "ns" || s === "time to be defined" || s === "tbd") {
    return { status: "scheduled", statusLabel: "À venir" };
  }
  if (s === "match finished" || s === "ft" || s === "aet" || s === "pen" || s === "finished") {
    return { status: "finished", statusLabel: "Terminé" };
  }
  if (s.includes("postponed") || s.includes("cancel") || s.includes("abandon")) {
    return { status: "postponed", statusLabel: "Reporté" };
  }
  return { status: "live", statusLabel: rawStatus || "En cours" };
}

function extractSportsDbChannels(raw) {
  const rawTv = typeof raw?.strTV === "string" ? raw.strTV : "";
  const country = raw?.strCountry ? String(raw.strCountry).trim() : null;
  const parts = rawTv
    .split(/[,;|/]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const seen = new Set();
  const out = [];
  parts.forEach((name, idx) => {
    const key = name.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push({
      id: raw?.idChannel ? `${raw.idChannel}-${idx}` : `${key}-${idx}`,
      name,
      country,
      logo: null,
      url: null,
      isBein: /bein/i.test(name),
    });
  });

  return out.sort((a, b) => Number(b.isBein) - Number(a.isBein) || a.name.localeCompare(b.name, "fr"));
}

export function normalizeSportsDbEvent(raw) {
  const id = raw?.idEvent ? `tsdb-${raw.idEvent}` : null;
  if (!id) return null;

  const { status, statusLabel } = normalizeSportsDbStatus(raw?.strStatus);
  const dateStr = raw?.dateEvent ? `${raw.dateEvent}T${raw?.strTime || "00:00:00"}Z` : null;
  const date = dateStr && Number.isFinite(Date.parse(dateStr)) ? Date.parse(dateStr) : null;
  const channels = extractSportsDbChannels(raw);
  const hue = hashHue(id);

  const homeName = raw?.strHomeTeam ? String(raw.strHomeTeam).trim() : null;
  const awayName = raw?.strAwayTeam ? String(raw.strAwayTeam).trim() : null;
  const title = raw?.strEvent
    ? String(raw.strEvent).trim()
    : homeName && awayName
    ? `${homeName} vs ${awayName}`
    : "Événement sportif";

  return {
    id,
    streamId: null,
    provider: "thesportsdb",
    providerLabel: "TheSportsDB",
    sport: raw?.strSport ? String(raw.strSport).trim() : "Sport",
    leagueKey: raw?.idLeague ? `tsdb-${raw.idLeague}` : "sport",
    leagueName: raw?.strLeague ? String(raw.strLeague).trim() : raw?.strSport || "Sport",
    leagueIcon: null,
    title,
    date,
    dateIso: date ? new Date(date).toISOString() : null,
    status,
    statusLabel,
    clock: null,
    isLive: status === "live",
    thumbnail: safeUrl(raw?.strThumb),
    venue: null,
    home: homeName ? { name: homeName, badge: null, score: parseScore(raw?.intHomeScore) } : null,
    away: awayName ? { name: awayName, badge: null, score: parseScore(raw?.intAwayScore) } : null,
    channels,
    hasBein: channels.some((c) => c.isBein),
    bg: gradient(hue, (hue + 48) % 360),
  };
}

async function fetchSportsDbGuide(date, countryFilter) {
  const key = process.env.THESPORTSDB_API_KEY?.trim();
  if (!key) return { configured: false, ok: false, events: [], error: null };

  const params = new URLSearchParams({ d: date });
  if (countryFilter && countryFilter.toLowerCase() !== "all") {
    params.set("a", countryFilter);
  }
  const url = `${THESPORTSDB_HOST}/${encodeURIComponent(key)}/eventstv.php?${params.toString()}`;

  try {
    const res = await fetch(url, { next: { revalidate: 60 }, signal: AbortSignal.timeout(6000) });
    if (!res.ok) {
      return { configured: true, ok: false, events: [], error: `TheSportsDB HTTP ${res.status}` };
    }
    const payload = await res.json();
    const rows = Array.isArray(payload?.events) ? payload.events : Array.isArray(payload?.tvevents) ? payload.tvevents : [];
    const events = rows.map((r) => normalizeSportsDbEvent(r)).filter(Boolean);
    return { configured: true, ok: true, events, error: null };
  } catch {
    return { configured: true, ok: false, events: [], error: "Erreur réseau TheSportsDB" };
  }
}

/* --------------------------------------------------------------------------
   Agrégation
   -------------------------------------------------------------------------- */

function sortEvents(a, b) {
  const ra = STATUS_RANK[a.status] ?? 4;
  const rb = STATUS_RANK[b.status] ?? 4;
  if (ra !== rb) return ra - rb;
  if (a.hasBein !== b.hasBein) return a.hasBein ? -1 : 1;
  const da = a.date ?? Number.MAX_SAFE_INTEGER;
  const db = b.date ?? Number.MAX_SAFE_INTEGER;
  if (ra === 2) return db - da; // Terminés : plus récents d'abord
  if (da !== db) return da - db;
  return a.title.localeCompare(b.title, "fr");
}

function buildChannelsSummary(events) {
  const map = new Map();
  for (const ev of events) {
    for (const ch of ev.channels || []) {
      const key = ch.name.toLowerCase();
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(key, { name: ch.name, isBein: ch.isBein, count: 1 });
      }
    }
  }
  return Array.from(map.values()).sort(
    (a, b) => Number(b.isBein) - Number(a.isBein) || b.count - a.count || a.name.localeCompare(b.name, "fr")
  );
}

function buildLeaguesSummary(events) {
  const map = new Map();
  for (const ev of events) {
    const key = ev.leagueName.toLowerCase();
    const existing = map.get(key);
    if (existing) {
      existing.count += 1;
      if (ev.isLive) existing.liveCount += 1;
    } else {
      map.set(key, { name: ev.leagueName, count: 1, liveCount: ev.isLive ? 1 : 0 });
    }
  }
  return Array.from(map.values()).sort(
    (a, b) => b.liveCount - a.liveCount || b.count - a.count || a.name.localeCompare(b.name, "fr")
  );
}

/**
 * Agrège les scores et diffuseurs TV officiels.
 * ESPN fonctionne immédiatement sans aucune clé API ; Sportmonks et TheSportsDB
 * s'ajoutent automatiquement dès que leurs clés sont renseignées dans .env.local.
 */
export async function getSportsGuide({ date = "", country } = {}) {
  const explicitDate = /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : "";
  const effectiveDate = explicitDate || todayIsoDate();
  const effectiveCountry = (country ?? process.env.SPORTS_TV_COUNTRY ?? "").trim();

  const [espn, sportmonks, thesportsdb] = await Promise.all([
    fetchEspnGuide(explicitDate),
    fetchSportmonksGuide(effectiveDate, effectiveCountry),
    fetchSportsDbGuide(effectiveDate, effectiveCountry),
  ]);

  const events = [...espn.events, ...sportmonks.events, ...thesportsdb.events].sort(sortEvents);
  const channels = buildChannelsSummary(events);
  const leagues = buildLeaguesSummary(events);
  const beinCount = events.filter((e) => e.hasBein).length;
  const liveCount = events.filter((e) => e.isLive).length;

  return {
    date: explicitDate || null,
    country: effectiveCountry || null,
    configured: true,
    hasOptionalKeys: sportmonks.configured || thesportsdb.configured,
    providers: {
      espn: {
        configured: true,
        ok: espn.ok,
        count: espn.events.length,
        error: espn.error,
      },
      sportmonks: {
        configured: sportmonks.configured,
        ok: sportmonks.ok,
        count: sportmonks.events.length,
        error: sportmonks.error,
      },
      thesportsdb: {
        configured: thesportsdb.configured,
        ok: thesportsdb.ok,
        count: thesportsdb.events.length,
        error: thesportsdb.error,
      },
    },
    events,
    channels,
    leagues,
    beinCount,
    liveCount,
    fetchedAt: Date.now(),
  };
}
