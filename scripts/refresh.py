#!/usr/bin/env python3
"""Fetch the public evidence for Deployership cards and write data/cards/<cask>.json.

Usage:
  python3 scripts/refresh.py handy stats maccy     # these casks
  python3 scripts/refresh.py --series1             # every Series 1 candidate in research/data/series1-candidates.json,
                                                   # the picks in data/series1.json first, then the oldest cards

Sources: Homebrew cask API (installs 30/90/365d), GitHub REST via `gh api` (repo, releases, maker,
shipped.json, a repo appcast), the Mac App Store lookup by bundle ID, a Sparkle appcast when the
project publishes one, and a request to the homepage. Every fact keeps source_url, field and fetched_at.
Raw responses are kept gzipped in data/raw/<cask>/ (gitignored) so a figure can be re-derived later.
The tier is not stored: the app computes it from these facts with lib/evidence.ts.
"""
import base64, gzip, json, os, re, subprocess, sys, threading, time, urllib.error, urllib.request
import datetime as dt
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from email.utils import parsedate_to_datetime

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'reference'))
from downloads import cask_ext, counts  # noqa: E402

ROOT = os.path.join(HERE, '..')
OUT = os.path.join(ROOT, 'data', 'cards')
RAW = os.path.join(ROOT, 'data', 'raw')
NOW = dt.datetime.now(dt.timezone.utc)
STAMP = NOW.strftime('%Y-%m-%dT%H:%M:%SZ')
# The 12 complete calendar months before this one (the current month would make tiers flicker on the 1st).
LAST_12 = {f'{(NOW.year * 12 + NOW.month - 1 - k) // 12}-{(NOW.year * 12 + NOW.month - 1 - k) % 12 + 1:02d}' for k in range(1, 13)}
UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 15_0) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15'
SPARKLE = '{http://www.andymatuschak.org/xml-namespaces/sparkle}'

# Apple documents "approximately 20 calls per minute" for the iTunes lookup: one call every 3.2 s, across threads.
_itunes_lock, _itunes_last = threading.Lock(), [0.0]


def fact(value, source_url, field, note=None):
    f = {'value': value, 'source_url': source_url, 'field': field, 'fetched_at': STAMP}
    if note:
        f['note'] = note
    return f


def keep(token, name, body):
    """Store a raw response as data/raw/<token>/<name>.gz."""
    os.makedirs(os.path.join(RAW, token), exist_ok=True)
    data = body if isinstance(body, bytes) else json.dumps(body).encode()
    with gzip.open(os.path.join(RAW, token, f'{name}.gz'), 'wb') as f:
        f.write(data)


def fetch(url, accept_404=False):
    req = urllib.request.Request(url, headers={'User-Agent': 'deployership-refresh'})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.read()
    except urllib.error.HTTPError as e:
        if accept_404 and e.code == 404:
            return None
        raise


def gh(path, accept_404=False):
    r = subprocess.run(['gh', 'api', '-H', 'Accept: application/vnd.github+json', path], capture_output=True, text=True)
    if r.returncode != 0:
        if accept_404 and 'HTTP 404' in r.stderr:
            return None
        raise RuntimeError(f'gh api {path}: {r.stderr.strip()[:200]}')
    return json.loads(r.stdout)


def homepage_status(url):
    """HTTP status of the homepage after redirects (HEAD, then GET when HEAD is refused); None when unreachable."""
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


def bundle_id(cask):
    """The app's bundle ID, read from the cask's uninstall `quit` or its zap paths."""
    for art in cask.get('artifacts', []):
        for step in (art.get('uninstall') or []) if isinstance(art, dict) else []:
            quit_ = step.get('quit') if isinstance(step, dict) else None
            for q in [quit_] if isinstance(quit_, str) else quit_ or []:
                if isinstance(q, str) and q.count('.') >= 2:
                    return q
    paths = json.dumps(cask.get('artifacts', []))
    m = re.search(r'~/Library/(?:Preferences|Containers)/([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+){2,}?)(?:\.plist)?"', paths)
    return m.group(1) if m else None


def app_store(token, bid):
    if not bid:
        return None
    with _itunes_lock:
        time.sleep(max(0.0, _itunes_last[0] + 3.2 - time.time()))
        url = f'https://itunes.apple.com/lookup?bundleId={bid}&entity=macSoftware&country=us'
        body = fetch(url)
        _itunes_last[0] = time.time()
    keep(token, 'itunes', body)
    # Only Mac listings: a bundle-ID lookup can return the iOS app (DATA-SOURCES.md §4, gotcha 1).
    hits = [x for x in json.loads(body).get('results', []) if x.get('kind') == 'mac-software']
    if not hits:
        return None
    x = hits[0]
    return {'url': url, 'version': x.get('version'), 'date': (x.get('currentVersionReleaseDate') or '')[:10] or None,
            'price': x.get('price'), 'store_url': x.get('trackViewUrl')}


