# Architectural Decisions, Pivots & Landmines (`DECISIONS_AND_TRAPS.md`)
> **1-Line Summary:** Architectural decisions and tag mutation landmines for Tag Manager.

## 1. Architectural Decisions & Pivot History

### [DECISION: Single-File-CommonJS-Zero-Build] | Aliases: no build pipeline, lightweight plugin
> **1-Line Summary:** Maintained as a clean standalone JavaScript plugin without build complexity.
* **Decision Maker:** `[DECIDED BY: HUMAN]`

## 2. Do-Not-Touch Engineering Landmines (Traps)

### [TRAP: Partial-Tag-Substring-Replacement] | Aliases: tag prefix corruption, nested tag collision
> **1-Line Summary:** Renaming `#tag` must never accidentally corrupt `#tag-extra` or `#tag/subtag`.
* **Strict Rule:** **NEVER** perform string replacement on tags without word-boundary or slash-boundary assertions.
* **Protected Code Anchors (Grep Targets):**
  * `main.js` -> `TAG_WORD_BOUNDARY_REGEX`
