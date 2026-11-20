const { Plugin, ItemView, Notice, Modal, getAllTags } = require("obsidian");

const TAG_INVALID_CHARS_REGEX = /[\s#"'`]+/;

/**
 * Builds a lookbehind-free word-boundary regex for an inline #tag (without leading #).
 * Matches #tag preceded by start-of-line or whitespace/opening delimiter, and NOT
 * followed by another tag character (word char, hyphen, or slash).
 */
function TAG_WORD_BOUNDARY_REGEX(tagWithoutHash) {
    return new RegExp(
        `(^|[\s(\[{])#${escapeRegExp(tagWithoutHash)}(?![\w/\-])`,
        "gm"
    );
}

function escapeRegExp(str) {
    return String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeTagName(raw) {
    return String(raw || "").trim().replace(/^#+/, "");
}

function sortTagList(tags, sortMode = "alpha") {
    const copy = [...tags];
    if (sortMode === "count-desc") {
        return copy.sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
    }
    if (sortMode === "count-asc") {
        return copy.sort((a, b) => a.count - b.count || a.tag.localeCompare(b.tag));
    }
    return copy.sort((a, b) => a.tag.localeCompare(b.tag));
}

/**
 * Mutates inline tags only in non-frontmatter, non-code-block, non-inline-code segments.
 */
function transformInlineBody(content, transformSegment) {
    const norm = String(content || "");
    const eol = norm.includes("\r\n") ? "\r\n" : "\n";
    const lines = norm.split(/\r?\n/);

    let startIdx = 0;
    if (lines[0] === "---") {
        for (let i = 1; i < lines.length; i++) {
            if (lines[i] === "---" || lines[i] === "...") {
                startIdx = i + 1;
                break;
            }
        }
    }

    let inFence = false;
    let fenceChar = "";
    for (let i = startIdx; i < lines.length; i++) {
        const line = lines[i];
        const fenceMatch = line.match(/^\s*(```+|~~~+)/);
        if (fenceMatch) {
            const ch = fenceMatch[1][0];
            if (!inFence) {
                inFence = true;
                fenceChar = ch;
            } else if (ch === fenceChar) {
                inFence = false;
                fenceChar = "";
            }
            continue;
        }
        if (inFence) continue;

        // Split line around inline code spans (`...`) so code spans are never mutated
        const parts = line.split(/(`+[^`]*`+)/g);
        let changed = false;
        for (let p = 0; p < parts.length; p++) {
            if (p % 2 === 1) continue; // inline code span
            const nextPart = transformSegment(parts[p]);
            if (nextPart !== parts[p]) {
                parts[p] = nextPart;
                changed = true;
            }
        }
        if (changed) {
            lines[i] = parts.join("").replace(/[ \t]{2,}/g, " ").replace(/[ \t]+$/g, "");
        }
    }

    return lines.join(eol);
}

class ConfirmActionModal extends Modal {
    constructor(app, title, message, confirmLabel, onConfirm) {
        super(app);
        this.titleText = title;
        this.messageText = message;
        this.confirmLabel = confirmLabel;
        this.onConfirm = onConfirm;
    }

    onOpen() {
        const { contentEl } = this;
        contentEl.createEl("h2", { text: this.titleText });
        contentEl.createEl("p", { text: this.messageText });
        const btnDiv = contentEl.createDiv({ cls: "modal-button-container" });
        const confirmBtn = btnDiv.createEl("button", { text: this.confirmLabel, cls: "mod-warning" });
        confirmBtn.onclick = () => {
            this.close();
            this.onConfirm();
        };
        const cancelBtn = btnDiv.createEl("button", { text: "Cancel" });
        cancelBtn.onclick = () => this.close();
    }

    onClose() {
        this.contentEl.empty();
    }
}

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
                this.submit(input.value);
            }
        });
        const btnDiv = contentEl.createDiv({ cls: "modal-button-container" });
        btnDiv.createEl("button", { text: "Rename", cls: "mod-cta" }).onclick = () => this.submit(input.value);
        btnDiv.createEl("button", { text: "Cancel" }).onclick = () => this.close();
        setTimeout(() => input.focus(), 10);
    }

    submit(rawName) {
        const newName = normalizeTagName(rawName);
        if (!newName || newName === this.oldTag) {
            new Notice("No change.");
            this.close();
            return;
        }
        if (TAG_INVALID_CHARS_REGEX.test(newName)) {
            new Notice("Invalid tag name: spaces, quotes, and '#' are not allowed.");
            return;
        }
        this.callback(newName);
        this.close();
    }

    onClose() {
        this.contentEl.empty();
    }
}

