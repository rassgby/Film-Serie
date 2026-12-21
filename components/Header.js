"use client";
import { useState } from "react";
import { SearchIcon, MenuIcon, CloseIcon, ChevronIcon } from "./Icons";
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

export const HEADER_HEIGHT = 68;

export default function Header({ route, category, onNav, watchlistCount = 0, liveSportsCount = 0 }) {
  const [menuOpen, setMenuOpen] = useState(false);

  const handleMobileNav = (target) => {
    setMenuOpen(false);
    onNav(target);
  };

  const links = [
    { key: "home", href: "/", label: "Accueil", active: route === "home" },
    { key: "films", href: "/films", label: "Films", active: route === "search" && category === "Films" },
    { key: "series", href: "/series", label: "Séries", active: route === "search" && category === "Séries" },
    { key: "anime", href: "/animes", label: "Animés", active: route === "search" && category === "Animés" },
    {
      key: "sports",
      href: "/sport",
      label: "Live Sport",
      active: route === "sports" || route === "sportPlayer",
      liveDot: liveSportsCount > 0,
    },
    {
      key: "watchlist",
      href: "/ma-liste",
      label: `Ma liste${watchlistCount > 0 ? ` (${watchlistCount})` : ""}`,
      active: route === "watchlist",
    },
  ];

  return (
    <>
      <header className="main-header">
        <div className="header-inner">
          <NavLink href="/" className="brand" onGo={() => handleMobileNav("home")}>
            <span className="brand-mark" />
            <span className="header-logo">SMRGSTREAM</span>
          </NavLink>

          <nav className="nav-group noscroll">
            {links.map((l) => (
              <NavLink
                key={l.key}
                href={l.href}
                className={`nav-link${l.active ? " active" : ""}`}
                aria-current={l.active ? "page" : undefined}
                onGo={() => onNav(l.key)}
              >
                {l.liveDot && <span className="nav-live-dot" aria-hidden="true" />}
                {l.label}
              </NavLink>
            ))}
          </nav>

          <div className="header-actions">
            <NavLink href="/recherche" className="search-btn" aria-label="Rechercher" onGo={() => handleMobileNav("search")}>
              <SearchIcon size={16} />
              <span className="search-btn-label">Rechercher</span>
            </NavLink>
            <button
              className="mobile-menu-btn"
              onClick={() => setMenuOpen(!menuOpen)}
              aria-label={menuOpen ? "Fermer le menu" : "Ouvrir le menu"}
              aria-expanded={menuOpen}
              aria-controls="mobile-drawer"
            >
              {menuOpen ? <CloseIcon size={22} /> : <MenuIcon size={22} />}
            </button>
          </div>
        </div>
      </header>

      <nav id="mobile-drawer" aria-label="Menu" className={`mobile-drawer ${menuOpen ? "open" : ""}`} inert={!menuOpen}>
        {links.map((l, i) => (
          <NavLink
            key={l.key}
            href={l.href}
            onGo={() => handleMobileNav(l.key)}
            style={{
              fontSize: 22,
              fontWeight: 600,
              letterSpacing: "-0.02em",
              color: l.active ? "var(--ink)" : "var(--mut)",
              padding: "16px 0",
              borderBottom: i < links.length - 1 ? "1px solid var(--line)" : "none",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
              {l.liveDot && <span className="nav-live-dot" aria-hidden="true" />}
              {l.label}
            </span>
            <ChevronIcon size={18} />
          </NavLink>
        ))}
      </nav>
    </>
  );
}
