// Theming helpers shared by the UI. Les couleurs de base vivent dans app/globals.css ;
// ici on ne pilote que l'accent (couleur de mise en avant) choisi par la page.

export const ACCENTS = { sky: "#2997ff", ember: "#e8b04b", violet: "#a78bfa", teal: "#34d3c0" };

export function themeVars(mode, accent) {
  return { accent, "on-accent": "#ffffff" };
}
