// Affiché pendant que le serveur prépare la page (premier chargement du catalogue) :
// la silhouette de l'accueil plutôt qu'un écran vide.
export default function Loading() {
  const rows = [0, 1];
  return (
    <div className="app" aria-busy="true" aria-label="Chargement">
      <header className="main-header">
        <div className="header-inner skeleton-header">
          <span className="brand">
            <span className="brand-mark" />
            <span className="header-logo">SMRGSTREAM</span>
          </span>
        </div>
      </header>
      <main className="page">
        <div className="container">
          <div className="hero skeleton-block" />
          {rows.map((r) => (
            <section key={r} className="section">
              <span className="skeleton-line" style={{ width: 240, height: 20, marginBottom: 18 }} />
              <div className="row noscroll">
                {Array.from({ length: 8 }, (_, i) => (
                  <div key={i} className="poster-card skeleton">
                    <div className="poster-frame loading" />
                    <span className="skeleton-line" />
                    <span className="skeleton-line short" />
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      </main>
    </div>
  );
}
