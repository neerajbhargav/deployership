// Your Mac card: read a pasted `system_profiler SPApplicationsDataType` (text or -json) and match its apps to Homebrew casks.
// Pure and browser-side: the paste is read here and never uploaded. The index is data/cask-index.json (reference/build_cask_index.py).

export type Source = { source_url: string; field: string; fetched_at: string; note?: string };
export type Cask = {
  token: string;
  name: string;
  desc?: string | null; // only for grid and GitHub-backed casks, to keep the index small
  homepage?: string | null;
  apps: string[]; // .app names Homebrew installs, without ".app"
  aka?: string[]; // bundle names before a {target} rename
  installs: number; // Homebrew install events, last 365 days
  grid?: boolean; // one of the most-installed casks shown in the tap-to-pick grid
  deprecated?: boolean;
  disabled?: boolean;
};
export type Sponsor = { platform: string; url: string };
export type GitHubInfo = {
  repo: string;
  license: string | null;
  open_source: boolean;
  maker: { login: string; name: string | null; type: string | null };
  small_builder: boolean;
  sponsors?: Sponsor[];
  sponsors_source?: Source;
};
export type CaskIndex = { sources: { casks: Source; installs: Source; github: Source }; casks: Cask[]; github: Record<string, GitHubInfo> };

export type ScanApp = { name: string; file: string; appStore: boolean };
export type ScanResult = { ok: true; apps: ScanApp[]; read: number } | { ok: false; error: string };
export type Matched = { app: ScanApp; cask: Cask | null; github: GitHubInfo | null };

const HOW = "Paste the output of system_profiler SPApplicationsDataType, as text or with -json.";
const FIELDS = ["Version", "Obtained from", "Last Modified", "Kind", "Signed by", "Location", "Get Info String"];
const FROM: Record<string, string> = { apple: "apple", app_store: "mac_app_store", mac_app_store: "mac_app_store", identified_developer: "identified_developer" };
// Apple's own App Store apps. system_profiler gives no bundle ID, so they are told apart by name.
// ponytail: a name list; a third-party App Store app with one of these names would be left out.
const APPLE_STORE = new Set(["xcode", "testflight", "developer", "pages", "numbers", "keynote", "imovie", "garageband", "final cut pro", "logic pro", "motion", "compressor", "mainstage", "apple configurator", "reality composer pro", "swift playgrounds", "transporter", "apple remote desktop"]);

export const key = (s: string) => s.normalize("NFC").toLowerCase().replace(/\s+/g, " ").trim();

// Only apps a person installed: /Applications or ~/Applications, optionally one folder deep (Setapp, Utilities).
// Leaves out helpers inside other apps, support folders, the Trash and the system.
function appFile(path: string): string | null {
  const m = /^(?:\/Applications|\/Users\/[^/]+\/Applications)\/(?:([^/]+)\/)?([^/]+)\.app$/i.exec(path);
  if (!m || (m[1] && /\.app$/i.test(m[1]))) return null;
  return m[2];
}

type Entry = { name: string; path: string; from: string };

function readEntries(text: string): Entry[] | string {
  if (text.trimStart().startsWith("{")) {
    let data: unknown;
    try {
      data = JSON.parse(text);
    } catch {
      return `That looks like JSON but it doesn't parse. ${HOW}`;
    }
    const list = data && typeof data === "object" && Object.hasOwn(data, "SPApplicationsDataType") ? (data as Record<string, unknown>).SPApplicationsDataType : null;
    if (!Array.isArray(list)) return `No "SPApplicationsDataType" list in that JSON. ${HOW}`;
    const str = (v: unknown) => (typeof v === "string" ? v : "");
    return list.map((a) => (a && typeof a === "object" ? (a as Record<string, unknown>) : {})).map((a) => ({ name: str(a._name), path: str(a.path), from: str(a.obtained_from) }));
  }
  // Text form: an "App Name:" line, then "Field: value" lines. Indentation is not relied on, since pastes often lose it.
  const entries: Entry[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    const field = /^([A-Za-z][A-Za-z0-9 ()-]*?): (.*)$/.exec(line);
    if (field && FIELDS.includes(field[1])) {
      const cur = entries.at(-1);
      if (cur && field[1] === "Location") cur.path = field[2].trim();
      if (cur && field[1] === "Obtained from") cur.from = field[2].trim().toLowerCase().replace(/\s+/g, "_");
    } else if (line.endsWith(":") && line !== "Applications:" && !FIELDS.includes(line.slice(0, -1))) {
      entries.push({ name: line.slice(0, -1), path: "", from: "" });
    }
  }
  return entries;
}

export function parseScan(text: string): ScanResult {
  const entries = readEntries(text);
  if (typeof entries === "string") return { ok: false, error: entries };
  const apps: ScanApp[] = [];
  const seen = new Set<string>();
  for (const e of entries) {
    const file = appFile(e.path);
    const from = Object.hasOwn(FROM, e.from) ? FROM[e.from] : "unknown";
    if (!file || from === "apple") continue;
    const appStore = from === "mac_app_store";
    if (appStore && APPLE_STORE.has(key(e.name))) continue;
    if (seen.has(key(file))) continue;
    seen.add(key(file));
    apps.push({ name: e.name || file, file, appStore });
  }
  if (!entries.length) return { ok: false, error: `No apps found. ${HOW}` };
  return { ok: true, apps, read: entries.length };
}

// Name -> cask. Installed names first, so a cask's own Telegram.app beats another cask's pre-rename name;
// within each pass the most-installed cask keeps a shared name (index order is installs, highest first).
export function nameTable(index: CaskIndex): Map<string, Cask> {
  const table = new Map<string, Cask>();
  for (const pass of ["apps", "aka"] as const)
    for (const c of index.casks) for (const n of c[pass] ?? []) if (!table.has(key(n))) table.set(key(n), c);
  return table;
}

export function matchApps(apps: ScanApp[], index: CaskIndex, table = nameTable(index)): Matched[] {
  return apps.map((app) => {
    // The file name first; the bundle name catches a renamed file.
    const cask = table.get(key(app.file)) ?? table.get(key(app.name)) ?? null;
    return { app, cask, github: cask && Object.hasOwn(index.github, cask.token) ? index.github[cask.token] : null };
  });
}
