// Client serveur pour l'API AuraSports (https://aurasports.xyz/api/schedule).
// Pas de clé requise : renvoie le programme des matchs regroupés par ligue, avec
// statuts (live / scheduled), logos ESPN, miniatures et URLs de lecture embed.

export const SPORTS_API_URL = "https://aurasports.xyz/api/schedule";

const STATUS_RANK = {
  live: 0,
  scheduled: 1,
  upcoming: 1,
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

function hashHue(str = "") {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return hash % 360;
}

function gradient(h1, h2) {
  return `radial-gradient(120% 90% at 28% 18%, hsla(${h1},62%,48%,.52), transparent 58%), linear-gradient(158deg, hsl(${h1} 44% 18%), hsl(${h2} 50% 8%))`;
}

function formatFallbackTitle(teams, fallback) {
  const away = teams?.away?.name;
  const home = teams?.home?.name;
  if (home && away) return `${home} vs ${away}`;
  return fallback || "Match en direct";
}

function normalizeTeam(team) {
  if (!team || typeof team !== "object" || !team.name) return null;
  return {
    name: String(team.name).trim(),
    badge: safeUrl(team.badge),
  };
}

function normalizeSources(rawSources, fallbackUrl, matchId) {
  const seen = new Set();
  const out = [];

  if (Array.isArray(rawSources)) {
    rawSources.forEach((s, idx) => {
      const url = safeUrl(s?.url);
      if (!url || seen.has(url)) return;
      seen.add(url);
      out.push({
        id: String(s?.id || `${matchId}-${idx}`),
        name: s?.name ? String(s.name).trim() : `Flux ${idx + 1}`,
        url,
      });
    });
  }

  const fb = safeUrl(fallbackUrl);
  if (out.length === 0 && fb) {
    out.push({ id: `${matchId}-default`, name: "Stream1", url: fb });
  }

  return out;
}

function normalizeMatch(raw, categoryName) {
  const id = String(raw?.id || raw?.match_id || "").trim();
  if (!id) return null;

  const category = String(raw?.category || categoryName || "sport").toLowerCase().trim();
  const home = normalizeTeam(raw?.teams?.home);
  const away = normalizeTeam(raw?.teams?.away);
  const teams = home || away ? { home, away } : null;

  const sources = normalizeSources(raw?.sources, raw?.iframeUrl || raw?.watchUrl, id);
  const iframeUrl = safeUrl(raw?.iframeUrl) || sources[0]?.url || null;
  if (!iframeUrl && sources.length === 0) return null;

  const rawDate = typeof raw?.date === "number" && Number.isFinite(raw.date)
    ? raw.date
    : raw?.date_iso
    ? Date.parse(raw.date_iso)
    : NaN;
  const date = Number.isFinite(rawDate) ? rawDate : null;

  const status = String(raw?.status || "scheduled").toLowerCase().trim();
  const hue = hashHue(id);

  return {
    id,
    title: raw?.title ? String(raw.title).trim() : formatFallbackTitle(teams, raw?.league_name),
    category,
    leagueName: raw?.league_name ? String(raw.league_name).trim() : category.toUpperCase(),
    leagueIcon: safeUrl(raw?.league_icon),
    thumbnail: safeUrl(raw?.thumbnail),
    date,
    dateIso: date ? new Date(date).toISOString() : raw?.date_iso || null,
    status,
    isLive: status === "live",
    popular: Boolean(raw?.popular),
    teams,
    sources,
    iframeUrl,
    bg: gradient(hue, (hue + 42) % 360),
  };
}

function sortMatches(a, b) {
  const ra = STATUS_RANK[a.status] ?? 2;
  const rb = STATUS_RANK[b.status] ?? 2;
  if (ra !== rb) return ra - rb;
  if (a.popular !== b.popular) return a.popular ? -1 : 1;
  const da = a.date ?? Number.MAX_SAFE_INTEGER;
  const db = b.date ?? Number.MAX_SAFE_INTEGER;
  if (da !== db) return da - db;
  return a.title.localeCompare(b.title, "fr");
}

function buildCategories(matches) {
  const map = new Map();
  for (const m of matches) {
    const existing = map.get(m.category);
    if (existing) {
      existing.count += 1;
      if (m.isLive) existing.liveCount += 1;
      if (!existing.icon && m.leagueIcon) existing.icon = m.leagueIcon;
    } else {
      map.set(m.category, {
        id: m.category,
        label: m.leagueName,
        icon: m.leagueIcon || null,
        count: 1,
        liveCount: m.isLive ? 1 : 0,
      });
    }
  }
  return Array.from(map.values()).sort(
    (a, b) => b.liveCount - a.liveCount || b.count - a.count || a.label.localeCompare(b.label, "fr")
  );
}

export function normalizeSportsSchedule(payload) {
  if (!Array.isArray(payload)) {
    return { matches: [], categories: [], liveCount: 0, fetchedAt: Date.now(), ok: false, error: "Format invalide" };
  }

  const byId = new Map();
  for (const group of payload) {
    const list = Array.isArray(group?.schedule) ? group.schedule : [];
    for (const raw of list) {
      const match = normalizeMatch(raw, group?.category_name);
      if (match && !byId.has(match.id)) {
        byId.set(match.id, match);
      }
    }
  }

  const matches = Array.from(byId.values()).sort(sortMatches);
  const categories = buildCategories(matches);
  const liveCount = matches.filter((m) => m.isLive).length;

  return { matches, categories, liveCount, fetchedAt: Date.now(), ok: true, error: null };
}

/**
 * Récupère et normalise le programme sportif depuis AuraSports côté serveur.
 * Ne lève jamais d'erreur afin de ne pas casser la page si l'API externe est bloquée ou indisponible.
 */
export async function getSportsSchedule({ noStore = false } = {}) {
  try {
    const res = await fetch(SPORTS_API_URL, {
      ...(noStore ? { cache: "no-store" } : { next: { revalidate: 60 } }),
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) {
      return {
        matches: [],
        categories: [],
        liveCount: 0,
        fetchedAt: Date.now(),
        ok: false,
        upstreamStatus: res.status,
        error: `AuraSports HTTP ${res.status}`,
      };
    }
    const payload = await res.json();
    return normalizeSportsSchedule(payload);
  } catch (err) {
    return {
      matches: [],
      categories: [],
      liveCount: 0,
      fetchedAt: Date.now(),
      ok: false,
      upstreamStatus: null,
      error: err?.message || "Erreur réseau AuraSports",
    };
  }
}

/**
 * Chargement côté navigateur : passe d'abord par /api/sports (cache serveur), puis bascule
 * automatiquement sur un appel direct à AuraSports si l'IP de l'hébergeur (ex. Vercel)
 * est bloquée par Cloudflare (CORS * autorisé côté AuraSports).
 */
export async function fetchSportsScheduleClient() {
  try {
    const res = await fetch("/api/sports");
    if (res.ok) {
      const data = await res.json();
      if (data?.ok && Array.isArray(data.matches)) return data;
    }
  } catch {
    // Repli direct ci-dessous
  }

  try {
    const res = await fetch(SPORTS_API_URL, {
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    if (!res.ok) {
      return {
        matches: [],
        categories: [],
        liveCount: 0,
        fetchedAt: Date.now(),
        ok: false,
        error: `AuraSports HTTP ${res.status}`,
      };
    }
    const payload = await res.json();
    return normalizeSportsSchedule(payload);
  } catch (err) {
    return {
      matches: [],
      categories: [],
      liveCount: 0,
      fetchedAt: Date.now(),
      ok: false,
      error: err?.message || "Erreur réseau AuraSports",
    };
  }
}

export async function getSportMatch(id) {
  if (!id) return null;
  const { matches } = await getSportsSchedule();
  return matches.find((m) => m.id === id) || null;
}
