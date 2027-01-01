/**
 * the preview of the content of a page or post (page/edit, post/edit, partial content-preview): the website in an
 * iframe beside the editor, with the cards as they are in the editor (see site-preview). a template (template/edit)
 * has the same preview: the template rendered with example data by the backend, in a sandbox - its cards are not
 * linked, as the iframe can not be read. a partial of the website is shown on a page that uses it, which the preview
 * scrolls to it (data-content-preview-partial) - its cards are linked as the ones of a page. the view opens with the
 * content kept for the preview by the listener shared/preview-content (event init), and every change of the editor
 * (`editor-change` of editor.ts) is sent to it again - it calls `window.updateContentPreview` with the address of the
 * item, which loads it with the parameter of the preview. nothing is saved
 *
 * the preview is shown between the editor and its settings (split) or instead of them (only), at the width of a
 * desktop, a tablet or a phone - a website wider than the room it has is scaled down, so it shows the layout of that
 * width. the choice is kept in the config of the user for the next item (`layout.editor.preview`, read from the
 * partial)
 *
 * a card of the preview and its card in the editor are linked (see content-preview-card): a card or a field clicked in
 * the preview is shown in the editor, the card and field the user works on in the editor are outlined in the preview. a
 * text edited in the preview is written into its field, the lines of one in markdown are marked there (see
 * markdown-mark) - the preview is loaded again once the user left it. on a small screen, where the page scrolls the
 * editor and the preview as one, the preview stays where it is: only a click on the title of a card or field leaves it
 * for the editor
 */
import { createPreviewCard, type PreviewPath, type PreviewPick } from "./content-preview-card.js";
import type { PreviewBlock } from "./markdown-block.js";
import { clearMarkdownMark, markMarkdown, revealRange } from "./markdown-mark.js";
import { createSitePreview } from "./site-preview.js";

type Mode = "off" | "split" | "only";
type Width = "desktop" | "tablet" | "mobile";

/** the width of the window the website is shown in - a desktop is at least as wide, it takes the room it has */
const viewportWidth: Record<Width, number> = {
    desktop: 1280,
    tablet: 768,
    mobile: 390
};

/** the preview of the item of the view - as the config of the user has it, read once from the first view with one */
let state: { mode: Mode; width: Width; shown: Exclude<Mode, "off"> } = { mode: "off", width: "desktop", shown: "split" };
/** whether `state` was read from a view - from then on the page knows it best, a view rendered anew may be older */
let stateRead = false;

/** the address of the item and the content last sent for it - set by the listener, reset by a view rendered anew */
let address: string | null = null;
let contentSent: string | null = null;
/** whether the user changed the content - the editor builds its value once it starts as well, which is no change */
let edited = false;
/** the id of the card the user works on - outlined in the preview */
let cardSelected: string | null = null;
/** the address the preview is loaded at again once the user left the text edited in it */
let addressPending: string | null = null;
/** the page the preview was scrolled to its partial on - it keeps its position when it is loaded again */
let partialShown: string | null = null;

/**
 * the preview of the content of the view, if it has one - also of a view a refresh renders anew
 */
