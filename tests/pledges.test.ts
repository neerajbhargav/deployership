import { test } from "node:test";
import assert from "node:assert/strict";
import { evaluatePledge, isDue, pledgeFact, type Pledge } from "../lib/pledges.ts";

const created = "2026-11-01T10:00:00Z";
const due = "2026-11-01T10:01:00Z"; // the BUILD-PLAN check: a pledge due in 1 minute
const pledge = (over: Partial<Pledge> = {}): Pledge => ({
  created_at: created,
  due_at: due,
  repo: "someone/app",
  live_url: null,
  outcome: null,
  evidence: null,
  evaluated_at: null,
  ...over,
});
const after = new Date("2026-11-01T10:01:05Z");
const publicDns = async () => ["93.184.215.14"];

// GitHub and the live URL, faked by path. Anything unrouted is a test bug.
function fakeFetch(routes: Record<string, () => Response>) {
  const calls: string[] = [];
  const f = (async (input: string | URL | Request) => {
    const url = String(input);
    calls.push(url);
    const key = Object.keys(routes).find((k) => url.startsWith(k));
    if (!key) throw new Error(`unrouted ${url}`);
    return routes[key]();
  }) as typeof fetch;
  return { f, calls };
}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const releases = (list: { tag_name: string; published_at: string; draft?: boolean }[]) => () => json(list.map((r) => ({ draft: false, ...r })));
const commits = (n: number) => () => json(Array.from({ length: n }, (_, k) => ({ sha: String(k) })));

test("a pledge due in 1 minute is open before the deadline and shipped after it, from a release in the window", async () => {
  const p = pledge();
  assert.equal(isDue(p, new Date("2026-11-01T10:00:30Z")), false);
  assert.equal(pledgeFact(p, new Date("2026-11-01T10:00:30Z")).value, "Shipping by Nov 1, 2026, 10:01 UTC");
  assert.equal(isDue(p, after), true);

  const { f } = fakeFetch({
    "https://api.github.com/repos/someone/app/releases": releases([{ tag_name: "v1.0.0", published_at: "2026-11-01T10:00:40Z" }]),
    "https://api.github.com/repos/someone/app/commits": commits(3),
  });
  const r = await evaluatePledge(p, { now: after, fetch: f, resolve: publicDns });
  assert.equal(r.outcome, "shipped");
  const release = r.evidence.find((e) => e.what === "Releases in the pledge window")!;
  assert.equal(release.value, "1 (v1.0.0, Nov 1, 2026)");
  assert.equal(release.source_url, "https://api.github.com/repos/someone/app/releases?per_page=100");
  assert.equal(release.fetched_at, after.toISOString());
  assert.equal(r.evidence.find((e) => e.what === "Commits in the pledge window")!.value, "3");

  const resolved = { ...p, outcome: r.outcome, evidence: r.evidence, evaluated_at: after.toISOString() };
  assert.deepEqual(pledgeFact(resolved, after), { label: "Pledge", value: "Shipped", note: "Due Nov 1, 2026, 10:01 UTC" });
});

test("no release in the window and a live URL that fails: not shipped, and commits alone don't count", async () => {
  const { f } = fakeFetch({
    "https://api.github.com/repos/someone/app/releases": releases([{ tag_name: "v0.9", published_at: "2026-10-01T00:00:00Z" }]),
    "https://api.github.com/repos/someone/app/commits": commits(100),
    "https://app.example/": () => new Response("", { status: 503 }),
  });
  const r = await evaluatePledge(pledge({ live_url: "https://app.example/" }), { now: after, fetch: f, resolve: publicDns });
  assert.equal(r.outcome, "not_shipped");
  assert.deepEqual(
    r.evidence.map((e) => [e.what, e.value]),
    [
      ["Releases in the pledge window", "0"],
      ["Commits in the pledge window", "100+"],
      ["Live URL", "HTTP 503"],
    ],
  );
  assert.equal(pledgeFact({ ...pledge(), outcome: "not_shipped", evidence: r.evidence }, after).value, "Not shipped by Nov 1, 2026, 10:01 UTC");
});

test("a live URL that answers counts as shipped", async () => {
  const { f } = fakeFetch({ "https://app.example/": () => new Response("", { status: 200 }) });
  const r = await evaluatePledge(pledge({ repo: null, live_url: "https://app.example/" }), { now: after, fetch: f, resolve: publicDns });
  assert.equal(r.outcome, "shipped");
  assert.deepEqual(r.evidence[0], { what: "Live URL", value: "HTTP 200", source_url: "https://app.example/", field: "HTTP status of a GET, redirects not followed", fetched_at: after.toISOString() });
});

test("when GitHub can't answer (rate limit), nothing is decided yet", async () => {
  const { f } = fakeFetch({
    "https://api.github.com/repos/someone/app/releases": () => json({ message: "API rate limit exceeded" }, 403),
    "https://api.github.com/repos/someone/app/commits": commits(0),
  });
  const r = await evaluatePledge(pledge(), { now: after, fetch: f, resolve: publicDns });
  assert.equal(r.outcome, null);
});

test("a repo that doesn't exist is a definite answer", async () => {
  const { f } = fakeFetch({ "https://api.github.com/repos/someone/app/": () => json({ message: "Not Found" }, 404) });
  const r = await evaluatePledge(pledge(), { now: after, fetch: f, resolve: publicDns });
  assert.equal(r.outcome, "not_shipped");
  assert.equal(r.evidence[0].value, "repo not found (HTTP 404)");
});

test("a live URL on a private address is never fetched", async () => {
  for (const [url, dns] of [
    ["http://localhost:5432/", ["127.0.0.1"]],
    ["https://internal.example/", ["10.0.0.7"]],
    ["http://169.254.169.254/latest/meta-data/", ["169.254.169.254"]],
    ["https://v6.example/", ["::1"]],
  ] as const) {
    const { f, calls } = fakeFetch({});
    const r = await evaluatePledge(pledge({ repo: null, live_url: url }), { now: after, fetch: f, resolve: async () => [...dns] });
    assert.equal(calls.length, 0, url);
    assert.equal(r.outcome, "not_shipped");
    assert.equal(r.evidence[0].value, "not checked: not a public address");
  }
});
