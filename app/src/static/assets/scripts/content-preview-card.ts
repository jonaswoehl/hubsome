/**
 * the cards of the preview of the content (content-preview), linked with their cards in the editor. the server marks
 * each card in the html of the preview with comments that carry its id (`<!-- hubsome:card <id> -->` … `<!-- /hubsome:card
 * <id> -->`, see `EditorContentCompileOption.marker` of scripts/shared/convert), and in the iframe of the backend
 * each text of a field within invisible marks that carry the id of its card and the path of the field (see
 * `markEditorCardText` of scripts/editor/editor-card). the iframe is of the same origin, so the backend reads them from
 * its document and takes the marks out of it - no script of the backend runs within the website, its content security
 * policy stays as it is
 *
 * - the card under the pointer is outlined with its title, a click on it (not on a link or a control of it) or on its
 *   title picks it in the editor
 * - a text of a field, an element with a text in an attribute (e.g. the alternative text of an image) and an entry of a
 *   list (the element around its texts) are outlined on their own, with the field in the title - a click shows the
 *   field in the editor
 * - a text shown as it is in the field (not one the card formats) is edited where it is, and so is a paragraph, a
 *   heading or an entry of a list of a text in markdown (see markdown-block), unless it holds more than text: a click on
 *   it, enter or leaving it takes it, escape keeps the text it had. markdown typed in a block becomes its formatting
 *   (`**bold**`, a link) from its first letter on, which its closing characters or the right arrow leave again. in a
 *   list, enter adds an entry, and an empty one is taken out once it is left. the editor gets each change, the preview
 *   is loaded again once the text is left
 * - the card and the field picked in the editor are outlined as well, the preview scrolls to them
 *
 * the outlines are drawn within a shadow root, so the styles of the website do not reach them
 */

import { insertEntry, isEntry, matchBlockPart, removeEntry, toBlockMarkdown, type PreviewBlock, type PreviewPart } from "./markdown-block.js";
import { getClosing, getPairAction, isLoneMarker, readTypedFormat } from "./markdown-input.js";

/** where a text is in the data of a card - e.g. `["note", 1, "title"]` */
export type PreviewPath = (string | number)[];

/** how a card or field was picked: a click on it, or on the title of its outline */
export type PreviewPick = "content" | "title";

export type PreviewCardOption = {
    /** the title of a card in the editor - null for a card the editor does not have (any more) */
    getTitle(id: string): string | null;
    /** the label of a field of a card in the editor - null for one it does not show */
    getFieldLabel(id: string, path: PreviewPath): string | null;
    /** the text of a field (of a card of text with an empty path) as the editor has it - null for one that is none */
    getFieldText(id: string, path: PreviewPath): string | null;
    /** a card picked in the preview - by a click on it, or on its title */
    onPick(id: string, by: PreviewPick): void;
    /**
     * a field picked in the preview - `edit` for a text that is edited there, whose control does not get the focus. with
     * the block of a text in markdown
     */
    onPickField(id: string, path: PreviewPath, by: PreviewPick | "edit", block: PreviewBlock | null): void;
    /**
     * a text edited in the preview, with each change - `done` once the user left it. with the source of the block that
     * is edited of a text in markdown
     */
    onText(id: string, path: PreviewPath, text: string, done: boolean, block: Pick<PreviewBlock, "start" | "source"> | null): void;
    /** how much the preview is scaled down - the outlines keep their size on the screen */
    getScale(): number;
    /** what a click on the title of a card does, as its tooltip */
    getPickLabel(): string;
};

export type PreviewCard = {
    /** links the cards of a page the preview loaded */
    attach(frameWindow: Window): void;
    /**
     * outlines a card in the preview (none with null), and a field of it with its path - scrolled to, unless the
     * preview already shows it
     */
    select(id: string | null, scroll: boolean, path?: PreviewPath | null): void;
    /** the id of the first card of the page, null without one */
    getFirst(): string | null;
    /** whether the user edits a text in the preview - it is not loaded again meanwhile */
    isEditing(): boolean;
};

/** a card in the document of the preview: the comments around its html */
type CardMarker = { id: string; start: Comment; end: Comment };

/**
 * a field of a card in the document of the preview: a text (its range, the element around it - the one it is edited
 * in, if it is), an element with a text in an attribute, or an entry of a list (the element around its texts)
 */
type FieldMarker = {
    id: string;
    path: PreviewPath;
    kind: "text" | "attribute" | "entry";
    range: Range | null;
    element: HTMLElement;
    editable: boolean;
    /** a part of a text in markdown - null for one whose source is not known, undefined for any other text */
    block?: PreviewBlock | null | undefined;
};

/** the color of the outlines - one of their own, as they are drawn on any theme */
const outlineColor = "#2563eb";

/** the controls of a card that act as they do on the website - a click on them does not pick the card */
const interactive = "a[href], button, input, select, textarea, label, summary, [contenteditable]:not([contenteditable=false]), [role=button], [tabindex]:not([tabindex='-1'])";

/** a mark of a text (see `editorTextMark` of scripts/editor/editor-card): its payload in tag characters */
const textMark = /\u{E0001}([\u{E0020}-\u{E007E}]*)\u{E007F}/gu;

/** the elements whose text is no text of the page - a mark in them is taken out only */
const textIgnored = new Set(["SCRIPT", "STYLE", "TEXTAREA", "TITLE", "OPTION", "NOSCRIPT", "TEMPLATE"]);

/**
 * the link between the cards of the preview and of the editor - for every page the preview loads
 */
