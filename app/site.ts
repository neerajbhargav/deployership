// The public address. Set NEXT_PUBLIC_SITE_URL once the domain is live; on Vercel the production URL stands in until then.
export const SITE =
  process.env.NEXT_PUBLIC_SITE_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3115");

// A page that sets its own openGraph replaces the parent's, image included, so pages without an image of their own list this one.
export const SITE_IMAGE = { url: "/opengraph-image", width: 1200, height: 630, alt: "Deployership: every card is earned" };
