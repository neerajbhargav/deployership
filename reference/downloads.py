"""Which GitHub release assets count as downloads of the app. Used by build_series1_candidates.py.

Count installers, plus whatever file type the app's Homebrew cask installs (Maccy ships only Maccy.app.zip).
Never count updater manifests, signatures, checksums, debug symbols, or archives the cask does not install.
These counts still include auto-updates when an updater fetches the same file (Sparkle does for Maccy).
"""
import re
from urllib.parse import urlparse

INSTALLERS = (".dmg", ".pkg", ".exe", ".msi", ".deb", ".rpm", ".appimage")
NEVER = (".json", ".xml", ".yml", ".yaml", ".sig", ".asc", ".blockmap", ".delta", ".sha256", ".sha512", ".md5", ".txt", ".md")
COMPOUND = (".app.zip", ".app.tar.gz", ".tar.gz", ".tar.xz", ".tar.bz2")


def cask_ext(url):
    """File type the cask downloads, e.g. '.dmg', '.app.zip', '.zip', '.tar.gz'."""
    name = urlparse(url).path.rsplit("/", 1)[-1].lower()
    for ext in COMPOUND:
        if name.endswith(ext):
            return ext
    dot = name.rfind(".")
    return name[dot:] if dot > 0 else ""


def counts(asset_name, installs_ext):
    n = asset_name.lower()
    if n.endswith(NEVER) or "dsym" in n or re.fullmatch(r"(sha\d*sums|checksums?)(\.\w+)?", n):
        return False
    return n.endswith(INSTALLERS) or (bool(installs_ext) and n.endswith(installs_ext))
