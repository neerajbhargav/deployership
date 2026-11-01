#!/usr/bin/env python3
"""Research tool: tier distribution on the Series 1 candidates under the current rules and the alternatives (CARD-SYSTEM.md).

(a) Holo = Foil AND (installs 365d >= 10,000 OR app release downloads >= 1,000,000)
(b) Holo = Foil AND installs 365d >= 10,000 (downloads dropped)
(c) the review-2 proposal in CARD-SYSTEM.md (maintenance, adoption and openness kept apart)
Assumes every candidate passes Common: the homepage check is not run here. No staff picks yet.
Run: python3 reference/tier_split.py
"""
import json, os, datetime as dt
from collections import Counter

HERE = os.path.dirname(os.path.abspath(__file__))
rows = json.load(open(os.path.join(HERE, '..', 'research', 'data', 'series1-candidates.json')))
picks = [r for r in rows if r['small_builder'] and r['alive_180d'] and r['open_source_license'] and not r['archived']]
now = dt.datetime.utcnow()
TIERS = ['Common', 'Foil', 'Holo', 'Gold', 'Secret rare']


def days_ago(d):
    return (now - dt.datetime.strptime(d, '%Y-%m-%d')).days


def tier(r, downloads_key):
    foil = r.get('oldest_release_seen') and days_ago(r['oldest_release_seen']) >= 180 and r['days_since_release'] <= 90
    if not foil:
        return 'Common'
    if not (r['installs_365d'] >= 10_000 or (downloads_key and (r.get(downloads_key) or 0) >= 1_000_000)):
        return 'Foil'
    if r.get('release_months_12', 0) < 10:
        return 'Holo'
    return 'Secret rare' if r['open_source_license'] and r['installs_365d'] >= 50_000 else 'Gold'


def proposed(r):
    """Review-2 proposal (CARD-SYSTEM.md): separate maintenance, adoption and openness; no release cadence."""
    first = r.get('oldest_release_seen')  # a lower bound when releases were paged out, so Gold may be understated
    maintained = (r['days_since_release'] is not None and r['days_since_release'] <= 365) or (r.get('pushed_at') and days_ago(r['pushed_at']) <= 365)
    if not (first and days_ago(first) >= 180 and maintained):
        return 'Common'
    if r['installs_365d'] < 10_000:
        return 'Foil'
    if not (days_ago(first) >= 730 and r['installs_365d'] >= 25_000):
        return 'Holo'
    return 'Secret rare' if r['open_source_license'] and r['installs_365d'] >= 50_000 else 'Gold'


rules = [('(a) corrected downloads', lambda r: tier(r, 'app_downloads_first100')), ('(b) installs only', lambda r: tier(r, None)),
         ('(c) review-2 proposal', proposed), ('(old) all-asset downloads', lambda r: tier(r, 'all_asset_downloads_first100'))]
for label, rule in rules:
    c = Counter(rule(r) for r in picks)
    print(f"{label:28} " + "  ".join(f"{t} {c[t]} ({c[t] / len(picks):.0%})" for t in TIERS))
print(f"n = {len(picks)} candidates; target pyramid 45/30/15/8/2%")
