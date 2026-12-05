# Project Operating Instructions (`AGENTS.md`)
> **Scope:** Repo-specific facts only (inherits universal workflow from global `AGENTS.md` — never duplicate it here).

## 1. Run & Recover (Quickstart for Humans & Low-Quota Models)
* **Plugin Entry:** Standalone zero-build Obsidian plugin (`main.js`, `manifest.json`, `styles.css`)
* **Syntax Check:** `node --check main.js`
* **If Broken:** Run `node --check main.js` and `python scripts/validate-repo.py`; check Section 5 traps and `docs/DECISIONS_AND_TRAPS.md` before changing code.

## 2. Repository Identity & Stack
* **Project Name:** Tag Manager (`tag-manager`)
* **Verification Mode:** `[GitHub-First (Remote Configured)]` — `https://github.com/Mostakim2005/tag-manager`, authoritative runner `.github/workflows/ci.yml`
* **Runtime / Language:** JavaScript (ES2022 / CommonJS, zero-build) + CSS (`styles.css`)
* **Framework / Host:** Obsidian Plugin API (`obsidian` `ItemView`, `Modal`, `processFrontMatter`, `vault.process`)
* **Target OS / Build Output:** Desktop & Mobile (`main.js`, `manifest.json`, `styles.css`)
* **Shared Libraries & Local Ports:** None (in-process Obsidian plugin)
* **Integrates With:** Obsidian vault tags, YAML frontmatter, and `metadataCache`

## 3. Verification & Build Commands
* **Syntax / Lint Check:** `node --check main.js`
* **Structure & Hygiene:** `python scripts/validate-repo.py`

## 4. Repository Layout
* `main.js` — Standalone single-file Obsidian plugin (`TagManagerView`, `RenameTagModal`, `MergeTagsModal`, `ConfirmActionModal`, `mutateTagsInFile`, `transformInlineBody`)
* `manifest.json` & `styles.css` — Obsidian plugin manifest and UI stylesheet
* `scripts/` — `validate-repo.py` and `report-ci-failure.py` (shared Agents Framework CI helpers)
* `docs/` — `PRODUCT.md` (Intent), `DECISIONS_AND_TRAPS.md` (Choices & Traps), `ARCHITECTURE.md` (Execution), `VISUAL_LOG.md`

## 5. Critical Trap Warnings (1-Line Pointers)
*(Full rationale and `file :: symbol` anchors live in `docs/DECISIONS_AND_TRAPS.md`.)*
* **Tag Word-Boundary & Code-Fence Guard:** Never rename or delete tags with plain substring replacement; always use `TAG_WORD_BOUNDARY_REGEX` and `transformInlineBody` so `#tag-extra`, `#tag/subtag`, and code blocks stay intact.