class MergeTagsModal extends Modal {
    constructor(app, sourceTags, callback) {
        super(app);
        this.sourceTags = sourceTags;
        this.callback = callback;
    }

    onOpen() {
        const { contentEl } = this;
        contentEl.createEl("h2", { text: `Merge ${this.sourceTags.length} tags into...` });
        contentEl.createEl("p", {
            text: `Sources: ${this.sourceTags.map((t) => `#${t}`).join(", ")}`
        });
        const input = contentEl.createEl("input", {
            type: "text",
            placeholder: "Target tag name (without #)",
            value: this.sourceTags[0] || ""
        });
        input.style.width = "100%";
        input.addEventListener("keydown", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                this.submit(input.value);
            }
        });
        const btnDiv = contentEl.createDiv({ cls: "modal-button-container" });
        btnDiv.createEl("button", { text: "Merge", cls: "mod-cta" }).onclick = () => this.submit(input.value);
        btnDiv.createEl("button", { text: "Cancel" }).onclick = () => this.close();
        setTimeout(() => input.focus(), 10);
    }

    submit(rawName) {
        const target = normalizeTagName(rawName);
        if (!target) {
            new Notice("Target tag cannot be empty.");
            return;
        }
        if (TAG_INVALID_CHARS_REGEX.test(target)) {
            new Notice("Invalid tag name: spaces, quotes, and '#' are not allowed.");
            return;
        }
        this.callback(target);
        this.close();
    }

    onClose() {
        this.contentEl.empty();
    }
}

class TagManagerView extends ItemView {
    constructor(leaf) {
        super(leaf);
        this.selectedTags = new Set();
        this.countThreshold = 0;
        this.filterMode = "min"; // "min" | "max"
        this.sortMode = "alpha";
        this.searchTerm = "";
        this._refreshTimer = null;
        this._inputDebounceTimer = null;
        this._cachedTags = null;
    }

    getViewType() { return "tag-manager-view"; }
    getDisplayText() { return "Tag Manager"; }
    getIcon() { return "tag"; }

    async onOpen() {
        this.registerEvent(
            this.app.metadataCache.on("resolved", () => this.scheduleRefresh())
        );
        this.render();
    }

    async onClose() {
        if (this._refreshTimer) {
            clearTimeout(this._refreshTimer);
            this._refreshTimer = null;
        }
        if (this._inputDebounceTimer) {
            clearTimeout(this._inputDebounceTimer);
            this._inputDebounceTimer = null;
        }
    }

    scheduleRefresh() {
        this._cachedTags = null;
        if (this._refreshTimer) clearTimeout(this._refreshTimer);
        this._refreshTimer = setTimeout(() => {
            this._refreshTimer = null;
            this.renderTagList(this.containerEl.children[1]);
        }, 250);
    }

    scheduleFilterRender(container) {
        if (this._inputDebounceTimer) clearTimeout(this._inputDebounceTimer);
        this._inputDebounceTimer = setTimeout(() => {
            this._inputDebounceTimer = null;
            this.renderTagList(container);
        }, 120);
    }

