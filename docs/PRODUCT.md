# Product Intent & Feature Map (`PRODUCT.md`)
> **1-Line Summary:** Vault-wide tag management modal for mass tag selection, deletion, renaming, and usage frequency filtering.

## 1. Core Vision & User Experience Intent
* **What This App Does (Plain English):** Provides an interactive modal to manage thousands of tags across an entire Obsidian vault with a slider to isolate orphan tags or heavily-used tags for bulk refactoring.
* **How It Must Feel to Use:** Lightweight, instant, and safe with explicit confirmation before bulk note edits.

## 2. Active Features (Do Not Break)

### [FEATURE: Frequency-Slider-Tag-Filter] | Aliases: orphan tag finder, tag count filter, slider selector
> **1-Line Summary:** Slider widget allowing real-time filtering of tags by usage count across the vault.
* **Code Anchors (Grep Targets):**
  * `main.js` -> `renderSliderFilter`

### [FEATURE: Bulk-Tag-Renamer-And-Deleter] | Aliases: batch rename tags, mass delete tags, refactor tags
> **1-Line Summary:** Safely renames or deletes tags across notes matching user selection.
* **Code Anchors (Grep Targets):**
  * `main.js` -> `renameTagAcrossVault`, `deleteTagsBatch`

## 3. Planned Features & App-Merge Wishlist

### [WISHLIST: Nested-Tag-Hierarchy-Tree] | Aliases: subtag tree, tag merger
> **1-Line Summary:** Visual tree view of nested tags (e.g. `#work/project/task`) with drag-and-drop hierarchy merging.
