"use client";
import { useState } from "react";
import { BookmarkIcon, PlayIcon, TrashIcon } from "./Icons";
import PosterCard from "./PosterCard";

const CATEGORIES = ["Tout", "Films", "Séries", "Animés"];

export default function WatchlistView({ items, onOpen, onPlay, onRemove }) {
  const [filter, setFilter] = useState("Tout");

  const filteredItems = items.filter((item) => {
    if (filter === "Films") return item.type === "movie" && !item.isAnime;
    if (filter === "Séries") return item.type === "tv" && !item.isAnime;
    if (filter === "Animés") return item.isAnime;
    return true;
  });

  return (
    <main className="page">
      <div className="container">
        <div className="page-head">
          <div className="kicker" style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
            <BookmarkIcon size={16} />
            Ma liste
          </div>
          <h1 className="page-title">Vos films &amp; séries enregistrés</h1>
          <p className="page-sub">Retrouvez à tout moment les contenus mis de côté pour plus tard.</p>
        </div>

        <div className="chip-row" style={{ marginBottom: 32 }}>
          {CATEGORIES.map((cat) => (
            <button key={cat} className={`chip-btn${filter === cat ? " active" : ""}`} onClick={() => setFilter(cat)}>
              {cat}
            </button>
          ))}
        </div>

        {filteredItems.length > 0 ? (
          <div className="grid-responsive">
            {filteredItems.map((item) => (
              <div className="wl-card" key={item.id}>
                <PosterCard
                  item={item}
                  onOpen={(it) => onOpen(it.id)}
                  overlay={
                    <button
                      className="icon-btn remove"
                      title="Retirer de ma liste"
                      aria-label="Retirer de ma liste"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        onRemove(item.id);
                      }}
                    >
                      <TrashIcon size={15} />
                    </button>
                  }
                  footer={
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        onPlay(item.id);
                      }}
                    >
                      <PlayIcon size={13} />
                      {item.playable === false ? "Voir la fiche" : "Lecture"}
                    </button>
                  }
                />
              </div>
            ))}
          </div>
        ) : (
          <div className="empty">
            <h2>{items.length === 0 ? "Votre liste est vide" : "Aucun résultat dans cette catégorie"}</h2>
            <p>
              {items.length === 0
                ? "Cliquez sur « Ma liste » sur la fiche d'un film ou d'une série pour l'ajouter ici."
                : "Essayez de changer de catégorie ci-dessus."}
            </p>
          </div>
        )}
      </div>
    </main>
  );
}