    renderSliderFilter(filters, container, maxCount) {
        const sliderRow = filters.createDiv("slider-row");
        const modeSelect = sliderRow.createEl("select", { cls: "dropdown" });
        modeSelect.createEl("option", { value: "min", text: "Min usage" });
        modeSelect.createEl("option", { value: "max", text: "Max usage (orphans)" });
        modeSelect.value = this.filterMode;

        const slider = sliderRow.createEl("input", {
            type: "range",
            attr: { min: "0", max: String(maxCount), value: String(Math.min(this.countThreshold, maxCount)), step: "1" }
        });
        const sliderValue = sliderRow.createSpan({ text: String(this.countThreshold) });

        modeSelect.addEventListener("change", () => {
            this.filterMode = modeSelect.value;
            if (this.filterMode === "max" && this.countThreshold === 0) {
                this.countThreshold = 1;
                slider.value = "1";
                sliderValue.setText("1");
            }
            this.renderTagList(container);
        });

        slider.addEventListener("input", () => {
            this.countThreshold = parseInt(slider.value, 10) || 0;
            sliderValue.setText(String(this.countThreshold));
            this.scheduleFilterRender(container);
        });
    }

    async render() {
        const container = this.containerEl.children[1];
        container.empty();
        container.addClass("tag-manager-view");

        const allTags = this.getAllTags();
        const maxCount = Math.max(10, ...allTags.map((t) => t.count));

        const filters = container.createDiv("tag-filters");
        const searchInput = filters.createEl("input", {
            type: "text",
            placeholder: "Search tags...",
            cls: "tag-search",
            value: this.searchTerm
        });
        searchInput.addEventListener("input", (e) => {
            this.searchTerm = e.target.value.toLowerCase();
            this.scheduleFilterRender(container);
        });

        this.renderSliderFilter(filters, container, maxCount);

        const controls = filters.createDiv("tag-filter-controls");
        const sortSelect = controls.createEl("select", { cls: "dropdown" });
        sortSelect.createEl("option", { value: "alpha", text: "Sort: A-Z" });
        sortSelect.createEl("option", { value: "count-desc", text: "Sort: Count (High-Low)" });
        sortSelect.createEl("option", { value: "count-asc", text: "Sort: Count (Low-High)" });
        sortSelect.value = this.sortMode;
        sortSelect.addEventListener("change", () => {
            this.sortMode = sortSelect.value;
            this.renderTagList(container);
        });

        controls.createEl("button", { text: "Select Matching" }).addEventListener("click", () => {
            this.selectAllMatching(container);
            this.updateActionLabels(container);
        });
        controls.createEl("button", { text: "Clear Selection" }).addEventListener("click", () => {
            this.selectedTags.clear();
            this.renderTagList(container);
            this.updateActionLabels(container);
        });

        const actions = container.createDiv("tag-actions");
        this.deleteBtn = actions.createEl("button", { text: "Delete Selected (0)", cls: "mod-warning" });
        this.deleteBtn.addEventListener("click", () => this.deleteTagsBatch());
        this.renameBtn = actions.createEl("button", { text: "Rename Selected" });
        this.renameBtn.addEventListener("click", () => this.renameTagAcrossVault());
        this.mergeBtn = actions.createEl("button", { text: "Merge Selected" });
        this.mergeBtn.addEventListener("click", () => this.mergeTagsBatch());

        this.renderTagList(container);
        this.updateActionLabels(container);
    }

    updateActionLabels() {
        const n = this.selectedTags.size;
        if (this.deleteBtn) this.deleteBtn.setText(`Delete Selected (${n})`);
        if (this.renameBtn) this.renameBtn.disabled = n !== 1;
        if (this.mergeBtn) this.mergeBtn.disabled = n < 2;
    }

    getAllTags() {
        if (!this._cachedTags) {
            const tagMap = this.app.metadataCache.getTags() || {};
            const result = [];
            for (const [tagPath, count] of Object.entries(tagMap)) {
                const tag = normalizeTagName(tagPath);
                if (tag) result.push({ tag, count });
            }
            this._cachedTags = result;
        }
        return sortTagList(this._cachedTags, this.sortMode);
    }

