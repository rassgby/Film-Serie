import { Inter, Inter_Tight } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

// Grotesque serrée des grands titres (logo, titres géants, en-têtes de section).
const interTight = Inter_Tight({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-tight",
  display: "swap",
});

export const metadata = {
  title: "SMRGSTREAM — Films, séries et direct",
  description: "SMRGSTREAM, le site de streaming : films, séries, animés et sport en direct.",
};

export const viewport = {
  themeColor: "#0b0c10",
  colorScheme: "light",
};

export default function RootLayout({ children }) {
  return (
    <html lang="fr" className={`${inter.variable} ${interTight.variable}`}>
      <head>
        <link rel="preconnect" href="https://image.tmdb.org" crossOrigin="" />
        <link rel="dns-prefetch" href="https://image.tmdb.org" />
      </head>
      <body>{children}</body>
    </html>
  );
}
