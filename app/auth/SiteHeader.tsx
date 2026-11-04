// A page's own links, under the site header in app/chrome.tsx. The wordmark lives there only,
// so a page never prints "Deployership" twice. With no links this renders nothing.
export default function SiteHeader({ children }: { children?: React.ReactNode }) {
  if (!children) return null;
  return <nav className="flex items-baseline justify-end gap-5 pt-2 text-[13px] text-ink-2">{children}</nav>;
}
