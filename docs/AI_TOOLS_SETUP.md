# `~/ai-tools/` — what's in it and how to reproduce it on macOS

Captured 2026-11-15 from the Windows + WSL2 (Ubuntu, user `seacloud9`) machine.
On that host the directory is `/home/seacloud9/ai-tools` — i.e. `~/ai-tools`
**inside WSL**, not anywhere on the Windows `C:` drive.

## What this directory is for

`~/ai-tools/` is a home for **AI agent tooling and heavy package stores that must
sit on a native Linux/macOS filesystem**. On the Windows host, anything under
`/mnt/c` is a Windows-mounted (DrvFs) path, which is slow and breaks `rename()`
during package installs. Keeping these trees in the Linux home avoids that.

That motivation is **Windows-specific**. On macOS the whole filesystem is native,
so only part of this directory is worth recreating — see
[What to skip on macOS](#what-to-skip-on-macos).

## Inventory

| Path | Size | What it is |
|---|---:|---|
| `Pipfile` / `Pipfile.lock` | 144 KB | The pipenv project that declares the real tooling: `mempalace = "*"` on Python 3.12.3. **This is the authoritative install.** |
| `mempalace/` | — | A *standalone* `python3 -m venv` with `mempalace 3.4.0`. Not used by the MCP server — see the [version gotcha](#gotcha-two-mempalace-installs-at-different-versions). |
| `spark-pnpm-store/` | 383 MB | pnpm **virtual store** for the `exp/spark` project. WSL-only workaround. |
| `spark-node_modules/` | 204 MB | A relocated `node_modules/.pnpm` tree for the same project. WSL-only workaround. |

The pipenv-managed virtualenv itself lives **outside** this directory, at
`~/.local/share/virtualenvs/ai-tools-W9IG33EG/` (the hash suffix is derived from
the project path, so it will differ on your Mac — that's fine and expected).

### Not tooling, but related: `~/.mempalace/`

MemPalace's **data** (520 MB) lives separately in `~/.mempalace/`:

```
config.json                  identity.txt
hallways.json                known_entities.json
knowledge_graph.sqlite3      (+ -shm / -wal)
palace/                      locks/  wal/
palace.pre-rebuild-20260519-180505/
```

This is accumulated memory, not installed software. A fresh Mac install creates
an empty one. To carry the existing memory over, copy `~/.mempalace/` across
**with MemPalace not running** (the SQLite WAL files must be quiesced); otherwise
just let it start clean.

---

## The only thing actually wired into Claude Code

MemPalace is registered as an MCP server in `~/.claude.json`. On the Windows host
it shells into WSL:

```json
"mempalace": {
  "type": "stdio",
  "command": "wsl",
  "args": ["bash", "-c", "cd ~/ai-tools && pipenv run python -m mempalace.mcp_server"]
}
```

Note it runs `pipenv run` **from `~/ai-tools`** — the Pipfile environment, not the
`mempalace/` venv.

On macOS, drop the `wsl` wrapper entirely:

```json
"mempalace": {
  "type": "stdio",
  "command": "bash",
  "args": ["-lc", "cd ~/ai-tools && pipenv run python -m mempalace.mcp_server"]
}
```

---

## macOS install

### 1. Prerequisites

```bash
# Homebrew, if not already present
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

brew install python@3.12 pipx
pipx ensurepath          # then restart your shell
pipx install pipenv
```

Versions on the reference host, for parity:

| Tool | Version |
|---|---|
| Python | 3.12.3 (`python_full_version` is pinned in the Pipfile) |
| pipenv | 2026.0.3 |
| Node | v20.18.1 (via nvm; `default -> 20`) |
| pnpm | 10.19.0 |

### 2. Recreate `~/ai-tools` and install MemPalace

```bash
mkdir -p ~/ai-tools && cd ~/ai-tools
```

Copy `Pipfile` and `Pipfile.lock` over from the Windows host — in WSL they are at
`~/ai-tools/Pipfile*`. Then:

```bash
cd ~/ai-tools
pipenv sync            # exact locked versions; use `pipenv install` to re-resolve
```

If Homebrew's Python isn't picked up automatically, point pipenv at it:

```bash
pipenv --python "$(brew --prefix python@3.12)/bin/python3.12"
```

> The Pipfile pins `python_full_version = "3.12.3"`. Homebrew may ship a later
> 3.12.x patch, which makes `pipenv sync` complain. Either relax that line to
> `python_version = "3.12"`, or pass `--python` as above.

### 3. Verify

```bash
cd ~/ai-tools
pipenv run python -c "import mempalace; print(mempalace.__version__)"
pipenv run python -m mempalace.mcp_server --help     # should start/describe cleanly
```

### 4. Register the MCP server

```bash
claude mcp add mempalace -- bash -lc 'cd ~/ai-tools && pipenv run python -m mempalace.mcp_server'
```

Then confirm with `/mcp` inside Claude Code, or call `mempalace_status`.

### 5. Node toolchain (only if you also build the JS projects)

```bash
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash
nvm install 20 && nvm alias default 20
npm i -g pnpm@10.19.0
```

---

## What to skip on macOS

**`spark-pnpm-store/` and `spark-node_modules/` — do not recreate these.**

They exist purely because the `exp/spark` repo lives on `/mnt/c` under WSL. From
that repo's `package.json`:

```jsonc
"deps:install":  "rm -rf node_modules ~/ai-tools/spark-pnpm-store && pnpm install --virtual-store-dir ~/ai-tools/spark-pnpm-store",
"deps:link-wsl": "pnpm install --virtual-store-dir ~/ai-tools/spark-pnpm-store --offline"
```

and its `AGENTS.md`:

> On `/mnt/c`, use `pnpm run deps:install`; it installs with pnpm's virtual store
> under `~/ai-tools/spark-pnpm-store` to avoid rename permission errors on
> Windows-mounted filesystems.

That repo's `.npmrc` carries matching defensive settings
(`package-import-method=copy`, `child-concurrency=1`, `network-concurrency=1`),
which also exist to survive DrvFs.

On macOS a plain `pnpm install` is correct and faster. Leave the
`--virtual-store-dir` flags alone in the repo (they're needed by the Windows
host); just don't invoke `deps:install` on the Mac — run `pnpm install` directly.

---

## Gotchas

### Gotcha: two MemPalace installs at different versions

The directory contains **two** environments with **different** MemPalace versions:

| Environment | Version | Used by MCP? |
|---|---|---|
| pipenv venv (`~/.local/share/virtualenvs/ai-tools-W9IG33EG`) | **3.3.5** | ✅ yes |
| `~/ai-tools/mempalace/` standalone venv | **3.4.0** | ❌ no |

The standalone `mempalace/` venv is newer but **dead weight** — nothing points at
it. Only the pipenv environment is live. On macOS, create just the pipenv one and
skip `mempalace/` entirely. (Worth deciding on the Windows host too: either
upgrade the pipenv env to 3.4.0, or delete the stray venv.)

### Gotcha: MemPalace writes require `agent_name`

`diary_write`, `kg_add` and `add_drawer` **require** an `agent_name` argument. If
you omit it, the server returns a misleading `-32000 Internal tool error` that
looks like data corruption but isn't. Reads don't need it. Pass `"claude"`.

### Gotcha: `pipenv run` needs a login shell

The macOS MCP command above uses `bash -lc` so that `pipx`'s `~/.local/bin` is on
`PATH`. With a non-login shell, `pipenv` often won't be found and the MCP server
fails to start with an unhelpful error.

---

## Summary for a Mac

Three steps, really:

1. `brew install python@3.12 pipx` → `pipx install pipenv`
2. Copy `Pipfile` + `Pipfile.lock` into `~/ai-tools`, run `pipenv sync`
3. `claude mcp add mempalace -- bash -lc 'cd ~/ai-tools && pipenv run python -m mempalace.mcp_server'`

Optionally copy `~/.mempalace/` to carry existing memory over. Ignore everything
`spark-*`.