export function initializeContentPreview() {
    const card = createPreviewCard({
        getTitle(id) {
            const element = getCardElement(id);
            return element?.closest(".editor-card-container")?.querySelector(":scope > .editor-card-header .title")?.textContent?.trim() || null;
        },
        getFieldLabel(id, path) {
            const element = getCardElement(id);
            return element ? describeField(element, path) : null;
        },
        getFieldText(id, path) {
            const element = getCardElement(id);
            // the text of a card of text
            if (path.length === 0) {
                return element?.dataset.type?.startsWith("markdown") ? element.querySelector<HTMLInputElement>(":scope > input.data-card")?.value || null : null;
            }
            if (element?.dataset.kind !== "form") {
                return null;
            }
            try {
                let value: unknown = JSON.parse(element.querySelector<HTMLInputElement>(":scope > input.data-card")?.value || "null");
                for (const key of path) {
                    value = value && typeof value === "object" ? (value as Record<string | number, unknown>)[key] : undefined;
                }
                return typeof value === "string" ? value : null;
            } catch {
                return null;
            }
        },
        onPick: (id, by) => pickCard(id, by),
        onPickField: (id, path, by, block) => pickCard(id, by, path, block),
        onText(id, path, text, done, block) {
            edited = true;
            getCardElement(id)?.dispatchEvent(new CustomEvent("editor-card-text", { detail: { path, text, done } }));
            // the editor shows its text anew
            if (block) {
                markBlock(id, path, block);
            }
            if (done) {
                clearMarkdownMark(1000);
            }
            // a change that came while the text was edited - not if the user goes on with the next text at once
            if (done) {
                window.setTimeout(() => {
                    if (card.isEditing()) {
                        return;
                    }
                    if (addressPending && state.mode !== "off") {
                        preview.update(addressPending);
                    }
                    addressPending = null;
                }, 300);
            }
        },
        getScale() {
            const frame = getPanel()?.querySelector<HTMLIFrameElement>("iframe[data-content-preview-frame]");
            return frame && frame.offsetWidth > 0 ? frame.getBoundingClientRect().width / frame.offsetWidth : 1;
        },
        getPickLabel() {
            return getPanel()?.dataset.textPick ?? "";
        }
    });
    const preview = createSitePreview({
        selector: "iframe[data-content-preview-frame]",
        queryName: "@hubsome-content-preview",
        queryNameKept: "@hubsome-template-preview",
        onLoad(frameWindow) {
            card.attach(frameWindow);
            const partial = getPanel()?.hasAttribute("data-content-preview-partial") ? frameWindow.location.pathname + frameWindow.location.search : null;
            if (partial) {
                cardSelected ??= card.getFirst();
            }
            card.select(cardSelected, partial !== null && partial !== partialShown);
            partialShown = partial;
        }
    });
    window.updateContentPreview = (url) => {
        const panel = getPanel();
        // an item without an address has no page to show - the panel says why
        panel?.toggleAttribute("data-empty", url === null);
        panel?.querySelector<HTMLElement>("[data-content-preview-empty]")?.toggleAttribute("hidden", url !== null);
        if (url === null) {
            address = null;
            return;
        }
        address = url;
        const target = getAddress() ?? url;
        // not while the user edits a text in the preview - it would lose it
        if (card.isEditing()) {
            addressPending = target;
        } else if (state.mode !== "off") {
            preview.update(target);
        }
    };

    /**
     * the address the preview shows: the item chosen to show a render template with (a page), else the item itself
     */
    function getAddress(): string | null {
        return getPanel()?.querySelector<HTMLSelectElement>("select[data-content-preview-item]")?.value || address;
    }

    // a page shown with another item it is the render template of
    document.addEventListener("change", (event) => {
        if ((event.target as Element | null)?.matches?.("select[data-content-preview-item]") && state.mode !== "off") {
            const target = getAddress();
            if (target) {
                preview.update(target);
            }
        }
    });

    // the form of an item of a custom resource (data-content-preview-form): every value of it is sent to the preview -
    // an input, a choice, an editor field or a multi select (whose hidden input changes without an event)
    for (const type of ["input", "change", "editor-change", "click"]) {
        document.addEventListener(type, (event) => {
            const panel = getPanel();
            const target = event.target as Element | null;
            if (!panel?.hasAttribute("data-content-preview-form") || !target?.closest || panel.contains(target)
                || target.closest("form") !== panel.closest("form")) {
                return;
            }
            if (type === "click" && !target.closest(".multi-select .item")) {
                return;
            }
            // the editors write their value once they are set up, which is no change
            if (type === "editor-change" && !edited) {
                return;
            }
            edited = true;
            panel.querySelector("[data-content-preview-trigger]")?.dispatchEvent(new Event("input"));
        });
    }

    // a change of the content editor of the view, by the user - sent to the preview (the listener waits for a pause)
    document.addEventListener("editor-change", (event) => {
        const editor = event.target as HTMLElement;
        const panel = getPanel();
        const input = editor.querySelector<HTMLInputElement>(':scope > input[type=hidden][name="content"]');
        if (!panel || !input || !edited || editor.closest("form") !== panel.closest("form") || input.value === contentSent) {
            return;
        }
        contentSent = input.value;
        panel.querySelector("[data-content-preview-trigger]")?.dispatchEvent(new Event("input"));
    });
    // a value of the view the preview renders as well, besides the content (`data-content-preview-source`, e.g.
    // "Inline CSS" of a template) - sent to it at once
    document.addEventListener("change", (event) => {
        const panel = getPanel();
        const source = (event.target as Element | null)?.closest?.("[data-content-preview-source]");
        if (!panel || !source || source.closest("form") !== panel.closest("form")) {
            return;
        }
        edited = true;
        panel.querySelector("[data-content-preview-trigger]")?.dispatchEvent(new Event("input"));
    });
    for (const type of ["pointerdown", "keydown", "paste", "drop"]) {
        document.addEventListener(type, (event) => {
            if ((event.target as Element | null)?.closest?.('.editor[data-name="content"]')) {
                edited = true;
            }
        }, true);
    }
    // the card the user works on in the editor - the innermost one, a card within a card is a card of its own
    for (const type of ["pointerdown", "focusin"]) {
        document.addEventListener(type, (event) => {
            const target = event.target as Element | null;
            if (!target?.closest?.('.editor[data-name="content"]') || target.closest("form") !== getPanel()?.closest("form")) {
                return;
            }
            const element = target.closest(".editor-card-container")?.querySelector<HTMLElement>(":scope > .editor-card");
            const id = element?.dataset.id ?? null;
            // the field of the card itself, not of a card within it
            const fieldElement = target.closest<HTMLElement>("[data-field-path]");
            const path = fieldElement && fieldElement.closest(".editor-card") === element ? JSON.parse(fieldElement.dataset.fieldPath!) as PreviewPath : null;
            if (id && (id !== cardSelected || path)) {
                cardSelected = id;
                card.select(id, state.mode !== "off", path);
            }
        }, true);
    }

    /**
     * shows a card picked in the preview in the editor - beside the preview, opened (also the cards around it, if
     * they are minimized), scrolled to and marked for a moment. with a path its field instead, its control focused
     * unless its text is edited in the preview. the preview is not left for the editor, where only one of them is in
     * view: for a text edited in the preview alone, and on a small screen for all but a click on the title. `block` of
     * a text in markdown is marked in it and scrolled to - while it is edited, else for a moment
     */
    function pickCard(id: string, by: PreviewPick | "edit", path: PreviewPath | null = null, block: PreviewBlock | null = null) {
        const element = getCardElement(id);
        if (!element) {
            return;
        }
        if ((by === "edit" && state.mode === "only") || (by !== "title" && isScrolledAsOne())) {
            cardSelected = id;
            card.select(id, false, path);
            return;
        }
        if (state.mode === "only") {
            setMode("split");
        }
        for (let current: HTMLElement | null = element; current; current = current.parentElement?.closest<HTMLElement>(".editor-card") ?? null) {
            if (current.classList.contains("minimized")) {
                current.closest(".editor-card-container")?.querySelector<HTMLButtonElement>(":scope > .editor-card-header [data-action=maximize]")?.click();
            }
        }
        const field = path ? findOwnField(element, path) : null;
        const target = field?.element ?? element.closest<HTMLElement>(".editor-card-container") ?? element;
        const range = path && block ? markBlock(id, path, block) : null;
        if (range) {
            revealRange(range);
            if (by !== "edit") {
                clearMarkdownMark(2500);
            }
        } else {
            target.scrollIntoView({ block: field ? "center" : "start", behavior: "smooth" });
        }
        target.classList.remove("content-preview-picked");
        // a new animation, also for the card picked a moment ago
        void target.offsetWidth;
        target.classList.add("content-preview-picked");
        target.addEventListener("animationend", () => target.classList.remove("content-preview-picked"), { once: true });
        cardSelected = id;
        card.select(id, false, path);
        if (field && by !== "edit") {
            field.element.querySelector<HTMLElement>("input:not([type=hidden]), textarea, select, [contenteditable]:not([contenteditable=false])")?.focus({ preventScroll: true });
        }
    }

    /**
     * marks the source of a block in its card or field - null if the editor has another text there by now
     */
    function markBlock(id: string, path: PreviewPath, block: Pick<PreviewBlock, "start" | "source">): Range | null {
        const element = getCardElement(id);
        const editor = element && path.length > 0 ? findOwnField(element, path)?.element.querySelector<HTMLElement>(":scope > .editor-form-wysiwyg") : element;
        if (!editor?.querySelector<HTMLInputElement>(":scope > input.data-card")?.value.startsWith(block.source, block.start)) {
            return null;
        }
        return markMarkdown(editor, block.start, block.start + block.source.length);
    }

    document.addEventListener("click", (event) => {
        const target = event.target as Element | null;
        const toggle = target?.closest?.<HTMLElement>("[data-action=content-preview]");
        const mode = target?.closest?.<HTMLElement>("[data-content-preview-mode]")?.dataset.contentPreviewMode as Mode | undefined;
        const width = target?.closest?.<HTMLElement>("[data-content-preview-width]")?.dataset.contentPreviewWidth as Width | undefined;
        const open = target?.closest?.<HTMLAnchorElement>("a[data-content-preview-open]");
        if (toggle) {
            setMode(state.mode === "off" ? state.shown : "off");
        } else if (mode) {
            setMode(mode);
        } else if (width) {
            state.width = width;
            writeState();
            render();
        } else if (open) {
            const target = getAddress();
            open.href = preview.getAddress() ?? (target ? withPreviewQuery(target) : "/");
        }
    });

    /**
     * shows the preview in a mode - the tab of the content first, as the preview is a part of it
     */
    function setMode(mode: Mode) {
        const opened = state.mode === "off" && mode !== "off";
        state.mode = mode;
        if (mode !== "off") {
            state.shown = mode;
            showContentTab();
        }
        writeState();
        render();
        // the content may have changed while the preview was closed - it is loaded again only then
        const target = getAddress();
        if (opened && target) {
            preview.update(target);
        } else if (opened) {
            requestAddress();
        }
    }

    /**
     * asks the listener of the view for the address of the item (it answers with `updateContentPreview`) - its answer
     * to the event init may have come before this script defined the function, the preview would stay empty until the
     * first change of the editor
     */
    function requestAddress() {
        getPanel()?.querySelector("[data-content-preview-trigger]")?.dispatchEvent(new Event("input"));
    }

    // the iframe is fitted to the room it has, also while that changes (the window, the mode)
    const observer = new ResizeObserver(() => fitFrame());
    /**
     * shows the state on the view - also on one a refresh rendered anew, whose item may be another
     */
    function render() {
        const panel = getPanel();
        if (!panel) {
            return;
        }
        if (!panel.dataset.initialized) {
            panel.dataset.initialized = "true";
            if (!stateRead) {
                state = readState(panel);
                stateRead = true;
            }
            // the address is set by the listener of the new view - it may answer before this event
            contentSent = null;
            edited = false;
            cardSelected = null;
            const viewport = panel.querySelector<HTMLElement>(".content-preview-viewport");
            if (viewport) {
                observer.observe(viewport);
            }
            // a preview open from the start, before the listener told the address (see `requestAddress`)
            if (state.mode !== "off" && !getAddress()) {
                requestAddress();
            }
        }
        panel.closest<HTMLElement>("#slide-content")?.setAttribute("data-preview", state.mode);
        for (const button of document.querySelectorAll<HTMLElement>("[data-action=content-preview]")) {
            button.setAttribute("aria-pressed", String(state.mode !== "off"));
        }
        for (const button of panel.querySelectorAll<HTMLElement>("[data-content-preview-mode]")) {
            button.setAttribute("aria-pressed", String(button.dataset.contentPreviewMode === state.mode));
        }
        for (const button of panel.querySelectorAll<HTMLElement>("[data-content-preview-width]")) {
            button.setAttribute("aria-pressed", String(button.dataset.contentPreviewWidth === state.width));
        }
        panel.dataset.width = state.width;
        fitFrame();
    }

    render();
    window.hubsome?.on("render", render);
}

