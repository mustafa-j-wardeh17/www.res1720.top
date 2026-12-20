import { Baloo_Bhaijaan_2, Lalezar, Modak } from "next/font/google";

// english font default for the site
const modak = Modak({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-modak",
  display: "swap",
});

// arabic font using in css inside html[dir=rtl] selector to override the default english font
const lalezar = Lalezar({
  weight: "400",
  subsets: ["arabic", "latin"],
  variable: "--font-lalezar",
  display: "swap",
  fallback: ["'Baloo Bhaijaan 2'"],
  adjustFontFallback: false,
});

// arabic font using in css inside html[dir=rtl] selector to override the default english font
const baloo = Baloo_Bhaijaan_2({
  weight: ["400", "500", "600", "700", "800"],
  subsets: ["arabic", "latin"],
  variable: "--font-baloo",
  display: "swap",
});

export const fontVariables = `${modak.variable} ${lalezar.variable} ${baloo.variable}`;
