import { ImageResponse } from "next/og";

// Icône de l'écran d'accueil iPhone / iPad (le système arrondit lui-même les coins).
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

const layer = { position: "absolute", top: 0, left: 0, width: "100%", height: "100%", display: "flex" };

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ ...layer, position: "relative", alignItems: "center", justifyContent: "center" }}>
        <div style={{ ...layer, backgroundImage: "linear-gradient(135deg, #2997ff, #00d0c0)" }} />
        {/* Halos violet (haut gauche) et rose (bas droite) : calques décalés, centrés sur le coin */}
        <div style={{ ...layer, top: -110, left: -110, width: 220, height: 220, backgroundImage: "radial-gradient(circle, #7c5cff 0%, rgba(124, 92, 255, 0) 70%)" }} />
        <div style={{ ...layer, top: 70, left: 70, width: 220, height: 220, backgroundImage: "radial-gradient(circle, #ff4f9a 0%, rgba(255, 79, 154, 0) 70%)" }} />
        <svg width="86" height="86" viewBox="0 0 24 24" style={{ marginLeft: 8 }}>
          <path d="M7.5 5.2v13.6a1 1 0 0 0 1.53.85l10.8-6.8a1 1 0 0 0 0-1.7L9.03 4.35A1 1 0 0 0 7.5 5.2z" fill="#ffffff" />
        </svg>
      </div>
    ),
    { ...size }
  );
}
