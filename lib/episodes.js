// Épisode suivant dans l'ordre des saisons — passe à la saison suivante si l'épisode courant
// est le dernier de sa saison ; renvoie null s'il n'y a rien après (dernier épisode de la série).
export function nextEpisodeOf(item, season, episode) {
  const seasons = item?.seasons;
  if (!seasons || !seasons.length) return null;

  const sIdx = seasons.findIndex((s) => s.season === season);
  if (sIdx === -1) return null;

  const eps = seasons[sIdx].episodes || [];
  const eIdx = eps.indexOf(episode);
  if (eIdx !== -1 && eIdx < eps.length - 1) {
    return { season, episode: eps[eIdx + 1] };
  }

  const nextSeason = seasons[sIdx + 1];
  if (nextSeason && nextSeason.episodes?.length) {
    return { season: nextSeason.season, episode: nextSeason.episodes[0] };
  }

  return null;
}
