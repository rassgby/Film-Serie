"use client";
import { useEffect, useState } from "react";
import { SearchIcon, MenuIcon, CloseIcon, ChevronIcon, BookmarkIcon } from "./Icons";
import { isPlainClick } from "../lib/routes";

// Vrais liens : Cmd/Ctrl+clic ou clic molette ouvrent la page dans un nouvel onglet,
// un clic simple navigue dans l'app sans recharger.
function NavLink({ href, onGo, children, ...rest }) {
  return (
    <a
      href={href}
      onClick={(e) => {
        if (!isPlainClick(e)) return;
        e.preventDefault();
        onGo();
      }}
      {...rest}
    >
      {children}
    </a>
  );
}

export const HEADER_HEIGHT = 88;

/**
 * En-tête SMRGSTREAM : le mot-symbole à gauche, deux boutons ronds à droite (recherche, ma liste).
 * Sur une fiche, le logo laisse la place à une pastille « ‹ Catalogue » (voir la maquette).
 * `tone` : teinte de l'image sous l'en-tête (light | dark) — le texte passe en blanc sur une
 * image sombre. `surface` : teinte de la page sous le haut de page (l'accueil est sombre).
 * Une fois la page défilée, le logo et les boutons deviennent deux îlots de verre flottants,
 * toujours visibles.
 */
export default function Header({
  route,
  category,
  onNav,
  onBack,
  tone = "dark",
  surface = "dark",
  watchlistCount = 0,
  liveSportsCount = 0,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [pastFold, setPastFold] = useState(false);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = window.scrollY;
      setScrolled(y > 24);
      setPastFold(y > window.innerHeight * 0.72);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);


  useEffect(() => setMenuOpen(false), [route, category]);

  const go = (target) => {
    setMenuOpen(false);
    onNav(target);
  };

  const isDetail = route === "detail";
  const links = [
    { key: "films", href: "/films", label: "Films", active: route === "search" && category === "Films" },
    { key: "series", href: "/series", label: "Séries", active: route === "search" && category === "Séries" },
    { key: "anime", href: "/animes", label: "Animés", active: route === "search" && category === "Animés" },
    { key: "collections", href: "/collections", label: "Collections", active: route === "collections" || route === "collection" },
    {
      key: "sports",
      href: "/sport",
      label: "Direct",
      active: route === "sports" || route === "sportPlayer",
      liveDot: liveSportsCount > 0,
    },
  ];
  const drawerLinks = [
    { key: "home", href: "/", label: "Accueil", active: route === "home" },
    ...links,
    { key: "watchlist", href: "/ma-liste", label: "Ma liste", active: route === "watchlist" },
  ];

  const effectiveTone = menuOpen ? "dark" : scrolled && pastFold ? surface : tone;

  return (
    <>
      <header className={`site-header tone-${effectiveTone}${scrolled ? " is-scrolled" : ""}`}>
        <div className="site-header-inner">
          {isDetail && onBack ? (
            <button type="button" className="glass-pill back-pill" onClick={onBack}>
              <ChevronIcon dir="left" size={18} />
              Catalogue
            </button>
          ) : (
            <NavLink href="/" className="wordmark" aria-label="SMRGSTREAM — accueil" onGo={() => go("home")}>
              SMRGSTREAM
            </NavLink>
          )}

          <div className="site-actions">
            {!isDetail && (
              <nav className="site-nav" aria-label="Catalogue">
                {links.map((l) => (
                  <NavLink
                    key={l.key}
                    href={l.href}
                    className={`site-nav-link${l.active ? " active" : ""}`}
                    aria-current={l.active ? "page" : undefined}
                    onGo={() => go(l.key)}
                  >
                    {l.liveDot && <span className="live-dot" aria-hidden="true" />}
                    {l.label}
                  </NavLink>
                ))}
              </nav>
            )}
            <NavLink
              href="/recherche"
              className={`round-btn${route === "search" && category === "Tout" ? " active" : ""}`}
              aria-label="Rechercher"
              onGo={() => go("search")}
            >
              <SearchIcon size={19} />
            </NavLink>
            <NavLink
              href="/ma-liste"
              className={`round-btn${route === "watchlist" ? " active" : ""}`}
              aria-label={`Ma liste${watchlistCount ? ` (${watchlistCount})` : ""}`}
              onGo={() => go("watchlist")}
            >
              <BookmarkIcon size={18} />
              {watchlistCount > 0 && <span className="round-badge">{watchlistCount}</span>}
            </NavLink>
            <button
              type="button"
              className="round-btn menu-btn"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label={menuOpen ? "Fermer le menu" : "Ouvrir le menu"}
              aria-expanded={menuOpen}
              aria-controls="mobile-drawer"
            >
              {menuOpen ? <CloseIcon size={19} /> : <MenuIcon size={19} />}
            </button>
          </div>
        </div>
      </header>

      <nav id="mobile-drawer" aria-label="Menu" className={`mobile-drawer${menuOpen ? " open" : ""}`} inert={!menuOpen}>
        {drawerLinks.map((l) => (
          <NavLink
            key={l.key}
            href={l.href}
            className={`drawer-link${l.active ? " active" : ""}`}
            aria-current={l.active ? "page" : undefined}
            onGo={() => go(l.key)}
          >
            <span>
              {l.liveDot && <span className="live-dot" aria-hidden="true" />}
              {l.label}
            </span>
            <ChevronIcon size={18} />
          </NavLink>
        ))}
      </nav>
    </>
  );
}
