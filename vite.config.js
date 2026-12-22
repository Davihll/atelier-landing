import { defineConfig } from "vite";
import site from "./site.config.js";

const escapeHtml = (value) =>
  String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const whatsappUrl = `https://wa.me/${String(site.whatsappNumber).trim()}?text=${encodeURIComponent(
  site.whatsappMessage,
)}`;

const siteUrl = String(site.siteUrl || "").replace(/\/+$/, "");

const tokens = {
  __BRAND__: escapeHtml(site.brand),
  __WHATSAPP_URL__: escapeHtml(whatsappUrl),
  __YEAR__: String(new Date().getFullYear()),
  __OG_IMAGE__: siteUrl ? `${siteUrl}/img/og.jpg` : "img/og.jpg",
};

/** Injeta os valores de site.config.js no index.html (funciona sem JavaScript no navegador). */
function siteTokens() {
  return {
    name: "site-tokens",
    transformIndexHtml: {
      order: "pre",
      handler(html) {
        let out = html;
        for (const [token, value] of Object.entries(tokens)) out = out.replaceAll(token, value);
        const canonical = siteUrl
          ? `<link rel="canonical" href="${siteUrl}/">\n    <meta property="og:url" content="${siteUrl}/">`
          : "";
        return out.replace("<!-- __CANONICAL__ -->", canonical);
      },
    },
  };
}

export default defineConfig({
  base: "./",
  plugins: [siteTokens()],
  build: { target: "es2020", cssMinify: true },
  server: { host: true },
});