    getFilesWithTag(tagWithoutHash) {
        const target = `#${tagWithoutHash}`.toLowerCase();
        const matches = [];
        for (const file of this.app.vault.getMarkdownFiles()) {
            const cache = this.app.metadataCache.getFileCache(file);
            if (!cache) continue;
            const tags = getAllTags(cache) || [];
            if (tags.some((t) => t.toLowerCase() === target)) {
                matches.push(file);
            }
        }
        return matches;
    }

    renderTagList(container) {
        if (!container) return;
        const oldList = container.querySelector(".tag-list");
        if (oldList) oldList.remove();

        const allTags = this.getAllTags();
        const filtered = allTags.filter((t) => {
            const nameMatch = !this.searchTerm || t.tag.toLowerCase().includes(this.searchTerm);
            const countMatch =
                this.filterMode === "max"
                    ? t.count <= this.countThreshold
                    : t.count >= this.countThreshold;
            return nameMatch && countMatch;
        });

        const listEl = container.createDiv("tag-list");
        if (filtered.length === 0) {
            listEl.createEl("p", { text: "No tags match the filters.", cls: "tag-empty-state" });
            return;
        }

        for (const { tag, count } of filtered) {
            const row = listEl.createDiv("tag-row");
            const checkbox = row.createEl("input", { type: "checkbox" });
            checkbox.checked = this.selectedTags.has(tag);
            checkbox.addEventListener("change", () => {
                if (checkbox.checked) this.selectedTags.add(tag);
                else this.selectedTags.delete(tag);
                this.updateActionLabels();
            });
            row.createSpan({ text: `#${tag}`, cls: "tag-name" });
            row.createSpan({ text: `(${count})`, cls: "tag-count" });
        }
    }

    selectAllMatching(container) {
        const checkboxes = container.querySelectorAll(".tag-list input[type='checkbox']");
        checkboxes.forEach((cb) => {
            const tag = normalizeTagName(cb.parentElement?.querySelector(".tag-name")?.textContent);
            if (tag) {
                cb.checked = true;
                this.selectedTags.add(tag);
            }
        });
    }

    async mutateTagsInFile(file, { deleteSet = null, renameFrom = null, renameSet = null, renameTo = null }) {
        // 1. Atomic frontmatter update via Obsidian FileManager
        await this.app.fileManager.processFrontMatter(file, (fm) => {
            for (const key of ["tags", "tag"]) {
                if (!(key in fm) || fm[key] == null) continue;
                let arr = [];
                if (Array.isArray(fm[key])) {
                    arr = fm[key].map((v) => String(v));
                } else if (typeof fm[key] === "string") {
                    arr = fm[key].split(/[,\s]+/).filter(Boolean);
                } else {
                    continue;
                }

                const next = [];
                const seen = new Set();
                for (const rawItem of arr) {
                    const clean = normalizeTagName(rawItem);
                    if (!clean) continue;
                    if (deleteSet && deleteSet.has(clean)) continue;
                    const shouldRename = (renameFrom && clean === renameFrom) || (renameSet && renameSet.has(clean));
                    const mapped = shouldRename && renameTo ? renameTo : clean;
                    if (!seen.has(mapped)) {
                        seen.add(mapped);
                        next.push(mapped);
                    }
                }

                if (next.length === 0) delete fm[key];
                else fm[key] = next;
            }
        });

        // 2. Atomic inline body update skipping frontmatter & code blocks
        await this.app.vault.process(file, (content) => {
            return transformInlineBody(content, (segment) => {
                let updated = segment;
                if (deleteSet) {
                    for (const tag of deleteSet) {
                        updated = updated.replace(TAG_WORD_BOUNDARY_REGEX(tag), "$1");
                    }
                }
                if (renameFrom && renameTo) {
                    updated = updated.replace(TAG_WORD_BOUNDARY_REGEX(renameFrom), `$1#${renameTo}`);
                }
                if (renameSet && renameTo) {
                    for (const srcTag of renameSet) {
                        if (srcTag === renameTo) continue;
                        updated = updated.replace(TAG_WORD_BOUNDARY_REGEX(srcTag), `$1#${renameTo}`);
                    }
                }
                return updated;
            });
        });
    }

