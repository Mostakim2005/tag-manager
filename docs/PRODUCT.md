# Product Intent & Feature Map (`PRODUCT.md`)
Permanent source of truth for `Tag Manager`, a vault-wide Obsidian tag management view for mass tag selection, deletion, renaming, merging, and usage frequency filtering. *(Implementation code anchors live in `docs/ARCHITECTURE.md`.)*

## 1. Core Vision & User Experience Intent
* **What This App Does:** Provides a dedicated `TagManagerView` sidebar/tab to inspect and manage thousands of tags across an Obsidian vault, with a slider to isolate orphan or heavily used tags for bulk refactoring.
* **How It Must Feel to Use:** Lightweight, instant, and safe with explicit confirmation modals before bulk note edits.

## 2. Active Features (Do Not Break)

### Frequency Slider Tag Filter & Sorting
* **User Intention:** Real-time filtering of vault tags by usage frequency and sorting (`sortTagList`).
* **Code Anchors:** `main.js :: TagManagerView`, `main.js :: renderSliderFilter`, `main.js :: sortTagList`

### Bulk Tag Rename, Merge & Delete
* **User Intention:** Safely rename, merge multiple selected tags into one target, or delete selected tags across frontmatter and note bodies with confirmation (`ConfirmActionModal`, `RenameTagModal`, `MergeTagsModal`).
* **Code Anchors:** `main.js :: renameTagAcrossVault`, `main.js :: mergeTagsBatch`, `main.js :: deleteTagsBatch`, `main.js :: mutateTagsInFile`

## 3. Planned Features & Wishlist

### Nested Tag Hierarchy Tree
* **User Intention:** Visual tree view of nested tags (e.g. `#work/project/task`) with drag-and-drop hierarchy merging.
