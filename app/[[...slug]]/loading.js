// Affiché pendant que le serveur prépare la page (premier chargement du catalogue) :
// la silhouette de l'accueil plutôt qu'un écran vide.
export default function Loading() {
  return (
    <div className="app" aria-busy="true" aria-label="Chargement">
      <header className="site-header tone-dark">
        <div className="site-header-inner">
          <span className="wordmark">SMRGSTREAM</span>
        </div>
      </header>
      <main className="home">
        <section className="hero-stage tone-dark skeleton-stage">
          <div className="hero-dock">
            <div className="hero-info">
              <span className="skeleton-line short" />
              <span className="skeleton-line" />
              <span className="skeleton-line" style={{ width: "60%" }} />
            </div>
            <div className="hero-strip">
              {Array.from({ length: 12 }, (_, i) => (
                <span key={i} className="strip-thumb loading" />
              ))}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
