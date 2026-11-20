# Project Operating Instructions (`AGENTS.md`)
> **Notice:** This project inherits user persona, confirmation gates, visual standards, and documentation blueprints from the global master `AGENTS.md`. Do not duplicate those rules here.

## 1. Project Tech Stack & Environment
* **Runtime / Language:** JavaScript (ES2022 / CommonJS), Obsidian API
* **Framework / Host:** Obsidian Plugin API (`obsidian`)
* **Target OS / Build Output:** Desktop & Mobile (`main.js`, `manifest.json`)

## 2. Mandatory Verification & Build Commands
* **Syntax / Lint Check:** `node --check main.js`

## 3. Repository Directory Structure & Conventions
* `main.js` - Standalone single-file Obsidian plugin deliverable.
* `docs/` - Core Markdown documentation suite (`PRODUCT.md`, `ARCHITECTURE.md`, `DECISIONS_AND_TRAPS.md`, `VISUAL_LOG.md`).

## 4. Critical Trap Pointers (1-Line Warnings Only)
* **TRAP 1:** Never rename a tag using plain substring search; always assert hashtag word boundaries — see `docs/DECISIONS_AND_TRAPS.md` -> `[TRAP: Partial-Tag-Substring-Replacement]`.
