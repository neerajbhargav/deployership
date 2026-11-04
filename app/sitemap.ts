import type { MetadataRoute } from "next";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { catalog } from "./catalog";
import { SITE } from "./site";


// Only routes that exist in this build: app and builder pages are listed once their route folders are present.
const has = (route: string) => existsSync(join(process.cwd(), "app", route));

export default function sitemap(): MetadataRoute.Sitemap {
  const { cards } = catalog();
  const day = (iso: string) => iso.slice(0, 10);
  const pages = ["", "/unshipped", "/mac", "/methods", "/privacy", ...(has("collection") ? ["/collection"] : [])];
  const makers = [...new Set(cards.map((c) => c.e.maker.login))];
  return [
    ...pages.map((p) => ({ url: `${SITE}${p}` })),
    ...cards.map((c) => ({ url: `${SITE}/p/${encodeURIComponent(c.e.slug)}`, lastModified: day(c.e.fetched_at) })),
    ...(has("app/[slug]") ? cards.map((c) => ({ url: `${SITE}/app/${encodeURIComponent(c.e.slug)}`, lastModified: day(c.e.fetched_at) })) : []),
    ...(has("b/[login]") ? makers.map((m) => ({ url: `${SITE}/b/${encodeURIComponent(m)}` })) : []),
  ];
}
