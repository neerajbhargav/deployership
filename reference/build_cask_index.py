#!/usr/bin/env python3
"""Build data/cask-index.json: the Homebrew table the Your Mac card matches against in the browser (lib/match.ts).

Usage: python3 reference/build_cask_index.py   (needs `gh` logged in for the sponsor links)
Inputs, all public:
  - Homebrew cask catalog    https://formulae.brew.sh/api/cask.json
  - Homebrew installs, 365d  https://formulae.brew.sh/api/analytics/cask-install/365d.json
  - GitHub, for every cask whose download URL or homepage is on github.com (download URL first):
    license, owner and sponsor links in one GraphQL read per 50 repos (repository.licenseInfo, owner,
    fundingLinks from FUNDING.yml), and an org's follower count (REST /orgs/{login}) for the small-builder flag
Only casks that install an .app are kept. Every number and link keeps its source_url and fetched_at.
"""
import gzip, json, os, re, subprocess, urllib.request, datetime as dt
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..')
OUT = os.path.join(ROOT, 'data', 'cask-index.json')
CANDIDATES = os.path.join(ROOT, 'research', 'data', 'series1-candidates.json')
CASKS_URL = 'https://formulae.brew.sh/api/cask.json'
INSTALLS_URL = 'https://formulae.brew.sh/api/analytics/cask-install/365d.json'
GRID = 300
FUNDING_PATHS = ['.github/FUNDING.yml', 'FUNDING.yml', 'docs/FUNDING.yml']  # where GitHub looks, in order
GH_REPO = re.compile(r'https?://(?:www\.)?github\.com/([A-Za-z0-9-]+)/([A-Za-z0-9._-]+?)(?:\.git)?(?:[/?#]|$)')
SMALL_ORG = 5000  # followers; a person always counts as a small builder


def now():
    return dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


def get_json(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'deployership-cask-index'})
    with urllib.request.urlopen(req, timeout=120) as r:
        return json.load(r), now()


def strip_app(path):
    base = os.path.basename(path)
    return base[:-4] if base.lower().endswith('.app') else None


def app_names(cask):
    """(installed, aka): the .app names Homebrew installs, and the bundle names before a {target} rename."""
    installed, aka = [], []
    for art in cask.get('artifacts', []):
        if not (isinstance(art, dict) and 'app' in art):
            continue
        src = next((x for x in art['app'] if isinstance(x, str)), None)
        tgt = next((x['target'] for x in art['app'] if isinstance(x, dict) and 'target' in x), None)
        name = strip_app(tgt or src or '')
        if name and name not in installed:
            installed.append(name)
        old = strip_app(src or '') if tgt else None
        if old and old.lower() != name.lower() and old not in aka:
            aka.append(old)
    return installed, aka


def github_repo(cask):
    """owner/name when the cask's download URL, or else its homepage, names a github.com repo."""
    for field in ('url', 'homepage'):
        m = GH_REPO.search(cask.get(field) or '')  # search: some casks download through a mirror of the GitHub release
        if m:
            return f'{m.group(1)}/{m.group(2)}'
    return None


def gh_json(args):
    r = subprocess.run(['gh', 'api', *args], capture_output=True, text=True)
    return json.loads(r.stdout or '{}') if r.stdout.strip() else {}


def repo_facts(repos):
    """repo -> facts: the repo as GitHub resolves it (renames followed), license, owner and sponsor links."""
    out = {}
    for i in range(0, len(repos), 50):
        chunk = repos[i:i + 50]
        parts = []
        for k, full in enumerate(chunk):
            owner, name = full.split('/', 1)
            files = ' '.join(f'f{j}: object(expression: {json.dumps("HEAD:" + p)}) {{ id }}' for j, p in enumerate(FUNDING_PATHS))
            parts.append(f'r{k}: repository(owner: {json.dumps(owner)}, name: {json.dumps(name)}) '
                         f'{{ nameWithOwner licenseInfo {{ spdxId }} '
                         f'owner {{ __typename login ... on User {{ name }} ... on Organization {{ name }} }} '
                         f'fundingLinks {{ platform url }} {files} }}')
        resp = gh_json(['graphql', '-f', 'query={' + ' '.join(parts) + '}'])
        if resp.get('data') is None:  # a rate limit or auth failure: stop rather than write an index that silently undercounts
            raise SystemExit(f'GitHub GraphQL failed: {resp}')
        data = resp['data']  # repos that no longer exist come back null, with a NOT_FOUND error
        at = now()
        for k, full in enumerate(chunk):
            repo = data.get(f'r{k}')
            if not repo:
                continue
            links = []
            for l in repo['fundingLinks']:
                url = l['url']
                if l['platform'] == 'GITHUB':  # GitHub gives the profile; the Sponsor button opens github.com/sponsors/<login>
                    url = re.sub(r'^https://github\.com/([^/]+)/?$', r'https://github.com/sponsors/\1', url)
                if re.match(r'^https?://', url) and url not in [x['url'] for x in links]:
                    links.append({'platform': l['platform'], 'url': url})
            found = next((p for j, p in enumerate(FUNDING_PATHS) if repo.get(f'f{j}')), None)
            out[full] = {'repo': repo['nameWithOwner'], 'license': (repo.get('licenseInfo') or {}).get('spdxId'),
                         'owner': repo['owner'], 'links': links, 'at': at,
                         'funding_url': f'https://github.com/{repo["nameWithOwner"]}' + (f'/blob/HEAD/{found}' if found else '')}
        print(f'  github {min(i + 50, len(repos))}/{len(repos)}', flush=True)
    return out


