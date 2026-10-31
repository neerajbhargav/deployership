#!/usr/bin/env python3
"""Research probe (not app code). This is what Aside ran on Neeraj's Mac on 2026-10-30 to prove
the matching works. Result on his Mac: 41 third-party apps, 28 matched to Homebrew casks by
.app name, 5 detected as Mac App Store (via _MASReceipt), 8 unmatched indie apps / web wrappers.
Found: Feather last GitHub release 565 days ago; Muse cask disabled by Homebrew on 2026-10-01
(reason: requires a signed download URL, NOT abandonment -> show facts, never verdicts).

Usage: python3 scan_probe.py  (needs cask.json + cask90.json from formulae.brew.sh in cwd)
"""
import os, json, plistlib, glob

apps = []
for base in ['/Applications', os.path.expanduser('~/Applications')]:
    for p in glob.glob(base + '/*.app') + glob.glob(base + '/*/*.app'):
        try:
            info = plistlib.load(open(p + '/Contents/Info.plist', 'rb'))
        except Exception:
            info = {}
        bid = info.get('CFBundleIdentifier', '')
        apps.append(dict(
            name=os.path.basename(p), bid=bid,
            ver=info.get('CFBundleShortVersionString', ''),
            sparkle_feed=info.get('SUFeedURL'),               # indie apps: release RSS
            category=info.get('LSApplicationCategoryType'),
            mas=os.path.exists(p + '/Contents/_MASReceipt/receipt'),
            apple=bid.startswith('com.apple.')))

casks = json.load(open('cask.json'))            # https://formulae.brew.sh/api/cask.json
byapp = {}
for c in casks:
    for a in c.get('artifacts', []):
        if isinstance(a, dict) and 'app' in a:
            for x in a['app']:
                if isinstance(x, str):             # some entries are {target: ...} dicts
                    byapp.setdefault(x.lower(), c)

an = json.load(open('cask90.json'))             # /api/analytics/cask-install/90d.json
inst = {i['cask']: int(i['count'].replace(',', '')) for i in an.get('items', [])}

out = []
for a in apps:
    if a['apple']:
        continue
    c = byapp.get(a['name'].lower())
    a.update(cask=c['token'] if c else None,
             homepage=c.get('homepage') if c else None,
             disabled=bool(c and c.get('disabled')),
             disable_reason=c.get('disable_reason') if c else None,
             installs90=inst.get(c['token']) if c else None,
             github_release='github.com' in (c.get('url', '') if c else ''))
    out.append(a)

json.dump(out, open('myapps.json', 'w'), indent=1)
print('third-party', len(out), 'cask-matched', sum(bool(x['cask']) for x in out),
      'MAS', sum(x['mas'] for x in out))
# Next steps used in the probe:
#   GitHub: GET repos/{o}/{r}/releases/latest -> published_at
#   MAS:    GET https://itunes.apple.com/lookup?bundleId=<bid>&entity=macSoftware -> currentVersionReleaseDate
