import type { MetadataRoute } from "next";
import { SITE } from "./site";

// Share images (/opengraph-image, /p/<slug>/opengraph-image, /mac/og, /u/og) stay open so X's crawler can fetch link previews.
export default function robots(): MetadataRoute.Robots {
  const closed = ["/render/", "/api/"];
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: closed },
      { userAgent: "Twitterbot", allow: ["/", "/mac/og", "/u/og"], disallow: closed },
    ],
    sitemap: `${SITE}/sitemap.xml`,
  };
}
