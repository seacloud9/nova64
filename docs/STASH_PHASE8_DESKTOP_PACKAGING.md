# Stashed work — Phase 8: Electron desktop packaging

**Stash ref:** `stash@{0}`
**Message:** `WIP Phase 8: Electron desktop packaging (electron-builder + staged extraResources)`
**Stashed on branch:** `feat/touch-controls-and-godot-parity`
**Base commit:** `f4d947fd` — _chore: wire the new scripts and document the host parity rules_
**Date stashed:** 2026-11-15

> This file is intentionally **untracked** — it is a working note, not branch
> content. It was written *after* the stash, so it is not inside the stash.

## Restore

```bash
git stash apply stash@{0}     # keep the stash entry (safer)
git stash pop                 # restore and drop the entry
git stash show -p stash@{0}   # review the tracked diff first
```

`apply`/`pop` restores both the tracked edits and the 4 new files.

---

## What this work does

Makes the Electron app in `apps/desktop` **packageable into real installers**.
The app was originally written to run *in place inside the repo*: it serves the
OS web build, the `workspace-core` / `agent-core` / `ai-providers` ESM trees and
Monaco from repo-relative paths. Once packaged, the app is relocated out of the
repo and every one of those paths breaks.

The fix is a **stage-then-bundle** approach:

1. `scripts/build-desktop.mjs` stages each needed tree into
   `apps/desktop/build/{os,lib,agent,ai,monaco}`.
2. `electron-builder.yml` copies those into `resources/` as `extraResources`.
3. The main process reads them from `process.resourcesPath` when
   `app.isPackaged`, instead of walking up to the repo root.

Net effect: the bundle never depends on `node_modules` being present, so the two
`@nova64/*` workspace packages stay `devDependencies` and no production
dependency tree has to be collected.

## Files in the stash (9)

### Modified (5)

| File | Change |
|---|---|
| `apps/desktop/src/main/constants.js` | Core of the change. Adds `IS_PACKAGED` / `RES_DIR`, repoints `OS_ROOT` and the `lib` / `agent` / `monaco` entries of `APP_ROOTS` at `process.resourcesPath` when packaged, and adds the new `pkgSpecifier()` export. |
| `apps/desktop/src/main/ai-service.js` | Routes its two dynamic `import()`s of `@nova64/ai-providers` and `@nova64/agent-core` through `pkgSpecifier()`. |
| `apps/desktop/src/main/agent-tool-service.js` | Same `pkgSpecifier()` treatment for its `@nova64/agent-core` import. |
| `apps/desktop/package.json` | `version` `0.0.0` → `0.5.3`; adds `homepage` + `author` (electron-builder requires them); adds `dist` script; **moves the two `@nova64/*` workspace deps from `dependencies` to `devDependencies`** (deliberate — see above); adds `electron-builder ^25.1.8`. |
| `pnpm-lock.yaml` | +1820 lines — the `electron-builder` dependency tree. |

### New / untracked (4)

| File | Purpose |
|---|---|
| `apps/desktop/electron-builder.yml` | Packaging config. `asar: false` (the app serves its own source over `nova64-app://` via `net.fetch(file://)` and dynamic-imports the staged ESM trees, so an unpacked tree is most reliable). Targets: Windows NSIS + zip, Linux AppImage + deb. Sets `signAndEditExecutable: false` so a portable zip can be produced from a Linux/WSL host without Wine. |
| `scripts/build-desktop.mjs` | The staging + packaging driver. Flags: `--platform win|linux`, `--dir` (unpacked only, fast), `--out <dir>`. Cross-compiling is deliberately *not* attempted — run it on the host whose artifacts you want. |
| `scripts/gen-desktop-icon.mjs` | Generates the app icon. |
| `apps/desktop/build-resources/icon.png` | The 168 KB icon asset electron-builder consumes. |

## Deliberately NOT stashed

Left in the working tree on purpose:

| Path | Size | Why |
|---|---|---|
| `apps/desktop/dist-electron/` | **1.9 GB** | Build output from a packaging run. Not gitignored — see the warning below. |
| `promo-captures/` | 39 MB | Captured promo media, unrelated to packaging. |
| `nova64-godot/gdextension/third_party/quickjs` | — | Shows as `M` but the submodule pointer is unchanged (still `c707cf5`). The dirt is untracked `*.os` object files (`dtoa.os`, `libregexp.os`, `libunicode.os`, `quickjs.os`) from the mingw build. Build artifacts, nothing to save. |

### ⚠️ Follow-up worth doing

`apps/desktop/dist-electron/` is **1.9 GB and not gitignored**, and
`electron-builder.yml` sets it as the output dir. A stray `git add -A` or
`git stash -u` would try to swallow it. Recommend adding to `.gitignore`:

```
apps/desktop/dist-electron/
apps/desktop/build/
nova64-godot/gdextension/third_party/quickjs/*.os
```

## State of `main`

Unrelated to this stash, but done in the same session: local `main` was
fast-forwarded from `396f41f2` to `1494831c` (_Update bloom regression coverage
and sync shipped runtime sources_), 140 commits. It was 0 ahead, so the
fast-forward was clean. This branch has **not** been rebased onto it.
