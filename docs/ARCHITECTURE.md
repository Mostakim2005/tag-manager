# System Architecture (`ARCHITECTURE.md`)
Lightweight single-file Obsidian plugin executing atomic vault-wide tag refactoring across YAML frontmatter and Markdown bodies. *(Verification commands live in root `AGENTS.md`.)*

## 1. High-Level System Map

```mermaid
flowchart TB
    classDef startNode fill:#1d4ed8,stroke:#1e3a8a,color:#ffffff
    classDef processNode fill:#0f766e,stroke:#115e59,color:#ffffff
    classDef outputNode fill:#15803d,stroke:#14532d,color:#ffffff

    Trigger([User opens Tag Manager]):::startNode --> Scanner[Vault Tag Scanner & Frequency Indexer]:::processNode
    Scanner --> Modal[TagManagerView & Modals]:::processNode
    Modal -->|User applies filter / action| Refactor["mutateTagsInFile (Frontmatter + transformInlineBody)"]:::processNode
    Refactor -->|updates tags safely| VaultNotes[(Vault Markdown Notes)]:::outputNode

    subgraph Legend["Legend (Color Guide)"]
        L1([Blue = Command / View Trigger]):::startNode
        L2[Teal = View, Modals & Refactor Engine]:::processNode
        L3[(Green = Vault Markdown Files)]:::outputNode
    end
```

## 2. Tech Stack & Why We Chose It

| Layer | Tool / Library | Plain-English Reason Why |
| --- | --- | --- |
| Host / UI | Obsidian `ItemView` & `Modal` API + `styles.css` | Native sidebar/tab workstation without external bundle overhead. |
| Logic | Pure CommonJS (`main.js`) | Direct zero-build plugin deliverable. |

## 3. Core Subsystems

### Vault Tag Indexer & Mutator
* **Overview:** Scans vault metadata cache (`getAllTags`, `getFilesWithTag`) and modifies matched files safely using `app.fileManager.processFrontMatter` plus fenced/inline-code-aware `transformInlineBody`.
* **Code Anchors:**
  * `main.js :: TagManagerView`
  * `main.js :: getAllTags`
  * `main.js :: getFilesWithTag`
  * `main.js :: mutateTagsInFile`
  * `main.js :: transformInlineBody`

## 4. Extension Recipes
* **To add a new tag sorting filter:** Add a comparator mode in `main.js :: sortTagList`.