def sparkle(token, feed):
    """Newest item of a Sparkle appcast: version and date (version is a child element or an enclosure attribute)."""
    body = fetch(feed, accept_404=True)
    if not body:
        return None
    keep(token, 'appcast', body)
    best = None
    for item in ET.fromstring(body).iter('item'):
        raw = (item.findtext('pubDate') or '').strip()
        try:  # RSS dates are RFC 822, but some feeds (Maccy) write an ISO date
            when = raw[:10] if re.match(r'\d{4}-\d{2}-\d{2}', raw) else parsedate_to_datetime(raw).date().isoformat()
        except (TypeError, ValueError):
            continue
        enc = item.find('enclosure')
        version = item.findtext(f'{SPARKLE}shortVersionString') or item.findtext(f'{SPARKLE}version') or (
            (enc.get(f'{SPARKLE}shortVersionString') or enc.get(f'{SPARKLE}version')) if enc is not None else None)
        if not best or when > best['date']:
            best = {'url': feed, 'version': version, 'date': when}
    return best


def shipped_json(token, owner, repo):
    """The builder's optional shipped.json (spec in DATA-SOURCES.md). Self-reported: it never changes a tier."""
    meta = gh(f'repos/{owner}/{repo}/contents/shipped.json', accept_404=True)
    if not meta or not isinstance(meta, dict) or meta.get('encoding') != 'base64':
        return None
    keep(token, 'shipped', meta)
    try:
        data = json.loads(base64.b64decode(meta['content']))
    except (ValueError, KeyError):
        return None
    if not isinstance(data, dict) or data.get('deployership') != 1:
        return None
    ok = {k: data[k] for k in ('name', 'homepage', 'x', 'shipped', 'sponsor') if isinstance(data.get(k), str) and 0 < len(data[k]) <= 200}
    if 'shipped' in ok and not re.fullmatch(r'\d{4}-\d{2}-\d{2}', ok['shipped']):
        del ok['shipped']
    for k in ('homepage', 'sponsor'):
        if k in ok and not ok[k].startswith('https://'):
            del ok[k]
    return {'url': meta.get('html_url'), **ok} if ok else None


def refresh(token):
    cask_url = f'https://formulae.brew.sh/api/cask/{token}.json'
    cask_body = fetch(cask_url)
    keep(token, 'cask', cask_body)
    cask = json.loads(cask_body)
    m = re.search(r'github\.com/([^/]+)/([^/#?]+)', cask.get('url') or '') or re.search(r'github\.com/([^/]+)/([^/#?]+)', cask.get('homepage') or '')
    if not m:
        raise RuntimeError(f'{token}: no GitHub repo in the cask url or homepage')
    owner, repo = m.group(1), m.group(2).removesuffix('.git')
    api = f'https://api.github.com/repos/{owner}/{repo}'
    meta = gh(f'repos/{owner}/{repo}')
    keep(token, 'repo', meta)

    releases, page, complete = [], 1, False
    while page <= 5:
        batch = gh(f'repos/{owner}/{repo}/releases?per_page=100&page={page}')
        keep(token, f'releases-{page}', batch)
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
    # Freshness and the Gold month count use stable releases only (FreeCAD's weekly prereleases would read as
    # constant releasing), unless the cask is a channel such as thaw@beta, which installs prereleases by design.
    channel = '@' in token
    stable = [x['published_at'][:10] for x in releases if x.get('published_at') and not x.get('draft') and (channel or not x.get('prerelease'))] or dates
    stable_note = 'prereleases included (channel cask)' if channel else ('prereleases left out' if stable is not dates else 'no stable release; all releases')

    owner_meta = gh(f'users/{owner}')
    keep(token, 'owner', owner_meta)
    analytics = (cask.get('analytics') or {}).get('install') or {}
    homepage = cask.get('homepage') or meta.get('homepage') or meta.get('html_url')
    status = homepage_status(homepage)
    rel_url = f'{api}/releases?per_page=100'
    license_id = (meta.get('license') or {}).get('spdx_id')

    # A Sparkle feed, when the project publishes one: an appcast asset on a recent release, else appcast.xml in the repo.
    feed = next((a['browser_download_url'] for x in first100[:5] for a in x.get('assets', [])
                 if re.fullmatch(r'appcast[\w.-]*\.xml', a.get('name', ''), re.I)), None)
    if not feed and gh(f'repos/{owner}/{repo}/contents/appcast.xml', accept_404=True):
        feed = f'https://raw.githubusercontent.com/{owner}/{repo}/{meta.get("default_branch", "main")}/appcast.xml'
    try:
        sp = sparkle(token, feed) if feed else None
    except (ET.ParseError, urllib.error.URLError):
        sp = None  # a broken feed is not evidence either way
    store = app_store(token, bundle_id(cask))
    shipped = shipped_json(token, owner, repo)

    facts = {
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
        'latest_release': fact(max(stable) if stable else None, rel_url, f'max published_at, {stable_note}'),
        'oldest_release_seen': fact(min(dates) if dates else None, rel_url, 'min published_at of the releases read'),
        # Only when every release was read; otherwise the oldest one seen is just a lower bound.
        'first_release': fact(min(dates) if dates and complete else None, rel_url, 'min published_at, all releases read'),
        'release_months_12': fact(len({d[:7] for d in stable} & LAST_12), rel_url, f'calendar months with a release, of the 12 complete months, {stable_note}'),
        'homepage_status': fact(status, homepage, 'HTTP status (HEAD, then GET)'),
    }
    if store:
        facts['app_store'] = fact({'version': store['version'], 'date': store['date'], 'price': store['price'], 'store_url': store['store_url']},
                                  store['url'], 'results[kind=mac-software]: version, currentVersionReleaseDate, price')
    if sp:
        facts['sparkle'] = fact({'version': sp['version'], 'date': sp['date']}, sp['url'], 'newest item: version, pubDate')
    if shipped:
        facts['shipped_json'] = fact({k: v for k, v in shipped.items() if k != 'url'}, shipped['url'], 'builder-supplied shipped.json',
                                     'self-reported by the builder; never changes a tier')

    return {
        'slug': token,
        'cask': token,
        'name': (cask.get('name') or [token])[0],
        'desc': cask.get('desc') or meta.get('description'),
        'homepage': homepage,
        'repo': f'{owner}/{repo}',
        'maker': {'login': owner, 'name': owner_meta.get('name'), 'x': owner_meta.get('twitter_username'), 'type': owner_meta.get('type')},
        'fetched_at': STAMP,
        'facts': facts,
    }