/**
 * the iframe at the width of its device, scaled down to the room it has - a desktop takes all the room it has
 */
function fitFrame() {
    const panel = getPanel();
    const viewport = panel?.querySelector<HTMLElement>(".content-preview-viewport");
    const frame = panel?.querySelector<HTMLIFrameElement>("iframe[data-content-preview-frame]");
    if (!viewport || !frame || viewport.clientWidth === 0) {
        return;
    }
    const room = viewport.clientWidth;
    const width = state.width === "desktop" ? Math.max(viewportWidth.desktop, room) : viewportWidth[state.width];
    const scale = Math.min(1, room / width);
    frame.style.width = `${width}px`;
    frame.style.height = `${viewport.clientHeight / scale}px`;
    frame.style.transform = scale < 1 ? `scale(${scale})` : "";
}

/**
 * whether the editor and the preview are below each other and the page scrolls both as one (a small screen, see
 * #slide-content of main.css) - to scroll to a card takes the preview out of view then
 */
function isScrolledAsOne(): boolean {
    const column = getPanel()?.closest("#slide-content")?.firstElementChild;
    return !!column && window.getComputedStyle(column).overflowY === "visible";
}

/**
 * a card of the content editor of the view, by its id - also one within a card
 */
function getCardElement(id: string): HTMLElement | null {
    const editor = getPanel()?.closest("form")?.querySelector<HTMLElement>('.editor[data-name="content"]');
    return editor?.querySelector<HTMLElement>(`.editor-card[data-id="${CSS.escape(id)}"]`) ?? null;
}

