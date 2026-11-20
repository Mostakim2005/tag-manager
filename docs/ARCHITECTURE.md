# System Architecture (`ARCHITECTURE.md`)
> **1-Line Summary:** Lightweight single-file Obsidian plugin executing atomic vault-wide tag refactoring.

## 1. High-Level Visual System Map

```mermaid
flowchart TB
    %% Color Definitions (Obsidian & GitHub compatible)
    classDef startNode fill:#1d4ed8,stroke:#1e3a8a,color:#ffffff
    classDef processNode fill:#0f766e,stroke:#115e59,color:#ffffff
    classDef outputNode fill:#15803d,stroke:#14532d,color:#ffffff

    Trigger([User triggers Tag Manager]):::startNode --> Scanner[Vault Tag Scanner & Frequency Indexer]:::processNode
    Scanner --> Modal[Interactive Tag Manager Modal]:::processNode
    Modal -->|User applies filter / action| Refactor[Vault Refactoring Engine]:::processNode
    Refactor -->|updates tags in note body & frontmatter| VaultNotes[(Vault Markdown Notes)]:::outputNode

    subgraph Legend["Legend (Color Guide)"]
        L1([Blue = Command Trigger]):::startNode
        L2[Teal = Modal & Refactor Controller]:::processNode
        L3[(Green = Vault Markdown Files)]:::outputNode
    end
```

## 2. Tech Stack & Why We Chose It

| Layer | Tool / Library | Plain-English Reason Why |
| --- | --- | --- |
| Host / UI | Obsidian Plugin Modal API | Pure native modal without heavy external bundle overhead. |
| Logic | Pure CommonJS | Direct zero-build plugin deliverable. |

## 3. Core Subsystems & Engineering Tricks

### [SUBSYSTEM: Vault-Tag-Indexer-And-Mutator] | Aliases: tag scanner, note rewriter
> **1-Line Summary:** Scans vault metadata cache and modifies matched files safely using atomic app vault methods.
* **Code Anchors (Grep Targets):**
  * `main.js` -> `renameTagInFile`

## 4. Recipes: How to Add New Things Safely
* **To add a new tag sorting filter:**
  1. Add comparator in `main.js` -> `sortTagList`.