    async deleteTagsBatch() {
        if (this.selectedTags.size === 0) {
            new Notice("No tags selected.");
            return;
        }
        const tagsToDelete = Array.from(this.selectedTags);
        const fileMap = new Map();
        for (const tag of tagsToDelete) {
            for (const file of this.getFilesWithTag(tag)) {
                if (!fileMap.has(file)) fileMap.set(file, new Set());
                fileMap.get(file).add(tag);
            }
        }

        const msg = `Delete ${tagsToDelete.length} tag(s) (${tagsToDelete.map((t) => `#${t}`).join(", ")}) from ${fileMap.size} note(s)?`;
        new ConfirmActionModal(this.app, "Confirm Bulk Tag Deletion", msg, "Delete", async () => {
            const notice = new Notice("Deleting tags...", 0);
            for (const [file, deleteSet] of fileMap.entries()) {
                await this.mutateTagsInFile(file, { deleteSet });
            }
            this.selectedTags.clear();
            this.scheduleRefresh();
            this.updateActionLabels();
            notice.setMessage(`Deleted ${tagsToDelete.length} tag(s) across ${fileMap.size} note(s).`);
            setTimeout(() => notice.hide(), 4000);
        }).open();
    }

    async renameTagAcrossVault() {
        if (this.selectedTags.size !== 1) {
            new Notice("Please select exactly one tag to rename.");
            return;
        }
        const oldTag = Array.from(this.selectedTags)[0];
        new RenameTagModal(this.app, oldTag, async (newTag) => {
            const notice = new Notice(`Renaming #${oldTag} to #${newTag}...`, 0);
            const files = this.getFilesWithTag(oldTag);
            for (const file of files) {
                await this.renameTagInFile(file, oldTag, newTag);
            }
            this.selectedTags.clear();
            this.scheduleRefresh();
            this.updateActionLabels();
            notice.setMessage(`Renamed #${oldTag} -> #${newTag} in ${files.length} note(s).`);
            setTimeout(() => notice.hide(), 4000);
        }).open();
    }

    async renameTagInFile(file, oldTag, newTag) {
        await this.mutateTagsInFile(file, { renameFrom: oldTag, renameTo: newTag });
    }

    async mergeTagsBatch() {
        if (this.selectedTags.size < 2) {
            new Notice("Please select at least two tags to merge.");
            return;
        }
        const sourceTags = Array.from(this.selectedTags);
        new MergeTagsModal(this.app, sourceTags, async (targetTag) => {
            const notice = new Notice(`Merging ${sourceTags.length} tags into #${targetTag}...`, 0);
            const fileMap = new Map();
            for (const tag of sourceTags) {
                if (tag === targetTag) continue;
                for (const file of this.getFilesWithTag(tag)) {
                    if (!fileMap.has(file)) fileMap.set(file, new Set());
                    fileMap.get(file).add(tag);
                }
            }
            for (const [file, renameSet] of fileMap.entries()) {
                await this.mutateTagsInFile(file, { renameSet, renameTo: targetTag });
            }
            this.selectedTags.clear();
            this.scheduleRefresh();
            this.updateActionLabels();
            notice.setMessage(`Merged ${sourceTags.length} tags into #${targetTag} across ${fileMap.size} note(s).`);
            setTimeout(() => notice.hide(), 4000);
        }).open();
    }
}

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

    onunload() {}
};
