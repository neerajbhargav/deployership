"""Check the download rule on real release asset names (gh api, 2026-10-31). Run: python3 reference/test_downloads.py"""
from downloads import cask_ext, counts

CASES = {
    # Handy: the cask installs a .dmg. latest.json (Tauri updater manifest) once inflated the total by 4.5M.
    "https://github.com/cjpais/Handy/releases/download/v0.9.8/Handy_0.9.8_aarch64.dmg": {
        "Handy_0.9.8_aarch64.dmg": True,
        "Handy_0.9.8_arm64-setup.exe": True,
        "Handy_0.9.8_arm64_en-US.msi": True,
        "Handy_0.9.8_amd64.deb": True,
        "Handy-0.9.8-1.aarch64.rpm": True,
        "Handy_0.9.8_aarch64.AppImage": True,
        "latest.json": False,
        "Handy_aarch64.app.tar.gz": False,
        "Handy-0.9.8-1.aarch64.rpm.sig": False,
        "handy_0.7.5_arm64_portable.zip": False,
    },
    # Maccy ships only a zipped app, which is what the cask installs.
    "https://github.com/p0deje/Maccy/releases/download/2.8.0/Maccy.app.zip": {
        "Maccy.app.zip": True,
    },
    # CodexBar: the app zip counts; debug symbols, checksums, the Linux CLI and the appcast do not.
    "https://github.com/steipete/CodexBar/releases/download/v0.83.0/CodexBar-macos-universal-0.83.0.zip": {
        "CodexBar-macos-universal-0.83.0.zip": True,
        "CodexBar-0.80.0.zip": True,
        "CodexBar-macos-universal-0.83.0.dSYM.zip": False,
        "CodexBar-macos-universal-0.83.0.dSYM.zip.sha256": False,
        "CodexBarCLI-v0.83.0-linux-aarch64.tar.gz": False,
        "SHA256SUMS": False,
        "appcast.xml": False,
        "RELEASE-NOTES.md": False,
    },
    "https://github.com/exelban/stats/releases/download/v3.0.23/Stats.dmg": {
        "Stats.dmg": True,
        "Checksum Pro.dmg": True,
        "checksums.txt": False,
    },
}

if __name__ == "__main__":
    assert cask_ext("https://x/Maccy.app.zip") == ".app.zip"
    assert cask_ext("https://x/CodexBar-macos-universal-0.83.0.zip") == ".zip"
    assert cask_ext("https://x/App-1.2.tar.gz") == ".tar.gz"
    for url, assets in CASES.items():
        ext = cask_ext(url)
        for name, want in assets.items():
            assert counts(name, ext) is want, f"{name} with cask {ext}: expected {want}"
    print("ok", sum(len(a) for a in CASES.values()), "asset names")