/**
 * the control of a field of a form card (`data-field-path` of editor.ts) - of the card itself, not of a card within
 * it. a path the form has no control of its own for (e.g. an entry of a field of type lines) gives the control of the
 * field around it, with the rest of the path
 */
function findOwnField(card: HTMLElement, path: PreviewPath): { element: HTMLElement; rest: PreviewPath } | null {
    const own = Array.from(card.querySelectorAll<HTMLElement>("[data-field-path]")).filter(element => element.closest(".editor-card") === card);
    for (let length = path.length; length > 0; length--) {
        const key = JSON.stringify(path.slice(0, length));
        const element = own.find(item => item.dataset.fieldPath === key);
        if (element) {
            return { element, rest: path.slice(length) };
        }
    }
    return null;
}

/**
 * the name of a field of a form card as its form shows it - with the lists around it and the position in them, e.g.
 * "Notifications 2 › Title"
 */
function describeField(card: HTMLElement, path: PreviewPath): string | null {
    const field = findOwnField(card, path);
    if (!field) {
        return null;
    }
    // from the field outwards: the label of each field, the position of each entry of a list
    const part: (string | number)[] = typeof field.rest[0] === "number" ? [field.rest[0]] : [];
    for (let element: HTMLElement | null = field.element; element; element = element.parentElement?.closest<HTMLElement>("[data-field-path]") ?? null) {
        if (element.closest(".editor-card") !== card) {
            break;
        }
        if (element.tagName === "FIELDSET") {
            const index = (JSON.parse(element.dataset.fieldPath ?? "[]") as PreviewPath).at(-1);
            if (typeof index === "number") {
                part.push(index);
            }
        } else {
            part.push(element.querySelector(":scope > label")?.textContent?.replace(/\s*\*$/, "").trim() ?? "");
        }
    }
    const name: string[] = [];
    for (const item of part.reverse()) {
        if (typeof item === "number" && name.length > 0) {
            name[name.length - 1] += ` ${item + 1}`;
        } else if (typeof item === "string" && item) {
            name.push(item);
        }
    }
    return name.join(" › ") || null;
}

