# Visual Feature & Change Log (`VISUAL_LOG.md`)
> **1-Line Summary:** Flowchart for Tag Manager vault refactoring.

## Feature & Change Flowcharts

### [VISUAL: Tag-Refactoring-Flow] | Aliases: bulk tag rename workflow
> **1-Line Summary:** Workflow from tag selection to vault-wide atomic update.

```mermaid
flowchart TD
    %% Color Definitions (Obsidian & GitHub compatible)
    classDef startNode fill:#1d4ed8,stroke:#1e3a8a,color:#ffffff
    classDef processNode fill:#0f766e,stroke:#115e59,color:#ffffff
    classDef outputNode fill:#15803d,stroke:#14532d,color:#ffffff

    Start([Start: Open Tag Manager]):::startNode --> Index[Scan Vault Cache for Tag Counts]:::processNode
    Index --> Display[Display Filterable Tag List]:::processNode
    Display --> Select[User Selects Tag & Enters New Name]:::processNode
    Select --> Mutate[Atomic Note Content & Frontmatter Replacement]:::processNode
    Mutate --> Done([Complete: Notify User]):::outputNode

    subgraph Legend["Legend (Color Guide)"]
        L1([Blue = Trigger]):::startNode
        L2[Teal = Indexing & Mutation Steps]:::processNode
        L3([Green = User Notice & Completion]):::outputNode
    end
```
