import { PlayIcon } from "./Icons";
import { isPlainClick, titlePath } from "../lib/routes";

export function kindOf(item) {
  return item.isAnime ? "Animé" : item.type === "tv" ? "Série" : "Film";
}

/**
 * Carte affiche partagée (accueil, fiche, recherche, ma liste).
 * `overlay` : éléments posés sur l'affiche (ex. bouton retirer) ; `footer` : sous le texte.
 */
export default function PosterCard({ item, onOpen, disabled = false, badge, overlay, footer }) {
  const Tag = disabled ? "div" : "a";
  return (
    // Carte disponible = vrai lien vers la fiche (ouvrable dans un nouvel onglet).
    <Tag
      href={disabled ? undefined : titlePath(item)}
      className={`poster-card${disabled ? " disabled" : ""}`}
      onClick={(e) => {
        if (!disabled && !isPlainClick(e)) return;
        e.preventDefault();
        onOpen(item);
      }}
    >
      <div className="poster-frame" style={{ background: item.bg }}>
        {item.poster && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.poster} alt="" loading="lazy" />
        )}
        <span className="kind-badge">{kindOf(item)}</span>
        {badge && <span className="kind-badge dark">{badge}</span>}
        {!disabled && (
          <div className="poster-play">
            <PlayIcon size={18} />
          </div>
        )}
        {overlay}
      </div>
      <div className="card-title">{item.title}</div>
      <div className="card-meta">{item.metaLine}</div>
      {footer}
    </Tag>
  );
}

/** Carte affiche vide, animée, pendant un chargement. */
export function PosterSkeleton() {
  return (
    <div className="poster-card skeleton" aria-hidden="true">
      <div className="poster-frame loading" />
      <span className="skeleton-line" />
      <span className="skeleton-line short" />
    </div>
  );
}
