#!/usr/bin/env python3
"""Research tool (not app code): build a Series 1 candidate list of small-builder Mac apps.

Inputs (public, no auth except gh CLI token for GitHub's 5000/hr limit):
  - Homebrew cask catalog   https://formulae.brew.sh/api/cask.json
  - Homebrew analytics 365d https://formulae.brew.sh/api/analytics/cask-install/365d.json
  - GitHub REST via `gh api` (repo metadata, latest release, release download totals)

Output: ../research/data/series1-candidates.json and series1-candidates.md
Selection: casks whose download URL is a GitHub release, ranked by 365d installs,
then tagged small_builder (owner is a User, or an org with < 5k followers) and alive
(latest release within 180 days). Nothing is invented: every field comes from an API.
"""
import json, re, subprocess, urllib.request, datetime as dt, os, sys
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from downloads import cask_ext, counts  # noqa: E402
OUT = os.path.join(HERE, '..', 'research', 'data')
TMP = os.environ.get('SHELF_TMP', '/tmp')
TOP_N = int(os.environ.get('TOP_N', '350'))

def fetch(url, path):
    if not os.path.exists(path):
        urllib.request.urlretrieve(url, path)
    return json.load(open(path))

def gh(path):
    r = subprocess.run(['gh', 'api', '-H', 'Accept: application/vnd.github+json', path],
                       capture_output=True, text=True)
    if r.returncode != 0:
        return None
    try:
        return json.loads(r.stdout)
    except Exception:
        return None

casks = fetch('https://formulae.brew.sh/api/cask.json', os.path.join(TMP, 'cask.json'))
an = fetch('https://formulae.brew.sh/api/analytics/cask-install/365d.json', os.path.join(TMP, 'cask365.json'))
inst = {}
for i in an['items']:
    inst[i['cask']] = inst.get(i['cask'], 0) + int(i['count'].replace(',', ''))

rows = []
for c in casks:
    url = c.get('url') or ''
    m = re.search(r'github\.com/([^/]+)/([^/]+)/releases/download/', url)
    if not m or c.get('disabled'):
        continue
    apps = [a for art in c.get('artifacts', []) if isinstance(art, dict) and 'app' in art
            for a in art['app'] if isinstance(a, str)]
    if not apps:
        continue
    rows.append(dict(token=c['token'], name=(c.get('name') or [c['token']])[0], desc=c.get('desc'),
                     homepage=c.get('homepage'), owner=m.group(1), repo=m.group(2), app=apps[0], cask_url=url,
                     installs_365d=inst.get(c['token'], 0), deprecated=bool(c.get('deprecated'))))
rows.sort(key=lambda r: -r['installs_365d'])
rows = rows[:TOP_N]
now = dt.datetime.utcnow()
# The 12 complete calendar months before this one, for the Gold rule (releases in 10+ of them). The current
# month is left out so a card does not drop a tier on the 1st just because the new month has no release yet.
LAST_12 = {f'{(now.year * 12 + now.month - 1 - k) // 12}-{(now.year * 12 + now.month - 1 - k) % 12 + 1:02d}' for k in range(1, 13)}
YEAR_AGO = min(LAST_12)

def enrich(r):
    full = f"{r['owner']}/{r['repo']}"
    repo = gh(f'repos/{full}') or {}
    r['repo_found'] = bool(repo)
    r['stars'] = repo.get('stargazers_count')
    r['license'] = (repo.get('license') or {}).get('spdx_id')
    r['owner_type'] = (repo.get('owner') or {}).get('type')
    r['created_at'] = (repo.get('created_at') or '')[:10]
    r['pushed_at'] = (repo.get('pushed_at') or '')[:10]
    r['archived'] = repo.get('archived')
    r['repo_desc'] = repo.get('description')
    rels = gh(f'repos/{full}/releases?per_page=100') or []
    r['releases_counted'] = len(rels)
    assets = [a for x in rels for a in x.get('assets', [])]
    ext = cask_ext(r['cask_url'])
    # Installers plus the file type the cask installs (downloads.py). The old all-asset sum is kept for comparison.
    r['app_downloads_first100'] = sum(a.get('download_count', 0) for a in assets if counts(a.get('name', ''), ext))
    r['all_asset_downloads_first100'] = sum(a.get('download_count', 0) for a in assets)
    dates = [x['published_at'][:10] for x in rels if x.get('published_at') and not x.get('draft')]
    page = rels
    for p in range(2, 6):  # page back until the releases are older than 12 months, for the month count
        if len(page) < 100 or not dates or min(dates)[:7] < YEAR_AGO:
            break
        page = gh(f'repos/{full}/releases?per_page=100&page={p}') or []
        dates += [x['published_at'][:10] for x in page if x.get('published_at') and not x.get('draft')]
    r['oldest_release_seen'] = min(dates) if dates else None
    r['release_months_12'] = len({d[:7] for d in dates} & LAST_12)
    pub = [x.get('published_at') for x in rels if x.get('published_at') and not x.get('draft')]
    r['latest_release'] = max(pub)[:10] if pub else None
    r['days_since_release'] = (now - dt.datetime.strptime(r['latest_release'], '%Y-%m-%d')).days if r['latest_release'] else None
    if r['owner_type'] == 'Organization':
        org = gh(f'orgs/{r["owner"]}') or {}
        r['owner_followers'] = org.get('followers')
    else:
        u = gh(f'users/{r["owner"]}') or {}
        r['owner_followers'] = u.get('followers')
        r['owner_x'] = u.get('twitter_username')
        r['owner_name'] = u.get('name')
    r['small_builder'] = r['owner_type'] == 'User' or (r.get('owner_followers') or 0) < 5000
    r['alive_180d'] = r['days_since_release'] is not None and r['days_since_release'] <= 180
    r['open_source_license'] = bool(r['license'] and r['license'] != 'NOASSERTION')
    return r

with ThreadPoolExecutor(8) as ex:
    rows = list(ex.map(enrich, rows))

json.dump(rows, open(os.path.join(OUT, 'series1-candidates.json'), 'w'), indent=1)
picks = [r for r in rows if r['small_builder'] and r['alive_180d'] and r['open_source_license'] and not r['archived']]
with open(os.path.join(OUT, 'series1-candidates.md'), 'w') as f:
    f.write(f"# Series 1 candidates (generated {now:%Y-%m-%d} UTC)\n\n")
    f.write(f"Source: top {TOP_N} GitHub-released Homebrew casks by 365-day installs. "
            f"{len(picks)} pass: small builder (User owner or org <5k followers), release in last 180 days, OSI-style license, not archived.\n"
            "Every number is from Homebrew analytics or the GitHub API at generation time. Re-run before launch.\n\n")
    f.write('| # | App | Builder | Installs 365d | Stars | Release downloads (installers, last 100 releases) | Latest release | License | X |\n|---|---|---|---|---|---|---|---|---|\n')
    for i, r in enumerate(picks, 1):
        f.write(f"| {i} | [{r['name']}]({r['homepage'] or ''}) | [{r['owner']}](https://github.com/{r['owner']}/{r['repo']}) | {r['installs_365d']:,} | {r['stars'] or 0:,} | {r['app_downloads_first100']:,} | {r['latest_release']} | {r['license']} | {('@'+r['owner_x']) if r.get('owner_x') else ''} |\n")
print('rows', len(rows), 'picks', len(picks))
