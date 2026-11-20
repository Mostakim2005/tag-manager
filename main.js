const { Plugin, ItemView, Notice, Modal, parseYaml, stringifyYaml } = require("obsidian");

// ------------------------------------------------------------------
// Modal for renaming a tag
// ------------------------------------------------------------------
class RenameTagModal extends Modal {
    constructor(app, oldTag, callback) {
        super(app);
        this.oldTag = oldTag;
        this.callback = callback;
    }

    onOpen() {
        const { contentEl } = this;
        contentEl.createEl("h2", { text: `Rename tag #${this.oldTag}` });
        const input = contentEl.createEl("input", {
            type: "text",
            placeholder: "New tag name (without #)",
            value: this.oldTag
        });
        input.style.width = "100%";
        input.addEventListener("keydown", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                this.submit(input.value.trim());
            }
        });
        const btnDiv = contentEl.createDiv({ cls: "modal-button-container" });
        btnDiv.createEl("button", { text: "Rename" }).onclick = () => this.submit(input.value.trim());
        btnDiv.createEl("button", { text: "Cancel" }).onclick = () => this.close();
    }

    submit(newName) {
        if (!newName || newName === this.oldTag) {
            new Notice("No change.");
            this.close();
            return;
        }
        this.callback(newName);
        this.close();
    }

    onClose() { this.contentEl.empty(); }
}

// ------------------------------------------------------------------
// Main Tag Manager View
// ------------------------------------------------------------------
class TagManagerView extends ItemView {
    constructor(leaf) {
        super(leaf);
        this.selectedTags = new Set();   // currently checked tags
        this.minCount = 0;
        this.searchTerm = "";
    }

    getViewType() { return "tag-manager-view"; }
    getDisplayText() { return "Tag Manager"; }
    getIcon() { return "tag"; }

    async onOpen() {
        this.render();
    }

    // Build the whole UI
    async render() {
        const container = this.containerEl.children[1];
        container.empty();
        container.addClass("tag-manager-view");

        // --- Filters ---
        const filters = container.createDiv("tag-filters");

        // Search
        filters.createEl("input", {
            type: "text",
            placeholder: "Search tags...",
            cls: "tag-search"
        }).addEventListener("input", (e) => {
            this.searchTerm = e.target.value.toLowerCase();
            this.renderTagList(container);
        });

        // Min count slider + label
        const sliderRow = filters.createDiv("slider-row");
        sliderRow.createSpan({ text: "Min. usage:" });
        const slider = sliderRow.createEl("input", {
            type: "range",
            attr: { min: "0", max: "100", value: "0", step: "1" }
        });
        const sliderValue = sliderRow.createSpan({ text: "0" });
        slider.addEventListener("input", () => {
            this.minCount = parseInt(slider.value);
            sliderValue.setText(this.minCount.toString());
            this.renderTagList(container);
        });

        // Select all matching button
        const selectBtn = filters.createEl("button", { text: "Select All Matching" });
        selectBtn.addEventListener("click", () => this.selectAllMatching(container));

        // --- Action buttons ---
        const actions = container.createDiv("tag-actions");
        actions.createEl("button", { text: "Delete Selected" }).addEventListener("click", () => this.deleteSelected());
        actions.createEl("button", { text: "Rename Selected" }).addEventListener("click", () => this.renameSelected());

        // --- Tag list ---
        this.renderTagList(container);
    }

    // Get all tags with their occurrence count (from cache)
    getAllTags() {
        const tagMap = this.app.metadataCache.getTags();
        const result = [];
        for (const [tagPath, count] of Object.entries(tagMap)) {
            // tagPath is like "#tag/subtag"; we want the full tag string without '#'
            const tag = tagPath.startsWith("#") ? tagPath.slice(1) : tagPath;
            result.push({ tag, count });
        }
        return result.sort((a, b) => a.tag.localeCompare(b.tag));
    }

    // (Re)draw the tag list
    renderTagList(container) {
        const oldList = container.querySelector(".tag-list");
        if (oldList) oldList.remove();

        const allTags = this.getAllTags();
        const filtered = allTags.filter(t => {
            const nameMatch = !this.searchTerm || t.tag.toLowerCase().includes(this.searchTerm);
            const countMatch = t.count >= this.minCount;
            return nameMatch && countMatch;
        });

        const listEl = container.createDiv("tag-list");
        if (filtered.length === 0) {
            listEl.createEl("p", { text: "No tags match the filters." });
            return;
        }

        for (const { tag, count } of filtered) {
            const row = listEl.createDiv("tag-row");
            const checkbox = row.createEl("input", { type: "checkbox" });
            checkbox.checked = this.selectedTags.has(tag);
            checkbox.addEventListener("change", () => {
                if (checkbox.checked) this.selectedTags.add(tag);
                else this.selectedTags.delete(tag);
            });
            row.createSpan({ text: `#${tag}`, cls: "tag-name" });
            row.createSpan({ text: `(${count})`, cls: "tag-count" });
        }
    }

    // Select all tags currently visible in the list
    selectAllMatching(container) {
        const checkboxes = container.querySelectorAll(".tag-list input[type='checkbox']");
        checkboxes.forEach(cb => {
            const tag = cb.parentElement?.querySelector(".tag-name")?.textContent?.slice(1); // strip #
            if (tag) {
                cb.checked = true;
                this.selectedTags.add(tag);
            }
        });
    }