/**
 * an address with the parameter of the preview - also one that carries a query already (the preview of a template)
 */
function withPreviewQuery(address: string): string {
    const url = new URL(address, window.location.origin);
    url.searchParams.set("@hubsome-content-preview", "1");
    return url.pathname + url.search + url.hash;
}

/**
 * the preview of the view - null on a view without one
 */
function getPanel(): HTMLElement | null {
    return document.querySelector<HTMLElement>("[data-content-preview]");
}

/**
 * opens the tab of the content, which holds the editor and its preview - a click on its entry of the tabs
 */
function showContentTab() {
    const slide = document.querySelector<HTMLElement>("#slide-content");
    const slider = slide?.closest(".content-slider");
    if (!slide || !slider || slide.classList.contains("active")) {
        return;
    }
    const index = Array.from(slide.parentElement?.children ?? []).indexOf(slide);
    slider.querySelectorAll<HTMLElement>(":scope > nav > *")[index]?.click();
}

/**
 * the mode and width of the preview as the config of the user keeps them (the data of the partial) - closed and as
 * wide as a desktop without
 */
function readState(panel: HTMLElement): typeof state {
    const { previewMode: mode, previewWidth: width, previewShown: shown } = panel.dataset;
    return {
        mode: mode === "split" || mode === "only" ? mode : "off",
        width: width === "tablet" || width === "mobile" ? width : "desktop",
        shown: shown === "only" ? "only" : "split"
    };
}

/**
 * keeps the mode and width of the preview in the config of the user
 */
function writeState() {
    window.socket.emit("user/config/set-editor-preview", state, (response: { status: string; error?: unknown }) => {
        if (response?.status !== "success") {
            console.error("the preview could not be kept in the config of the user", response?.error);
        }
    });
}