def org_followers(logins):
    """org login -> followers (REST /orgs/{login}). The small-builder flag needs it; GraphQL has no org follower count."""
    with ThreadPoolExecutor(8) as ex:
        return dict(zip(logins, ex.map(lambda l: gh_json([f'orgs/{l}']).get('followers'), logins)))


def main():
    catalog, casks_at = get_json(CASKS_URL)
    analytics, installs_at = get_json(INSTALLS_URL)
    installs = {i['cask']: int(i['count'].replace(',', '')) for i in analytics['items']}

    casks = []
    for c in catalog:
        installed, aka = app_names(c)
        if not installed:
            continue
        row = {'token': c['token'], 'name': (c.get('name') or [c['token']])[0], 'desc': c.get('desc'),
               'homepage': c.get('homepage'), 'apps': installed, 'installs': installs.get(c['token'], 0)}
        if aka:
            row['aka'] = aka
        for flag in ('deprecated', 'disabled'):
            if c.get(flag):
                row[flag] = True
        casks.append(row)
    casks.sort(key=lambda r: (-r['installs'], r['token']))
    # The phone's tap-to-pick grid: the most-installed casks that Homebrew still offers.
    for c in [c for c in casks if not c.get('deprecated') and not c.get('disabled')][:GRID]:
        c['grid'] = True

    by_token = {c['token']: c for c in catalog}
    wanted = {c['token']: github_repo(by_token[c['token']]) for c in casks}
    wanted = {t: r for t, r in wanted.items() if r}
    facts = repo_facts(sorted(set(wanted.values()), key=str.lower))
    github_at = now()
    orgs = sorted({f['owner']['login'] for f in facts.values() if f['owner']['__typename'] == 'Organization'})
    followers = org_followers(orgs)

    github = {}
    for token, full in wanted.items():
        f = facts.get(full)
        if not f:
            continue
        o = f['owner']
        org = o['__typename'] == 'Organization'
        g = {'repo': f['repo'], 'license': f['license'], 'open_source': bool(f['license'] and f['license'] != 'NOASSERTION'),
             'maker': {'login': o['login'], 'name': o.get('name'), 'type': 'Organization' if org else 'User'},
             # An org whose follower count could not be read is not called small.
             'small_builder': not org or (followers.get(o['login']) is not None and followers[o['login']] < SMALL_ORG)}
        if f['links']:
            g['sponsors'] = f['links']
            g['sponsors_source'] = {'source_url': f['funding_url'], 'field': 'repository.fundingLinks (FUNDING.yml)', 'fetched_at': f['at']}
        github[token] = g
    # Size: descriptions and homepages only for the grid and the Series 1 candidates (nothing else reads them).
    cands = {r['token'] for r in json.load(open(CANDIDATES))}
    for c in casks:
        if not c.get('grid') and c['token'] not in cands:
            del c['desc'], c['homepage']

    index = {
        'sources': {
            'casks': {'source_url': CASKS_URL, 'field': 'token, name, desc, homepage, artifacts[].app', 'fetched_at': casks_at},
            'installs': {'source_url': INSTALLS_URL, 'field': f"items[].count, {analytics['start_date']} to {analytics['end_date']}",
                         'fetched_at': installs_at, 'note': 'install events, not people'},
            'github': {'source_url': 'https://github.com/{repo}', 'field': 'licenseInfo.spdxId, owner (small builder: a person, or an org with under 5,000 followers)',
                       'fetched_at': github_at, 'note': f'GitHub GraphQL; the repo comes from the cask download URL or homepage on github.com ({len(github)} casks)'},
        },
        'casks': casks,
        'github': github,
    }
    raw = json.dumps(index, separators=(',', ':'), ensure_ascii=False).encode()
    with open(OUT, 'wb') as f:
        f.write(raw)
    print(f'casks {len(casks)}, linked to github {len(wanted)}, read {len(github)}, open source {sum(g["open_source"] for g in github.values())}, '
          f'with sponsors {sum("sponsors" in g for g in github.values())}, orgs without a follower count {sum(followers[o] is None for o in orgs)}, '
          f'{len(raw) / 1024:.0f} KB raw, {len(gzip.compress(raw, 9)) / 1024:.0f} KB gzip')


if __name__ == '__main__':
    main()