    // Delete selected tags from every note that uses them
    async deleteSelected() {
        if (this.selectedTags.size === 0) {
            new Notice("No tags selected.");
            return;
        }
        const tagsToDelete = Array.from(this.selectedTags);
        const confirmMsg = `Delete the following tags from the entire vault?\n${tagsToDelete.map(t => `#${t}`).join(", ")}`;
        if (!confirm(confirmMsg)) return;

        const notice = new Notice("Deleting tags...", 0);
        let totalFiles = 0;

        for (const tag of tagsToDelete) {
            const tagWithHash = `#${tag}`;
            const files = this.app.metadataCache.getFilesByTag(tagWithHash);
            if (!files) continue;
            for (const file of files) {
                await this.removeTagFromFile(file, tag);
                totalFiles++;
            }
        }

        // Refresh
        this.selectedTags.clear();
        await this.render();
        notice.setMessage(`Deleted ${tagsToDelete.length} tag(s) from ${totalFiles} file(s).`);
        setTimeout(() => notice.hide(), 4000);
    }

    // Remove a specific tag (without #) from a single file
    async removeTagFromFile(file, tag) {
        const content = await this.app.vault.read(file);
        const tagWithHash = `#${tag}`;

        // 1. Handle frontmatter
        let newContent = content;
        if (content.startsWith("---")) {
            const end = content.indexOf("---", 3);
            if (end !== -1) {
                const fm = content.slice(3, end);
                const body = content.slice(end + 3);
                let fmObj;
                try {
                    fmObj = parseYaml(fm);
                } catch {
                    // If YAML is broken, skip frontmatter manipulation
                    return;
                }
                if (fmObj && fmObj.tags) {
                    let tags = fmObj.tags;
                    if (Array.isArray(tags)) {
                        tags = tags.filter(t => t !== tag);
                        fmObj.tags = tags.length ? tags : undefined;
                    } else if (typeof tags === "string" && tags === tag) {
                        delete fmObj.tags;
                    }
                    // Rebuild frontmatter block
                    const newFm = stringifyYaml(fmObj).trim();
                    if (newFm) {
                        newContent = `---\n${newFm}\n---\n${body}`;
                    } else {
                        // No fields left, remove entire frontmatter
                        newContent = body;
                    }
                }
            }
        }

        // 2. Remove inline tags (ensure whole word)
        // Matches '#tag' preceded by start of line or whitespace, followed by whitespace/punctuation/end
        const regex = new RegExp(`(?<=^|\\s)${escapeRegExp(tagWithHash)}(?=\\s|$)`, "g");
        newContent = newContent.replace(regex, "").replace(/\s+/g, " "); // clean extra spaces

        if (newContent !== content) {
            await this.app.vault.modify(file, newContent);
        }
    }

    // Rename the single selected tag
    async renameSelected() {
        if (this.selectedTags.size !== 1) {
            new Notice("Please select exactly one tag to rename.");
            return;
        }
        const oldTag = Array.from(this.selectedTags)[0];
        new RenameTagModal(this.app, oldTag, async (newTag) => {
            const notice = new Notice(`Renaming #${oldTag} to #${newTag}...`, 0);
            let fileCount = 0;
            const files = this.app.metadataCache.getFilesByTag(`#${oldTag}`);
            if (files) {
                for (const file of files) {
                    await this.renameTagInFile(file, oldTag, newTag);
                    fileCount++;
                }
            }
            this.selectedTags.clear();
            await this.render();
            notice.setMessage(`Renamed #${oldTag} → #${newTag} in ${fileCount} file(s).`);
            setTimeout(() => notice.hide(), 4000);
        }).open();
    }

    // Replace oldTag with newTag inside one file (both without #)
    async renameTagInFile(file, oldTag, newTag) {
        const content = await this.app.vault.read(file);
        const oldHash = `#${oldTag}`;
        const newHash = `#${newTag}`;
        let newContent = content;

        // Frontmatter
        if (content.startsWith("---")) {
            const end = content.indexOf("---", 3);
            if (end !== -1) {
                const fm = content.slice(3, end);
                const body = content.slice(end + 3);
                let fmObj;
                try {
                    fmObj = parseYaml(fm);
                } catch {
                    return;
                }
                if (fmObj && fmObj.tags) {
                    let tags = fmObj.tags;
                    if (Array.isArray(tags)) {
                        tags = tags.map(t => (t === oldTag ? newTag : t));
                    } else if (typeof tags === "string" && tags === oldTag) {
                        tags = newTag;
                    }
                    fmObj.tags = tags;
                    const newFm = stringifyYaml(fmObj).trim();
                    newContent = `---\n${newFm}\n---\n${body}`;
                }
            }
        }

        // Inline tags (match whole word)
        const regex = new RegExp(`(?<=^|\\s)${escapeRegExp(oldHash)}(?=\\s|$)`, "g");
        newContent = newContent.replace(regex, newHash);

        if (newContent !== content) {
            await this.app.vault.modify(file, newContent);
        }
    }
}

// ------------------------------------------------------------------
// Plugin Class
// ------------------------------------------------------------------
module.exports = class TagManagerPlugin extends Plugin {
    async onload() {
        this.registerView("tag-manager-view", (leaf) => new TagManagerView(leaf));
        this.addRibbonIcon("tag", "Open Tag Manager", () => this.activateView());
        this.addCommand({
            id: "open-tag-manager",
            name: "Open Tag Manager",
            callback: () => this.activateView()
        });
    }

    async activateView() {
        const { workspace } = this.app;
        let leaf = workspace.getLeavesOfType("tag-manager-view")[0];
        if (!leaf) {
            leaf = workspace.getRightLeaf(false);
            await leaf.setViewState({ type: "tag-manager-view", active: true });
        }
        workspace.revealLeaf(leaf);
    }

    onunload() {
        this.app.workspace.detachLeavesOfType("tag-manager-view");
    }
};

// Helper: escape special regex characters
function escapeRegExp(string) {
    return string.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}