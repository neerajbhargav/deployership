// Pledges: a ship date on an idea. After the deadline the card becomes shipped-or-not from evidence,
// checked lazily on the first read (no cron). Pure: fetch and DNS are passed in, so tests fake both.
// No node: imports, so client components can use the display helpers.

export type Outcome = "shipped" | "not_shipped";
export type Evidence = { what: string; value: string; source_url: string; field: string; fetched_at: string };
export type Pledge = {
  created_at: string;
  due_at: string;
  repo: string | null;
  live_url: string | null;
  outcome: Outcome | null;
  evidence: Evidence[] | null;
  evaluated_at: string | null;
};
export type Checkers = { now: Date; fetch: typeof fetch; resolve: (host: string) => Promise<string[]>; githubToken?: string };

const iso = (t: string) => new Date(t).toISOString();
export const fmtDay = (t: string) => new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
// A deadline picked as a day is 23:59 UTC that day and reads as the day; anything else shows its time.
export const fmtDue = (t: string) => (iso(t).slice(11, 16) === "23:59" ? fmtDay(t) : `${fmtDay(t)}, ${iso(t).slice(11, 16)} UTC`);

export const isDue = (p: Pledge, now: Date) => !p.outcome && Date.parse(p.due_at) <= now.getTime();

export function pledgeFact(p: Pledge, now: Date): { label: string; value: string; note?: string } {
  const due = fmtDue(p.due_at);
  if (p.outcome === "shipped") return { label: "Pledge", value: "Shipped", note: `Due ${due}` };
  if (p.outcome === "not_shipped") return { label: "Pledge", value: `Not shipped by ${due}`, ...(p.evaluated_at ? { note: `Checked ${fmtDay(p.evaluated_at)}` } : {}) };
  if (isDue(p, now)) return { label: "Pledge", value: `Due ${due}`, note: "Checking the evidence" };
  return { label: "Pledge", value: `Shipping by ${due}`, note: `Pledged ${fmtDay(p.created_at)}` };
}

// SSRF guard for the live-URL check: only public addresses on default ports, and redirects are never followed.
// ponytail: checks the resolved address, then fetch resolves again (DNS rebinding window); pin the IP in a custom agent if that matters.
function publicIp(ip: string): boolean {
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return !(
      a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 100 && b >= 64 && b < 128) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b < 32) ||
      (a === 192 && (b === 168 || b === 0)) || (a === 198 && (b === 18 || b === 19))
    );
  }
  const v6 = ip.toLowerCase();
  // Global unicast only (2000::/3), minus documentation, 6to4 and Teredo, which can wrap a private IPv4.
  return /^[23][0-9a-f]{0,3}:/.test(v6) && !/^2001:(db8|0?:)/.test(v6) && !v6.startsWith("2002:");
}

async function checkLive(url: string, c: Checkers): Promise<{ value: string; ok: boolean }> {
  const blocked = { value: "not checked: not a public address", ok: false };
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return { value: "not checked: not a valid URL", ok: false };
  }
  if (!/^https?:$/.test(u.protocol) || u.port !== "" || u.username || u.password) return blocked;
  const host = u.hostname.replace(/^\[|\]$/g, "");
  const ips = /^[\d.]+$|:/.test(host) ? [host] : await c.resolve(host).catch(() => []);
  if (!ips.length) return { value: "no answer (no DNS record)", ok: false };
  if (!ips.every(publicIp)) return blocked;
  try {
    const r = await c.fetch(u.href, { redirect: "manual", signal: AbortSignal.timeout(8000), headers: { "user-agent": "deployership-pledge-check" } });
    return { value: `HTTP ${r.status}`, ok: r.status < 400 };
  } catch {
    return { value: "no answer", ok: false };
  }
}

// null: GitHub could not answer (network, rate limit, 5xx), so the read is not definite.
async function github(url: string, c: Checkers): Promise<{ status: number; body: unknown } | null> {
  try {
    const headers: Record<string, string> = { accept: "application/vnd.github+json", "user-agent": "deployership" };
    if (c.githubToken) headers.authorization = `Bearer ${c.githubToken}`;
    const r = await c.fetch(url, { headers, signal: AbortSignal.timeout(10_000) });
    if (r.ok) return { status: r.status, body: await r.json() };
    return [404, 409].includes(r.status) ? { status: r.status, body: null } : null;
  } catch {
    return null;
  }
}

/** Shipped: a release published inside the pledge window, or the live URL answers. Commits are shown, never counted. */
export async function evaluatePledge(p: Pledge, c: Checkers): Promise<{ outcome: Outcome | null; evidence: Evidence[] }> {
  const fetched_at = c.now.toISOString();
  const from = iso(p.created_at);
  const to = iso(p.due_at);
  const evidence: Evidence[] = [];
  let shipped = false;
  let unsure = false;

  if (p.repo) {
    const api = `https://api.github.com/repos/${p.repo}`;
    const rel = await github(`${api}/releases?per_page=100`, c);
    const field = "releases published between the pledge and the deadline, drafts left out";
    if (!rel) unsure = true;
    else if (rel.status === 404) evidence.push({ what: "Repo", value: "repo not found (HTTP 404)", source_url: `${api}/releases?per_page=100`, field, fetched_at });
    else {
      const list = (rel.body as { tag_name: string; published_at: string | null; draft: boolean }[]) ?? [];
      const inWindow = list
        .filter((r) => !r.draft && r.published_at && iso(r.published_at) >= from && iso(r.published_at) <= to)
        .sort((a, b) => a.published_at!.localeCompare(b.published_at!));
      shipped ||= inWindow.length > 0;
      const first = inWindow[0];
      evidence.push({
        what: "Releases in the pledge window",
        value: first ? `${inWindow.length} (${first.tag_name}, ${fmtDay(first.published_at!)})` : "0",
        source_url: `${api}/releases?per_page=100`,
        field,
        fetched_at,
      });
      const url = `${api}/commits?since=${encodeURIComponent(from)}&until=${encodeURIComponent(to)}&per_page=100`;
      const com = await github(url, c);
      if (com) {
        const n = com.status === 409 ? 0 : (com.body as unknown[]).length; // 409: the repo is empty
        evidence.push({ what: "Commits in the pledge window", value: n >= 100 ? "100+" : String(n), source_url: url, field: "commits between the pledge and the deadline", fetched_at });
      }
    }
  }

  if (p.live_url) {
    const live = await checkLive(p.live_url, c);
    shipped ||= live.ok;
    evidence.push({ what: "Live URL", value: live.value, source_url: p.live_url, field: "HTTP status of a GET, redirects not followed", fetched_at });
  }

  return { outcome: shipped ? "shipped" : unsure ? null : "not_shipped", evidence };
}
