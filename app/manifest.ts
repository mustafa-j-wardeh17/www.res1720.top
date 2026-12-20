import type { MetadataRoute } from "next";
import { routing } from "@/i18n/routing";
import { PWA_START_URL } from "@/lib/pwa";
import messages from "@/messages/ar.json";

// We will use it to make our project as an application than can be installed as application on mobile devices and desktops.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: messages.meta.home.title,
    short_name: messages.brand,
    description: messages.meta.home.description,
    start_url: PWA_START_URL, // /?source=pwa => it will make us able to analyse the usage from the app and normal website
    scope: "/", // this mean that we we can just open inside the app just project urls and if there is outside urls it will be opened in browser
    display: "standalone", // very important because it will hide the URL bar and broswer UI to make the website looks as application
    orientation: "portrait",

    lang: routing.defaultLocale,
    dir: "rtl",
    categories: ["food", "shopping", "lifestyle"],

    background_color: "#F5E3CD", // bg for the splash screen when app launches
    // Matches the `themeColor` in the root layout's viewport export.
    theme_color: "#4C0016", // status bar color on mobile devices, and the color of the browser UI on desktop


    // purpose any mean show the icon as it is
    // purpose maskable mean the icon will be cropped to fit the shape of the device's icon mask without lose the important parts of the icon
    icons: [
      { src: "/favicon/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/favicon/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      {
        src: "/favicon/icon-maskable-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/favicon/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],

    // shortcuts => will make us able to add some shortcuts to app when make long click to app icon om mobile or right click on desktop then it will show us direct links to some pages
    shortcuts: [
      { name: messages.nav.shop, url: "/menu" },
      { name: messages.nav.contact, url: "/contact" },
    ],
  };
}