export function createPreviewCard(option: PreviewCardOption): PreviewCard {
    let selected: { id: string; path: PreviewPath | null } | null = null;
    /** the page the preview shows, with its cards and fields and the outlines drawn on it */
    let page: {
        frameWindow: Window;
        marker: CardMarker[];
        field: FieldMarker[];
        hover: { card: CardMarker; field: FieldMarker | null } | null;
        editing: FieldMarker | null;
        host: HTMLElement;
        outlineHover: HTMLElement;
        outlineSelected: HTMLElement;
        outlineField: HTMLElement;
        label: HTMLButtonElement;
    } | null = null;
    /** the frame the outlines are drawn in next - one of the page the preview shows */
    let drawRequest = 0;

    /**
     * the cards of a page - the comments that open and close them, also nested ones (the cards within a card)
     */
    function readMarker(document: Document): CardMarker[] {
        const marker: CardMarker[] = [];
        const open: { id: string; start: Comment }[] = [];
        const walker = document.createTreeWalker(document.body ?? document.documentElement, NodeFilter.SHOW_COMMENT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            const match = /^\s*(\/?)hubsome:card ([\w-]+)\s*$/.exec(node.nodeValue ?? "");
            if (!match) {
                continue;
            }
            if (!match[1]) {
                open.push({ id: match[2]!, start: node as Comment });
                continue;
            }
            // the card it closes - one whose html was taken apart by the parser closes the ones within it as well
            const index = open.map(entry => entry.id).lastIndexOf(match[2]!);
            if (index !== -1) {
                const [entry] = open.splice(index);
                marker.push({ id: entry!.id, start: entry!.start, end: node as Comment });
            }
        }
        // in the order of the page, so a card within another one comes after it
        return marker.sort((a, b) => a.start.compareDocumentPosition(b.start) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1);
    }

    /**
     * the payload of a mark in ascii - the id of the card and the path of the text, with the block of one in markdown.
     * null for a mark that closes one
     */
    function readPayload(mark: string): { id: string; path: PreviewPath; block: PreviewBlock | null | undefined } | null {
        const payload = Array.from(mark, character => String.fromCharCode(character.codePointAt(0)! - 0xE0000)).join("");
        const match = /^([\w-]+) ([[{].*)$/.exec(payload);
        if (!match) {
            return null;
        }
        try {
            const data: unknown = JSON.parse(match[2]!);
            const { path, block } = (Array.isArray(data) ? { path: data } : data) as { path: unknown; block?: PreviewBlock | null };
            return Array.isArray(path) && path.every(key => typeof key === "string" || typeof key === "number") ? { id: match[1]!, path, block } : null;
        } catch {
            return null;
        }
    }

    /**
     * the texts of the fields of a page and the elements with one in an attribute - the marks taken out of the page,
     * also the ones that are no text of it (e.g. in a title) or that do not close
     */
    function readField(document: Document): FieldMarker[] {
        const field: FieldMarker[] = [];
        const mark: { node: Text; offset: number; length: number; payload: string; ignored: boolean }[] = [];
        const walker = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
            if (!node.data.includes("\u{E0001}")) {
                continue;
            }
            const ignored = !node.parentElement || textIgnored.has(node.parentElement.tagName) || !!node.parentElement.closest("head");
            for (const match of node.data.matchAll(textMark)) {
                mark.push({ node, offset: match.index, length: match[0].length, payload: match[1]!, ignored });
            }
        }
        // the range of a text from the mark that opens it to the one that closes it - live, so it keeps up with the
        // marks taken out below
        let open: { node: Text; end: number; target: NonNullable<ReturnType<typeof readPayload>> } | null = null;
        for (const entry of mark) {
            if (entry.ignored) {
                continue;
            }
            if (entry.payload) {
                const target = readPayload(entry.payload);
                open = target ? { node: entry.node, end: entry.offset + entry.length, target } : null;
                continue;
            }
            if (!open) {
                continue;
            }
            const range = document.createRange();
            range.setStart(open.node, open.end);
            range.setEnd(entry.node, entry.offset);
            field.push({ ...open.target, kind: "text", range, element: document.documentElement, editable: false });
            open = null;
        }
        // from the end, so the offsets of the marks before stay as they are
        for (const entry of mark.reverse()) {
            entry.node.deleteData(entry.offset, entry.length);
        }
        for (const item of field) {
            if (item.block === undefined) {
                placeText(document, item);
            } else {
                placeBlock(document, item);
            }
        }
        // a text in an attribute: the element is the field (e.g. an image with its alternative text)
        for (const element of document.querySelectorAll<HTMLElement>("*")) {
            for (const attribute of Array.from(element.attributes)) {
                if (!attribute.value.includes("\u{E0001}")) {
                    continue;
                }
                const target = Array.from(attribute.value.matchAll(textMark)).map(match => match[1] ? readPayload(match[1]) : null).find(Boolean);
                element.setAttribute(attribute.name, attribute.value.replace(textMark, ""));
                if (target && !element.closest("head")) {
                    field.push({ ...target, kind: "attribute", range: null, element, editable: false });
                }
            }
        }
        return field;
    }

    /**
     * the element of a text and whether it is edited there: the element it is all the text of, or a span of its own
     * around it - only a text shown as it is in the editor (one line, not formatted by the card), as editing it takes
     * the text as it is shown
     */
    function placeText(document: Document, item: FieldMarker) {
        const range = item.range!;
        const common = range.commonAncestorContainer;
        let element = (common.nodeType === Node.TEXT_NODE ? common.parentElement : common as HTMLElement) ?? document.documentElement;
        const text = range.toString();
        const source = option.getFieldText(item.id, item.path);
        const shown = !!source && !source.includes("\n") && normalize(source) === normalize(text) && !!normalize(text);
        if (shown && !(normalize(element.textContent ?? "") === normalize(text) && element.childElementCount === 0)) {
            if (common.nodeType === Node.TEXT_NODE) {
                // a text beside others in its element (e.g. after an icon) - a span around it is the element to edit
                const span = document.createElement("span");
                range.surroundContents(span);
                range.selectNodeContents(span);
                element = span;
            } else {
                item.element = element;
                return;
            }
        }
        item.element = element;
        item.editable = shown;
    }

    /**
     * the element of a block of a text in markdown: the one it is all of, or a span of its own around it (e.g. in an
     * entry of a list with another list). edited only if its elements are the ones of its source
     */
    function placeBlock(document: Document, item: FieldMarker) {
        const range = item.range!;
        const common = range.commonAncestorContainer;
        item.element = (common.nodeType === Node.TEXT_NODE ? common.parentElement : common as HTMLElement) ?? document.documentElement;
        const text = normalize(range.toString());
        if (item.block?.source === "" && item.element.tagName === "LI" && !normalize(item.element.textContent ?? "")) {
            // an empty entry of a list, kept open with a line break
            item.element.replaceChildren(document.createElement("br"));
            item.block.part = [{ tag: "BR", open: "", close: "" }];
            item.editable = true;
            return;
        }
        if (!item.block?.part || !text) {
            return;
        }
        if (normalize(item.element.textContent ?? "") !== text || item.element.querySelectorAll("*").length !== item.block.part.length) {
            const span = document.createElement("span");
            try {
                range.surroundContents(span);
            } catch {
                // a part of an element only - e.g. html around it was taken apart by the parser
                return;
            }
            range.selectNodeContents(span);
            item.element = span;
        }
        item.editable = !!matchBlockPart(Array.from(item.element.querySelectorAll("*")), item.block.part);
    }

    /**
     * the text in markdown a block is part of - null if the editor has another one by now, or its elements are not the
     * ones of its source any more
     */
    function getBlockText(item: FieldMarker): string | null {
        const text = item.block ? option.getFieldText(item.id, item.path) : null;
        // an empty entry has no source to compare - it still has to be one
        if (text && item.block?.source === "" && !(isEntry(text, item.block) && /^[ \t]*(\n|$)/.test(text.slice(item.block.start)))) {
            return null;
        }
        return text?.startsWith(item.block!.source, item.block!.start) && matchBlockPart(Array.from(item.element.querySelectorAll("*")), item.block!.part) ? text : null;
    }

    /**
     * the entries of the lists of the cards: the element around the texts of an entry that holds no text of any other
     * field of its card (e.g. a notification with its title, time and text). an entry without one is none
     */
    function readEntry(field: FieldMarker[]): FieldMarker[] {
        const entry = new Map<string, { id: string; path: PreviewPath; member: FieldMarker[] }>();
        for (const item of field) {
            // each position of a list in the path (not the last - a text of a field of type lines is the entry itself)
            item.path.forEach((key, index) => {
                if (typeof key !== "number" || index === 0 || index === item.path.length - 1) {
                    return;
                }
                const path = item.path.slice(0, index + 1);
                const name = `${item.id} ${JSON.stringify(path)}`;
                const current = entry.get(name) ?? { id: item.id, path, member: [] };
                current.member.push(item);
                entry.set(name, current);
            });
        }
        const result: FieldMarker[] = [];
        for (const { id, path, member } of entry.values()) {
            const other = field.filter(item => item.id === id && !member.includes(item));
            const card = page?.marker.find(marker => marker.id === id) ?? null;
            const node = member.map(item => item.range?.commonAncestorContainer ?? item.element);
            // by its type, not instanceof: the nodes are of the window of the iframe
            let element: HTMLElement | null = node[0]?.nodeType === Node.ELEMENT_NODE ? node[0] as HTMLElement : node[0]?.parentElement ?? null;
            while (element && !node.every(item => element!.contains(item))) {
                element = element.parentElement;
            }
            if (!element || owns(element, other) || (card && !within(card, element))) {
                continue;
            }
            // as far up as it holds nothing else of its card - e.g. the icon of the notification as well
            while (element.parentElement && !owns(element.parentElement, other) && (!card || within(card, element.parentElement))) {
                element = element.parentElement;
            }
            result.push({ id, path, kind: "entry", range: null, element, editable: false });
        }
        return result;
    }

    /**
     * whether an element holds one of the fields
     */
    function owns(element: Element, field: FieldMarker[]): boolean {
        return field.some(item => element.contains(item.range?.commonAncestorContainer ?? item.element));
    }

    /**
     * whether a node is part of a card - between the comments around it
     */
    function within(card: CardMarker, node: Node): boolean {
        return !!(card.start.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING) && !!(card.end.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_PRECEDING);
    }

    /**
     * the innermost card a node of the page is part of
     */
    function findCard(node: Node | null): CardMarker | null {
        if (!page || !node) {
            return null;
        }
        for (let index = page.marker.length - 1; index >= 0; index--) {
            if (within(page.marker[index]!, node)) {
                return page.marker[index]!;
            }
        }
        return null;
    }

    /**
     * the field a node of the page is part of - a text before an element with one in an attribute before an entry of
     * a list, the innermost one of each
     */
    function findField(node: Node | null): FieldMarker | null {
        if (!page || !node) {
            return null;
        }
        for (const kind of ["text", "attribute", "entry"] as const) {
            let found: FieldMarker | null = null;
            for (const item of page.field) {
                if (item.kind === kind && item.element.contains(node) && (!found || found.element.contains(item.element))) {
                    found = item;
                }
            }
            if (found) {
                return found;
            }
        }
        return null;
    }

    /**
     * the box around the elements of a card - not what lies outside of them (e.g. the closed menu of a header), which
     * the range of the card counts as well. the range, where its elements have no box
     */
    function getCardRect(card: CardMarker): DOMRect {
        const range = card.start.ownerDocument.createRange();
        range.setStartAfter(card.start);
        range.setEndBefore(card.end);
        const box: DOMRect[] = [];
        for (let node = card.start.nextSibling; node && node !== card.end; node = node.nextSibling) {
            const part = card.start.ownerDocument.createRange();
            part.selectNode(node);
            const rect = node.nodeType === Node.ELEMENT_NODE ? (node as Element).getBoundingClientRect() : part.getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0) {
                box.push(rect);
            }
        }
        if (box.length === 0) {
            return range.getBoundingClientRect();
        }
        const left = Math.min(...box.map(rect => rect.left));
        const top = Math.min(...box.map(rect => rect.top));
        return new DOMRect(left, top, Math.max(...box.map(rect => rect.right)) - left, Math.max(...box.map(rect => rect.bottom)) - top);
    }

    /**
     * where a card or field is in the window of the preview - null for one that shows nothing (e.g. only styles, or
     * hidden)
     */
    function getRect(target: CardMarker | FieldMarker): DOMRect | null {
        let rect: DOMRect;
        if ("start" in target) {
            rect = getCardRect(target);
        } else {
            rect = target.kind === "text" && !target.editable && target.range ? target.range.getBoundingClientRect() : target.element.getBoundingClientRect();
        }
        return rect.width === 0 && rect.height === 0 ? null : rect;
    }

    /**
     * an element of the outlines, styled by itself - as the content security policy of the website may not allow a
     * style element
     */
    function createElement<K extends keyof HTMLElementTagNameMap>(document: Document, tag: K, style: Record<string, string>): HTMLElementTagNameMap[K] {
        const element = document.createElement(tag);
        for (const [name, value] of Object.entries(style)) {
            element.style.setProperty(name, value, "important");
        }
        return element;
    }

    /**
     * the outlines on a page - a host of its own at the end of the document, its shadow root keeps the styles of the
     * website out
     */
    function createOverlay(document: Document) {
        const host = createElement(document, "div", {
            position: "fixed",
            inset: "0",
            margin: "0",
            padding: "0",
            border: "0",
            "pointer-events": "none",
            "z-index": "2147483647",
            display: "block",
            background: "none"
        });
        host.dataset.hubsomePreviewCard = "";
        const root = host.attachShadow({ mode: "open" });
        const outline = {
            position: "absolute",
            display: "none",
            "box-sizing": "border-box",
            "border-style": "solid",
            "border-color": outlineColor,
            "border-radius": "2px",
            "pointer-events": "none"
        };
        const outlineHover = createElement(document, "div", { ...outline, "border-style": "dashed" });
        const outlineSelected = createElement(document, "div", { ...outline, background: "rgb(37 99 235 / 0.06)" });
        const outlineField = createElement(document, "div", { ...outline, background: "rgb(37 99 235 / 0.1)" });
        const label = createElement(document, "button", {
            position: "absolute",
            display: "none",
            margin: "0",
            border: "0",
            "border-radius": "2px",
            color: "#fff",
            background: outlineColor,
            "font-family": "system-ui, sans-serif",
            "font-weight": "600",
            "line-height": "1.4",
            "white-space": "nowrap",
            cursor: "pointer",
            "pointer-events": "auto"
        });
        label.type = "button";
        label.addEventListener("click", (event) => {
            event.preventDefault();
            event.stopPropagation();
            const hover = page?.hover;
            if (hover?.field) {
                option.onPickField(hover.field.id, hover.field.path, "title", hover.field.block ?? null);
            } else if (hover) {
                option.onPick(hover.card.id, "title");
            }
        });
        root.append(outlineSelected, outlineHover, outlineField, label);
        document.documentElement.appendChild(host);
        return { host, outlineHover, outlineSelected, outlineField, label };
    }

    /**
     * the field of the card picked in the editor - the one of its path, else the entry it is part of
     */
    function getSelectedField(): FieldMarker | null {
        // the text of a card of text is the card itself
        if (!page || !selected?.path?.length) {
            return null;
        }
        const key = JSON.stringify(selected.path);
        const candidate = page.field.filter(item => item.id === selected!.id);
        // a text in markdown is all of its blocks
        const block = candidate.filter(item => item.block !== undefined && JSON.stringify(item.path) === key);
        if (block.length > 1) {
            const range = block[0]!.element.ownerDocument.createRange();
            range.setStartBefore(block[0]!.element);
            range.setEndAfter(block[block.length - 1]!.element);
            return { ...block[0]!, range, editable: false };
        }
        return candidate.find(item => JSON.stringify(item.path) === key)
            ?? candidate.find(item => item.kind === "entry" && key.startsWith(`${JSON.stringify(item.path).slice(0, -1)},`))
            ?? null;
    }

    /**
     * draws the outlines where their cards and fields are now - after scrolling, a change of the layout or another one
     */
    function draw() {
        if (!page) {
            return;
        }
        const scale = option.getScale() || 1;
        const border = `${2 / scale}px`;
        const selectedCard = selected ? page.marker.find(card => card.id === selected!.id) ?? null : null;
        place(page.outlineSelected, selectedCard ? getRect(selectedCard) : null, border);
        const hover = page.editing ? null : page.hover;
        place(page.outlineHover, hover && hover.card !== selectedCard ? getRect(hover.card) : null, border);
        const field = page.editing ?? hover?.field ?? getSelectedField();
        place(page.outlineField, field ? getRect(field) : null, `${1 / scale}px`);
        const labelRect = hover ? getRect(hover.field ?? hover.card) : null;
        const title = hover ? option.getTitle(hover.card.id) : null;
        const fieldLabel = hover?.field ? option.getFieldLabel(hover.field.id, hover.field.path) : null;
        if (!labelRect || !title) {
            page.label.style.setProperty("display", "none", "important");
            return;
        }
        page.label.textContent = fieldLabel ? `${title} › ${fieldLabel}` : title;
        page.label.title = option.getPickLabel();
        page.label.style.setProperty("font-size", `${12 / scale}px`, "important");
        page.label.style.setProperty("padding", `${2 / scale}px ${6 / scale}px`, "important");
        page.label.style.setProperty("display", "block", "important");
        // above the card or field, within it where the window ends above it
        const height = page.label.offsetHeight;
        page.label.style.setProperty("left", `${Math.max(0, labelRect.left)}px`, "important");
        page.label.style.setProperty("top", `${labelRect.top - height >= 0 ? labelRect.top - height : Math.max(0, labelRect.top)}px`, "important");
    }

    /**
     * an outline around a rect of the window - hidden without one
     */
    function place(element: HTMLElement, rect: DOMRect | null, border: string) {
        if (!rect) {
            element.style.setProperty("display", "none", "important");
            return;
        }
        element.style.setProperty("display", "block", "important");
        element.style.setProperty("border-width", border, "important");
        element.style.setProperty("left", `${rect.left}px`, "important");
        element.style.setProperty("top", `${rect.top}px`, "important");
        element.style.setProperty("width", `${rect.width}px`, "important");
        element.style.setProperty("height", `${rect.height}px`, "important");
    }

    /**
     * draws the outlines once before the next frame - scrolling calls this often
     */
    function scheduleDraw() {
        if (!page || drawRequest) {
            return;
        }
        drawRequest = page.frameWindow.requestAnimationFrame(() => {
            drawRequest = 0;
            draw();
        });
    }

    /**
     * scrolls the preview to a card or field it does not show in full - near the top of the window, where it is higher
     * than it
     */
    function reveal(target: CardMarker | FieldMarker) {
        if (!page) {
            return;
        }
        const rect = getRect(target);
        const height = page.frameWindow.innerHeight;
        if (!rect || (rect.top >= 0 && rect.bottom <= height)) {
            return;
        }
        const offset = rect.height < height * 0.8 ? (height - rect.height) / 3 : height * 0.1;
        page.frameWindow.scrollTo({ top: page.frameWindow.scrollY + rect.top - offset, behavior: "smooth" });
    }

    /**
     * edits a text where it is: the caret where it was clicked, each change given to the editor. enter or leaving it
     * takes it, escape the text it had. a block of a text in markdown gives the whole text, with its source replaced. in
     * an entry of a list, enter goes on in a new one after it - an empty one is taken out once it is left
     */
    function edit(item: FieldMarker, at: MouseEvent | "start" | "end") {
        if (!page) {
            return;
        }
        const current = page;
        const element = item.element;
        const original = Array.from(element.childNodes, node => node.cloneNode(true));
        const { block } = item;
        const text = block ? getBlockText(item)! : null;
        const part = block ? matchBlockPart(Array.from(element.querySelectorAll("*")), block.part)! : null;
        let changed = false;
        /** whether the entry was divided by enter - its first part may be empty */
        let divided = false;
        current.editing = item;
        element.contentEditable = "plaintext-only";
        element.focus({ preventScroll: true });
        const document = element.ownerDocument;
        const caret = typeof at === "string" ? null : document.caretPositionFromPoint?.(at.clientX, at.clientY);
        const selection = current.frameWindow.getSelection();
        if (typeof at === "string") {
            selection?.selectAllChildren(element);
            selection?.[at === "start" ? "collapseToStart" : "collapseToEnd"]();
        } else if (selection && caret && element.contains(caret.offsetNode)) {
            selection.collapse(caret.offsetNode, caret.offset);
        }
        // a text of one line, also one that is pasted - with the spaces the browser types as non-breaking ones
        const write = (done: boolean) => {
            if (!block) {
                option.onText(item.id, item.path, (element.textContent ?? "").replace(/\u00a0/g, " ").replace(/\s*\n\s*/g, " "), done, null);
                return;
            }
            const source = changed ? toBlockMarkdown(element, block, part!) : block.source;
            if (done && changed) {
                keepBlock(current.field, item, source, part!);
            }
            option.onText(item.id, item.path, text!.slice(0, block.start) + source + text!.slice(block.start + block.source.length), done, { start: block.start, source });
        };
        /** where the last text was typed, and whether its character gets a closing one */
        let typed: { node: Text; offset: number } | null = null;
        let close = false;
        /** the text a closing character was added to - the formatting around the caret is made with its first letter */
        let paired: Text | null = null;
        /**
         * the text the caret is in - null in code, or in a text that is not markdown
         */
        const readCaret = (): { node: Text; offset: number } | null => {
            const node = selection?.focusNode;
            return block && selection?.isCollapsed && node?.nodeType === Node.TEXT_NODE && element.contains(node) && !node.parentElement?.closest("code")
                ? { node: node as Text, offset: selection.focusOffset } : null;
        };
        /**
         * makes the formatting typed before a position its element - the caret goes on after it, or `inside` at its end
         */
        const format = (node: Text, offset: number, inside: boolean = false): boolean => {
            const found = readTypedFormat(node.data.slice(0, offset));
            // a link within a link is none
            if (!found || (found.tag === "a" && node.parentElement?.closest("a"))) {
                return false;
            }
            const child = document.createElement(found.tag);
            child.textContent = found.text;
            if (found.tag === "a") {
                child.setAttribute("href", found.close.slice(2, -1));
            }
            const rest = node.splitText(offset);
            node.deleteData(offset - found.length, found.length);
            // a character without a width holds the caret outside of the element
            rest.insertData(0, "\u200b");
            rest.before(child);
            part!.set(child, { tag: child.tagName, open: found.open, close: found.close });
            typed = null;
            if (inside) {
                selection?.collapse(child.firstChild, found.text.length);
            } else {
                selection?.collapse(rest, 1);
            }
            return true;
        };
        /**
         * the innermost formatting the caret is in, e.g. a bold text - `end` only if the caret is at its end
         */
        const getFormat = (end: boolean, selector: string = "strong, b, em, i, del, s, code, a"): Element | null => {
            const node = selection?.focusNode;
            const found = (node?.nodeType === Node.ELEMENT_NODE ? node as Element : node?.parentElement)?.closest(selector);
            if (!block || !selection || !node || !found || found === element || !element.contains(found)) {
                return null;
            }
            const rest = document.createRange();
            rest.selectNodeContents(found);
            rest.setStart(node, selection.focusOffset);
            return !end || (selection.isCollapsed && !rest.toString().replace(/\u200b/g, "")) ? found : null;
        };
        /**
         * sets the caret after a formatting, so what is typed is not a part of it - also where no text follows it
         */
        const leaveFormat = (child: Element) => {
            let next = child.nextSibling;
            if (next?.nodeType !== Node.TEXT_NODE) {
                next = document.createTextNode("");
                child.after(next);
            }
            if (!(next as Text).data.startsWith("\u200b")) {
                (next as Text).insertData(0, "\u200b");
            }
            selection?.collapse(next, 1);
        };
        /**
         * leaves the formatting whose closing characters were typed at its end, e.g. the `**` of a bold text
         */
        const leaveTyped = (): boolean => {
            const child = getFormat(true);
            const node = selection?.focusNode;
            const end = child ? part!.get(child)?.close : null;
            if (!child || !end || child.tagName === "A" || node?.nodeType !== Node.TEXT_NODE) {
                return false;
            }
            const offset = selection!.focusOffset;
            if (!(node as Text).data.slice(0, offset).endsWith(end) || offset === end.length) {
                return false;
            }
            (node as Text).deleteData(offset - end.length, end.length);
            leaveFormat(child);
            return true;
        };
        /**
         * bold or italic by its shortcut: the text that is selected, or what is typed next. a formatting the caret is in
         * is left at its end, and taken away otherwise
         */
        const toggleFormat = (tag: "strong" | "em") => {
            const current = getFormat(false, tag === "strong" ? "strong, b" : "em, i");
            if (!selection?.rangeCount || getFormat(false, "code")) {
                return;
            }
            if (current && getFormat(true, tag === "strong" ? "strong, b" : "em, i") && normalize(current.textContent ?? "")) {
                leaveFormat(current);
                return;
            }
            const range = selection.getRangeAt(0);
            if (current) {
                const { startContainer, startOffset, endContainer, endOffset } = range;
                current.replaceWith(...current.childNodes);
                if (startContainer !== current && endContainer !== current) {
                    selection.setBaseAndExtent(startContainer, startOffset, endContainer, endOffset);
                }
            } else {
                // a part of another formatting is not divided
                if (!element.contains(range.commonAncestorContainer) || range.startContainer.parentNode !== range.endContainer.parentNode) {
                    return;
                }
                const child = document.createElement(tag);
                const marker = tag === "strong" ? "**" : "*";
                child.append(range.extractContents());
                if (!child.textContent) {
                    child.textContent = "\u200b";
                }
                range.insertNode(child);
                part!.set(child, { tag: child.tagName, open: marker, close: marker });
                selection.selectAllChildren(child);
                if (child.textContent === "\u200b") {
                    selection.collapseToEnd();
                }
            }
            changed = true;
            write(false);
        };
        const handleBeforeInput = (input: InputEvent) => {
            close = false;
            const caret = readCaret();
            if (input.inputType !== "insertText" || input.data?.length !== 1 || input.isComposing) {
                return;
            }
            if (!caret) {
                // an empty block has no text yet
                close = !!block && !element.textContent && getPairAction(input.data, "", "") === "close";
                return;
            }
            const before = caret.node.data.slice(0, caret.offset);
            const after = caret.node.data.slice(caret.offset);
            const action = getPairAction(input.data, before, after);
            close = action === "close";
            if (action === "skip") {
                input.preventDefault();
                selection?.collapse(caret.node, caret.offset + 1);
                if (format(caret.node, caret.offset + 1)) {
                    changed = true;
                    write(false);
                }
            }
        };
        const handleInput = (event: Event) => {
            const caret = readCaret();
            const { data } = event as InputEvent;
            typed = caret;
            if (caret && close && data) {
                caret.node.insertData(caret.offset, getClosing(data));
                selection?.collapse(caret.node, caret.offset);
                paired = caret.node;
            } else if (data && !leaveTyped() && caret) {
                const end = paired === caret.node ? /^(?:\*{1,2}|_{1,2}|`)/.exec(caret.node.data.slice(caret.offset))?.[0].length : null;
                // the formatting is shown from its first letter on
                if (!end || !/[^\s*_`]/.test(data) || !format(caret.node, caret.offset + end, true)) {
                    format(caret.node, caret.offset);
                }
            }
            close = false;
            changed = true;
            write(false);
        };
        /**
         * a formatting whose closing characters were added, but that was not left by typing them
         */
        const formatTyped = () => {
            const end = typed && element.contains(typed.node) ? /^(?:\*{1,2}|_{1,2}|~~|`|\))/.exec(typed.node.data.slice(typed.offset))?.[0].length : null;
            if (typed && end) {
                format(typed.node, typed.offset + end);
            }
        };
        const isEmptyEntry = () => block?.kind === "item" && !normalize(element.textContent ?? "");
        const handleKey = (key: KeyboardEvent) => {
            // a space is typed by itself: in a question (summary) or a button the browser takes it to open or press it
            if (key.key === " " && key.type === "keydown") {
                key.preventDefault();
                // a marker with a space after it formats nothing - the closing one after it goes
                const caret = readCaret();
                if (caret && isLoneMarker(caret.node.data.slice(0, caret.offset), caret.node.data.slice(caret.offset))) {
                    caret.node.deleteData(caret.offset, 1);
                }
                document.execCommand("insertText", false, " ");
            } else if (key.key === " ") {
                key.preventDefault();
            } else if (key.type !== "keydown" || key.isComposing) {
                // the key that began this entry is released in it, and one that ends a composition is a part of it
                return;
            } else if (key.key === "Enter") {
                key.preventDefault();
                formatTyped();
                const entry = block && !key.shiftKey && !isEmptyEntry() && isEntry(text!, block) ? divideEntry(item, part!) : null;
                divided = !!entry;
                changed ||= divided;
                element.blur();
                if (entry) {
                    addEntry(current.field, item, entry);
                }
            } else if (block && (key.metaKey || key.ctrlKey) && !key.altKey && !key.shiftKey && /^[bi]$/i.test(key.key)) {
                key.preventDefault();
                toggleFormat(key.key.toLowerCase() === "b" ? "strong" : "em");
            } else if (key.key === "ArrowRight" && !key.shiftKey && !key.altKey && !key.metaKey && !key.ctrlKey && getFormat(true)) {
                // the end of a formatting and the start of the text after it look the same
                key.preventDefault();
                leaveFormat(getFormat(true)!);
            } else if (key.key === "Backspace" && isEmptyEntry()) {
                key.preventDefault();
                const before = element.closest("li")?.previousElementSibling;
                const previous = current.field.findLast(field => field.editable && field.block && before?.contains(field.element));
                element.blur();
                if (previous && getBlockText(previous) !== null) {
                    edit(previous, "end");
                }
            } else if (key.key === "Escape") {
                key.preventDefault();
                element.replaceChildren(...original);
                typed = null;
                changed = false;
                element.blur();
            }
        };
        const handleBlur = () => {
            formatTyped();
            element.removeEventListener("beforeinput", handleBeforeInput);
            element.removeEventListener("input", handleInput);
            element.removeEventListener("keydown", handleKey);
            element.removeEventListener("keyup", handleKey);
            element.removeAttribute("contenteditable");
            current.editing = null;
            if (divided || !isEmptyEntry() || !takeOutEntry(current.field, item, text!)) {
                write(true);
            }
            draw();
        };
        element.addEventListener("beforeinput", handleBeforeInput);
        element.addEventListener("input", handleInput);
        element.addEventListener("keydown", handleKey);
        element.addEventListener("keyup", handleKey);
        element.addEventListener("blur", handleBlur, { once: true });
        option.onPickField(item.id, item.path, "edit", block ?? null);
        draw();
    }

    /**
     * divides an entry of a list at the caret: what is after it, and what is within the entry (e.g. another list), goes
     * to a new one - null for one whose text is not right within its element
     */
    function divideEntry(item: FieldMarker, part: Map<Element, PreviewPart>): { element: HTMLElement; part: Map<Element, PreviewPart>; nested: boolean } | null {
        const { element } = item;
        const entry = element.closest("li");
        const selection = page?.frameWindow.getSelection();
        if (!entry || (element !== entry && element.parentElement !== entry) || !selection?.rangeCount || !element.contains(selection.anchorNode)) {
            return null;
        }
        const range = selection.getRangeAt(0);
        range.deleteContents();
        // the elements around the caret are in both entries, each with the same source
        const around: Element[] = [];
        for (let node: Node | null = range.startContainer; node && node !== element; node = node.parentNode) {
            if (node.nodeType === Node.ELEMENT_NODE) {
                around.push(node as Element);
            }
        }
        range.setEnd(element, element.childNodes.length);
        const rest = range.extractContents();
        const restPart = new Map<Element, PreviewPart>();
        for (const child of rest.querySelectorAll("*")) {
            if (child.tagName !== "BR" && !child.textContent) {
                child.remove();
                continue;
            }
            const source = part.get(child) ?? part.get(around.find(parent => parent.tagName === child.tagName)!);
            restPart.set(child, source ?? { tag: child.tagName, open: "", close: "" });
        }
        const next = entry.cloneNode(false) as HTMLElement;
        next.removeAttribute("id");
        const target = element === entry ? next : element.cloneNode(false) as HTMLElement;
        target.removeAttribute("contenteditable");
        if (!normalize(rest.textContent ?? "")) {
            // keeps the empty line open
            const line = element.ownerDocument.createElement("br");
            rest.replaceChildren(line);
            restPart.clear();
            restPart.set(line, { tag: "BR", open: "", close: "" });
        }
        target.append(rest);
        let nested = false;
        if (element !== entry) {
            const checkbox = entry.querySelector(":scope > input[type=checkbox]")?.cloneNode() as HTMLInputElement | undefined;
            checkbox?.removeAttribute("checked");
            next.append(...(checkbox ? [checkbox, " "] : []), target);
            while (element.nextSibling) {
                nested ||= element.nextSibling.nodeType === Node.ELEMENT_NODE;
                next.append(element.nextSibling);
            }
        }
        entry.after(next);
        return { element: target, part: restPart, nested };
    }

    /**
     * writes the new entry after the one it was divided from, and goes on in it
     */
    function addEntry(field: FieldMarker[], item: FieldMarker, entry: NonNullable<ReturnType<typeof divideEntry>>) {
        const text = option.getFieldText(item.id, item.path);
        const block = item.block!;
        const source = toBlockMarkdown(entry.element, block, entry.part);
        const result = text ? insertEntry(text, block, source, entry.element.tagName === "P", entry.nested) : null;
        if (!text || !result) {
            return;
        }
        moveBlock(field, item, result.text.length - text.length);
        const next: FieldMarker = {
            ...item,
            range: null,
            element: entry.element,
            editable: true,
            block: { start: result.start, source, kind: "item", part: Array.from(entry.element.querySelectorAll("*"), element => entry.part.get(element)!) }
        };
        field.splice(field.indexOf(item) + 1, 0, next);
        option.onText(item.id, item.path, result.text, false, next.block!);
        edit(next, "start");
    }

    /**
     * takes an empty entry out of its list - not one with something else in it, e.g. another list
     */
    function takeOutEntry(field: FieldMarker[], item: FieldMarker, text: string): boolean {
        const entry = item.element.closest("li");
        if (!entry || normalize(entry.textContent ?? "") || entry.querySelector("ul, ol, img")) {
            return false;
        }
        const result = removeEntry(text, item.block!, item.element.tagName === "P");
        if (result === null) {
            return false;
        }
        moveBlock(field, item, result.length - text.length);
        field.splice(field.indexOf(item), 1);
        entry.remove();
        option.onText(item.id, item.path, result, true, null);
        return true;
    }

    /**
     * moves the blocks after one in the same text, whose length changed by `length`
     */
    function moveBlock(field: FieldMarker[], item: FieldMarker, length: number) {
        const key = JSON.stringify(item.path);
        for (const other of field) {
            if (other !== item && other.block && other.block.start > item.block!.start && other.id === item.id && JSON.stringify(other.path) === key) {
                other.block.start += length;
            }
        }
    }

    /**
     * the source of a block after it was edited - the ones after it in the same text move, so they can be edited before
     * the preview is loaded again
     */
    function keepBlock(field: FieldMarker[], item: FieldMarker, source: string, part: NonNullable<ReturnType<typeof matchBlockPart>>) {
        moveBlock(field, item, source.length - item.block!.source.length);
        // the line break the browser holds a space at the end with
        for (const line of source ? item.element.querySelectorAll("br") : []) {
            if (!part.has(line)) {
                line.remove();
            }
        }
        const element = Array.from(item.element.querySelectorAll("*"));
        item.block = { ...item.block!, source, part: element.map(entry => part.get(entry) ?? { tag: entry.tagName, open: "", close: "" }) };
        // not an element the browser made anew, which has no source, nor a paragraph that became another block - the
        // preview knows them once it is loaded again
        item.editable = element.every(entry => part.has(entry))
            && !(item.block.kind === "paragraph" && /^(#{1,6}\s|>|[-+*]\s|\d{1,9}[.)]\s|([-_*=])\2{2,}$)/.test(source));
    }

    return {
        attach(frameWindow) {
            const document = frameWindow.document;
            // one asked for on the page before is not drawn any more
            drawRequest = 0;
            const marker = readMarker(document);
            // the marks of the texts are taken out also of a page without cards
            const text = readField(document);
            if (marker.length === 0) {
                page = null;
                return;
            }
            page = { frameWindow, marker, field: text, hover: null, editing: null, ...createOverlay(document) };
            page.field = [...text, ...readEntry(text)];
            const current = page;
            document.addEventListener("mouseover", (event) => {
                // the title of the card - it is outside of the card, the card under it stays
                if (event.target === current.host || current.editing) {
                    return;
                }
                const field = findField(event.target as Node);
                const card = field ? current.marker.find(item => item.id === field.id) ?? null : findCard(event.target as Node);
                if (card?.id !== current.hover?.card.id || field !== current.hover?.field) {
                    current.hover = card ? { card, field } : null;
                    draw();
                }
            }, { passive: true });
            document.addEventListener("mouseout", (event) => {
                if (!event.relatedTarget && !current.editing) {
                    current.hover = null;
                    draw();
                }
            }, { passive: true });
            // before the website and the preview act on it (e.g. a link that is followed, a question that opens)
            frameWindow.addEventListener("click", (event) => {
                const target = event.target as Element | null;
                if (!target || target === current.host || event.defaultPrevented) {
                    return;
                }
                if (current.editing?.element.contains(target)) {
                    event.preventDefault();
                    return;
                }
                // the text edited before is taken first - the sources after it move
                current.editing?.element.blur();
                const field = findField(target);
                // a block that is not edited here may hold anything, e.g. the form of a partial
                if (field?.block !== undefined && !field.editable && target.closest?.(interactive)) {
                    return;
                }
                // a text is the text, also in a link - other fields and cards leave the links and controls as they are
                if (field?.kind === "text") {
                    event.preventDefault();
                    event.stopPropagation();
                    if (field.editable && (!field.block || getBlockText(field) !== null)) {
                        edit(field, event);
                    } else {
                        option.onPickField(field.id, field.path, "content", field.block ?? null);
                    }
                    return;
                }
                if (target.closest?.(interactive)) {
                    return;
                }
                if (field) {
                    option.onPickField(field.id, field.path, "content", null);
                    return;
                }
                const card = findCard(target);
                if (card) {
                    option.onPick(card.id, "content");
                }
            }, true);
            frameWindow.addEventListener("scroll", scheduleDraw, { passive: true });
            frameWindow.addEventListener("resize", scheduleDraw, { passive: true });
            // images and fonts that load later move the cards
            new (frameWindow as typeof window).ResizeObserver(scheduleDraw).observe(document.documentElement);
            draw();
        },
        select(id, scroll, path = null) {
            selected = id ? { id, path } : null;
            draw();
            const target = getSelectedField() ?? (id && page ? page.marker.find(entry => entry.id === id) : null);
            if (target && scroll) {
                reveal(target);
            }
        },
        getFirst() {
            return page?.marker[0]?.id ?? null;
        },
        isEditing() {
            return !!page?.editing;
        }
    };
}

/**
 * a text as it is compared with the one shown - without the white space at its ends and with one space for many
 */
function normalize(text: string): string {
    return text.replace(/\u200b/g, "").replace(/\s+/g, " ").trim();
}