def series1_picks():
    return [p['slug'] for p in json.load(open(os.path.join(ROOT, 'data', 'series1.json')))['picks']]


def card_age(token):
    """fetched_at of the card on disk ('' when there is none), so the oldest cards sort first."""
    try:
        with open(os.path.join(OUT, f'{token}.json')) as f:
            return json.load(f).get('fetched_at') or ''
    except (OSError, ValueError):
        return ''


def series1_tokens():
    """Every Series 1 candidate: the picks first, then the rest, oldest card first.
    A full run needs about 1,000 GitHub calls, the hourly limit of the Actions token, so the picks always
    refresh and whatever one run cannot reach is the most recently refreshed card."""
    rows = json.load(open(os.path.join(ROOT, 'research', 'data', 'series1-candidates.json')))
    tokens = [r['token'] for r in rows if r['small_builder'] and r['alive_180d'] and r['open_source_license'] and not r['archived']]
    picks = series1_picks()
    return picks + sorted((t for t in tokens if t not in picks), key=card_age)


PICKS = set()
SKIPPED = 'skipped: GitHub rate limit'
# A card needs up to about 8 GitHub calls and 6 run at once: below this many calls left, other cards wait for the next run.
RESERVE = 60


def github_calls_left():
    """Core GitHub API calls left this hour (reading the limit costs none), or None when unknown."""
    r = subprocess.run(['gh', 'api', 'rate_limit', '--jq', '.resources.core.remaining'], capture_output=True, text=True)
    try:
        return int(r.stdout.strip())
    except ValueError:
        return None


def run(token):
    if token not in PICKS:
        left = github_calls_left()
        if left is not None and left < RESERVE:
            return token, None, SKIPPED  # keeps its file; it sorts first next run
    try:
        card = refresh(token)
    except Exception as e:  # one broken app must not stop the batch; it is reported and keeps its old file
        return token, None, f'{type(e).__name__}: {e}'[:200]
    with open(os.path.join(OUT, f'{token}.json'), 'w') as f:
        json.dump(card, f, indent=1)
    return token, card, None


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    tokens = series1_tokens() if sys.argv[1:] == ['--series1'] else sys.argv[1:]
    PICKS.update(series1_picks() if sys.argv[1:] == ['--series1'] else tokens)
    failed, skipped = [], []
    with ThreadPoolExecutor(6) as ex:
        for token, card, err in ex.map(run, tokens):
            if err == SKIPPED:
                skipped.append(token)
                continue
            if err:
                failed.append(token)
                print(f'{token} FAILED {err}', flush=True)
                continue
            f = card['facts']
            extra = ' '.join(k for k in ('app_store', 'sparkle', 'shipped_json') if k in f)
            print(token, f['installs_365d']['value'], f['release_downloads']['value'], f['latest_release']['value'], f['homepage_status']['value'], extra, flush=True)
    print(f'done: {len(tokens) - len(failed) - len(skipped)} written, {len(failed)} failed {failed}')
    if skipped:
        print(f'{len(skipped)} left for the next run (GitHub rate limit; they keep their file and go first next time): {skipped}')
    sys.exit(1 if failed else 0)
