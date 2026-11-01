#!/usr/bin/env python3
"""Fetch the public evidence for Deployership cards and write data/cards/<cask>.json.

Usage: python3 scripts/refresh.py handy stats maccy
Sources: Homebrew cask API (installs 30/90/365d), GitHub REST via `gh api` (repo, releases, maker),
and a request to the homepage. Every fact keeps its source_url, field and fetched_at.
The tier is not stored: the app computes it from these facts with lib/evidence.ts.
"""
import json, os, re, subprocess, sys, urllib.request, datetime as dt

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'reference'))
from downloads import cask_ext, counts  # noqa: E402

OUT = os.path.join(HERE, '..', 'data', 'cards')
NOW = dt.datetime.now(dt.timezone.utc)
STAMP = NOW.strftime('%Y-%m-%dT%H:%M:%SZ')
# The 12 complete calendar months before this one (the current month would make tiers flicker on the 1st).
LAST_12 = {f'{(NOW.year * 12 + NOW.month - 1 - k) // 12}-{(NOW.year * 12 + NOW.month - 1 - k) % 12 + 1:02d}' for k in range(1, 13)}
UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 15_0) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15'


def fact(value, source_url, field, note=None):
    f = {'value': value, 'source_url': source_url, 'field': field, 'fetched_at': STAMP}
    if note:
        f['note'] = note
    return f


def get_json(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'deployership-refresh'})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def gh(path):
    r = subprocess.run(['gh', 'api', '-H', 'Accept: application/vnd.github+json', path], capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError(f'gh api {path}: {r.stderr.strip()[:200]}')
    return json.loads(r.stdout)


def homepage_status(url):
    """HTTP status of the homepage, following redirects; None when unreachable."""
    for method in ('HEAD', 'GET'):
        try:
            req = urllib.request.Request(url, method=method, headers={'User-Agent': UA})
            with urllib.request.urlopen(req, timeout=20) as r:
                return r.status
        except urllib.error.HTTPError as e:
            if method == 'GET' or e.code not in (403, 405):
                return e.code
        except Exception:
            if method == 'GET':
                return None
    return None


def refresh(token):
    cask_url = f'https://formulae.brew.sh/api/cask/{token}.json'
    cask = get_json(cask_url)
    m = re.search(r'github\.com/([^/]+)/([^/#?]+)', cask.get('url') or '') or re.search(r'github\.com/([^/]+)/([^/#?]+)', cask.get('homepage') or '')
    if not m:
        raise RuntimeError(f'{token}: no GitHub repo in the cask url or homepage')
    owner, repo = m.group(1), m.group(2).removesuffix('.git')
    api = f'https://api.github.com/repos/{owner}/{repo}'
    meta = gh(f'repos/{owner}/{repo}')

    releases, page, complete = [], 1, False
    while page <= 5:
        batch = gh(f'repos/{owner}/{repo}/releases?per_page=100&page={page}')
        releases += batch
        dates = [x['published_at'][:10] for x in releases if x.get('published_at') and not x.get('draft')]
        if len(batch) < 100:
            complete = True
            break
        if dates and min(dates)[:7] < min(LAST_12):
            break
        page += 1
    first100 = releases[:100]
    ext = cask_ext(cask.get('url') or '')
    downloads = sum(a.get('download_count', 0) for x in first100 for a in x.get('assets', []) if counts(a.get('name', ''), ext))
    dates = [x['published_at'][:10] for x in releases if x.get('published_at') and not x.get('draft')]

    owner_meta = gh(f'users/{owner}')
    analytics = (cask.get('analytics') or {}).get('install') or {}
    homepage = cask.get('homepage') or meta.get('homepage') or meta.get('html_url')
    status = homepage_status(homepage)
    rel_url = f'{api}/releases?per_page=100'
    license_id = (meta.get('license') or {}).get('spdx_id')

    return {
        'slug': token,
        'cask': token,
        'name': (cask.get('name') or [token])[0],
        'desc': cask.get('desc') or meta.get('description'),
        'homepage': homepage,
        'repo': f'{owner}/{repo}',
        'maker': {'login': owner, 'name': owner_meta.get('name'), 'x': owner_meta.get('twitter_username'), 'type': owner_meta.get('type')},
        'fetched_at': STAMP,
        'facts': {
            'installs_365d': fact((analytics.get('365d') or {}).get(token), cask_url, f'analytics.install.365d.{token}', 'install events, not people'),
            'installs_90d': fact((analytics.get('90d') or {}).get(token), cask_url, f'analytics.install.90d.{token}'),
            'installs_30d': fact((analytics.get('30d') or {}).get(token), cask_url, f'analytics.install.30d.{token}'),
            'cask_deprecated': fact(bool(cask.get('deprecated') or cask.get('disabled')), cask_url, 'deprecated or disabled'),
            'stars': fact(meta.get('stargazers_count'), api, 'stargazers_count'),
            'license': fact(license_id if license_id not in (None, 'NOASSERTION') else None, api, 'license.spdx_id'),
            'created_at': fact((meta.get('created_at') or '')[:10], api, 'created_at'),
            'pushed_at': fact((meta.get('pushed_at') or '')[:10], api, 'pushed_at'),
            'archived': fact(bool(meta.get('archived')), api, 'archived'),
            'releases': fact(len(releases), rel_url, 'count of releases' if complete else f'count of the {len(releases)} releases read; more exist'),
            'release_downloads': fact(downloads, rel_url, f'assets[].download_count, app files only, latest {len(first100)} releases',
                                      'installers only; may include auto-updates; not unique users'),
            'latest_release': fact(max(dates) if dates else None, rel_url, 'max published_at'),
            'oldest_release_seen': fact(min(dates) if dates else None, rel_url, 'min published_at of the releases read'),
            # Only when every release was read; otherwise the oldest one seen is just a lower bound.
            'first_release': fact(min(dates) if dates and complete else None, rel_url, 'min published_at, all releases read'),
            'release_months_12': fact(len({d[:7] for d in dates} & LAST_12), rel_url, 'calendar months with a release, of the last 12'),
            'homepage_status': fact(status, homepage, 'HTTP status (HEAD, then GET)'),
        },
    }


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for token in sys.argv[1:]:
        card = refresh(token)
        json.dump(card, open(os.path.join(OUT, f'{token}.json'), 'w'), indent=1)
        f = card['facts']
        print(token, f['installs_365d']['value'], f['release_downloads']['value'], f['latest_release']['value'], f['homepage_status']['value'])
