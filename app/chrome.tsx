"use client";

// Site header and footer. Bare routes (the iframe embed and the mint render) get neither.
import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV = [
  { href: "/collection", label: "Collection" },
  { href: "/unshipped", label: "Unshipped" },
  { href: "/mac", label: "Your Mac" },
  { href: "/methods", label: "Methods" },
];
const BARE = /^\/(embed|render)(\/|$)/;
const link = "underline-offset-4 transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-4";

export default function Chrome({ children, account }: { children: React.ReactNode; account?: React.ReactNode }) {
  const path = usePathname();
  if (BARE.test(path)) return children;
  const here = (href: string) => path === href || path.startsWith(`${href}/`);

  return (
    <>
      <header className="mx-auto flex max-w-[1180px] flex-wrap items-baseline justify-between gap-x-10 gap-y-3 px-4 pt-6 pb-2 sm:px-8">
        <Link href="/" className="font-display text-[19px] text-ink">
          Deployership
        </Link>
        <nav aria-label="Site" className="order-last flex w-full gap-6 text-[14px] text-ink-2 sm:order-none sm:ml-auto sm:w-auto sm:gap-7">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} aria-current={here(n.href) ? "page" : undefined} className={`${link} aria-[current=page]:text-ink`}>
              {n.label}
            </Link>
          ))}
        </nav>
        {/* Lane C: the sign-in link renders here, passed in from app/layout.tsx as `account`. */}
        {account && <div className="text-[14px] text-ink-2">{account}</div>}
      </header>
      {children}
      <footer className="mx-auto mt-8 max-w-[1180px] px-4 pb-10 sm:px-8">
        <div className="flex flex-col gap-4 border-t border-line pt-6 text-[13px] text-ink-2 sm:flex-row sm:items-baseline sm:justify-between">
          <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2">
            <Link href="/methods" className={link}>
              Methods
            </Link>
            <Link href="/privacy" className={link}>
              Privacy
            </Link>
            <Link href="/privacy#claim" className={link}>
              Claim or remove a card
            </Link>
          </nav>
          <p>Free, with nothing to buy. Open source under MIT.</p>
        </div>
      </footer>
    </>
  );
}
