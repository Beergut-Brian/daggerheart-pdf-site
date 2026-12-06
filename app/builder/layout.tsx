import { Marcellus, Outfit } from "next/font/google";
import "../styles/hsg-builder.css";
import "../styles/builder.css";

// self-hosted at build time by next/font: no request to Google when the page loads
const marcellus = Marcellus({ subsets: ["latin"], weight: "400", variable: "--font-marcellus", display: "swap" });
const outfit = Outfit({ subsets: ["latin"], weight: ["300", "400", "500", "600"], variable: "--font-outfit", display: "swap" });

export default function BuilderLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <div className={`${marcellus.variable} ${outfit.variable}`}>{children}</div>;
}
