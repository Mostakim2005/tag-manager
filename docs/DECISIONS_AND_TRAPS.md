# Architectural Decisions, Waivers & Landmines (`DECISIONS_AND_TRAPS.md`)
Architectural decisions and tag mutation landmines for `Tag Manager`. *(1-line trap pointers live in root `AGENTS.md`; implementation anchors live in `docs/ARCHITECTURE.md`.)*

## 1. Architectural Decisions

### Single-File CommonJS Zero-Build Plugin
* **Decision Maker:** Human
* **Chosen:** Maintain `main.js` + `styles.css` as a standalone zero-build CommonJS Obsidian plugin without bundler complexity.

## 2. Engineering Traps

### Partial Tag Substring Replacement & Code Blocks
* **Strict Rule:** Never perform plain substring replacement on tags; renaming `#tag` must never corrupt `#tag-extra` or `#tag/subtag` or mutate tags inside fenced/inline code blocks. Always use `TAG_WORD_BOUNDARY_REGEX` inside `transformInlineBody`.
* **Code Anchors:** `main.js :: TAG_WORD_BOUNDARY_REGEX`, `main.js :: transformInlineBody`, `main.js :: mutateTagsInFile`
