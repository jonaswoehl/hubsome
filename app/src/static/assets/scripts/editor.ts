import type { EditorCard, EditorCardField, EditorContent, EditorLinkGroup, EditorPattern, MermaidCDNURL } from "@src/types/index.js";

import { closeNumberGap } from "./markdown-block.js";
import { continueMarkdown, getClosing, getPairAction, isLoneMarker, renderMarkdownList, writeMarkdownList } from "./markdown-input.js";
import { initializeSortable } from "./sortable.js";

const { socket } = window;

const indentSpaces = 4;

const highlightPlaceholder = {
    amp: "\u0011",
    lt: "\u0012",
    gt: "\u0013"
} as const;

/** replaces the characters that would be read as markup, before any rule has had a look */
function escapeForHighlighting(value: string): string {
    return value
        .replace(/&/g, highlightPlaceholder.amp)
        .replace(/</g, highlightPlaceholder.lt)
        .replace(/>/g, highlightPlaceholder.gt);
}

/** turns them into real entities again, after every rule has run */
function restoreHighlightingEntities(html: string): string {
    return html
        .replace(new RegExp(highlightPlaceholder.amp, "g"), "&amp;")
        .replace(new RegExp(highlightPlaceholder.lt, "g"), "&lt;")
        .replace(new RegExp(highlightPlaceholder.gt, "g"), "&gt;");
}

/**
 * the entries of a field of type lines, trimmed and without empty ones - text is one entry per line (as the server
 * takes it, see `toEditorLines` of editor-card)
 */
function splitLines(value: unknown): string[] {
    const entry: unknown[] = typeof value === "string" ? value.split(/\r?\n/) : Array.isArray(value) ? value : [];
    return entry
        .map(item => (typeof item === "string" ? item.trim() : typeof item === "number" ? String(item) : ""))
        .filter(Boolean);
}

/**
 * writes a text into the value of a form card at its path (e.g. `["note", 1, "title"]`, `["points", 2]`) - false where
 * the path leads to nothing. a field of type lines stored as text, before it was one, is a list from then on
 */
function setFieldText(value: Record<string, unknown>, path: (string | number)[], text: string): boolean {
    const last = path[path.length - 1];
    if (last === undefined || path.some(key => typeof key === "string" && ["__proto__", "prototype", "constructor"].includes(key))) {
        return false;
    }
    let node: unknown = value;
    for (let index = 0; index < path.length - 1; index++) {
        const parent = node as Record<string | number, unknown>;
        if (typeof parent[path[index]!] === "string" && typeof path[index + 1] === "number") {
            parent[path[index]!] = splitLines(parent[path[index]!]);
        }
        node = parent[path[index]!];
        if (!node || typeof node !== "object") {
            return false;
        }
    }
    (node as Record<string | number, unknown>)[last] = text;
    return true;
}

/**
 * the control of a field of a form card at its path (`data-field-path`) - of the card itself, not of a card within it
 */
function getOwnField(card: HTMLElement, path: (string | number)[]): HTMLElement | null {
    const key = JSON.stringify(path);
    return Array.from(card.querySelectorAll<HTMLElement>("[data-field-path]"))
        .find(element => element.dataset.fieldPath === key && element.closest(".editor-card") === card) ?? null;
}

/**
 * an editor within a card - a field of type editor (e.g. the answer of a question, a column). it is the same editor,
 * on the element the card built for it: its templates, texts and settings are those of the editor of the page, its
 * value goes to the card instead of an input
 */
type EditorNested = {
    /** the editor of the page (the partial input/editor) */
    root: HTMLDivElement;
    /** its level - the editor of the page is 1 */
    depth: number;
    /** every card there is, as the editor of the page got them */
    cards: EditorCard[];
    /** every pattern there is, as the editor of the page got them */
    patterns: EditorPattern[];
    /** the cards the field takes - those of the editor around it that are in `accept` of the field */
    offered: EditorCard[];
    /** takes the cards whenever they change */
    onChange: (content: EditorContent[]) => void;
};

/**
 * a new id of a card, as the server gives them (`createEditorId`)
 */
function createCardId(): string {
    return Array.from(crypto.getRandomValues(new Uint8Array(6)), byte => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * the ids of the cards the user has minimized - kept in the config of the user (`layout.editor.card.minimized`), so a
 * card is shown as it was left. read once from the first editor of the page (see `data-minimized` of the partial
 * input/editor), as the page knows best from then on - an editor a refresh renders anew may still carry the old ones
 */
let cardsMinimized: Set<string> | null = null;

/** the depth of nesting while the partial gives none - see `SettingThemeEditor.max_depth` */
const editorDepthDefault = 3;

/**
 * initializes one editor (partial input/editor): its cards, the selection of cards and the value of its input. every
 * editor has a state of its own - so a page may hold several, and an editor that a refresh renders anew is initialized
 * again (see `initializeEditors`). an editor within a card (`nested`) works on its own level only: every query of it
 * stops at the cards of the editors within its cards
 */
async function initializeEditor(editor: HTMLDivElement, nested?: EditorNested) {
    /** the name of the input that holds the value of the editor - see the partial input/editor */
    const editorName = editor.dataset.name;
    if (!editorName) {
        throw `no name provided for editor ${editor.id}`
    }
    const editorInput = editor.querySelector<HTMLDivElement>(":scope > .input");
    if (!editorInput) {
        throw "can not find editor input container"
    }
    /** the editor of the page - its templates, texts and settings hold for the editors within its cards as well */
    const editorRoot = nested?.root ?? editor;
    /** the level of this editor - 1 for the editor of the page */
    const editorDepth = nested?.depth ?? 1;
    /** how many levels of cards may be nested - see `SettingThemeEditor.max_depth` */
    const editorDepthMax = Number(editorRoot.dataset.maxDepth) || editorDepthDefault;

    let cardSelectVisible: boolean = false;
    /** what had the focus before the selection of the cards opened - it gets it back when the selection closes */
    let cardSelectFocusBefore: HTMLElement | null = null;
    /** the cards as they are given - none added, moved or deleted, see `fixed` of the partial input/editor */
    const editorFixed = editorRoot.getAttribute("data-fixed") === "true";
    /** shown only, with the highlighting of the syntax - see `readonly` of the partial input/editor */
    const editorReadonly = editorRoot.getAttribute("data-readonly") === "true";
    /**
     * whether the cards keep their id - not those of an editor whose value is the text of its one card (`raw` of the
     * partial input/editor), they get a new one with every load, so whether they are minimized is not kept
     */
    const editorCardIdKept = editorRoot.getAttribute("data-raw") !== "true";
    cardsMinimized ??= new Set((editorRoot.dataset.minimized ?? "").split(" ").filter(Boolean));

    /** every card there is - a card of a type this editor does not offer may still be in its content */
    const cardAll = nested?.cards ?? await getCards();
    /** every pattern there is - see editor/pattern.ts */
    const patternAll = nested?.patterns ?? await getPatterns();
    const cardSelect = await buildCardSelect();
    setCardSelectVisibility(false);
    buildData();

    /** whether an event belongs to this editor - not to an editor within one of its cards */
    function isOwnEvent(event: Event): boolean {
        return !(event.target instanceof Element) || event.target.closest(".editor") === editor;
    }

    /** the cards of this editor, in their order - not those of the editors within them */
    function getOwnCards(): HTMLDivElement[] {
        return Array.from(editorInput!.querySelectorAll<HTMLDivElement>(":scope > .editor-card-container > .editor-card"));
    }

    /** a button of the head of a card - not one of the cards within it */
    function getCardActions(editorCardElement: HTMLDivElement): HTMLDivElement | null {
        return editorCardElement.closest(".editor-card-container")?.querySelector<HTMLDivElement>(":scope > .editor-card-header > .actions") ?? null;
    }

    editorInput.addEventListener("input", (event) => {
        if (!isOwnEvent(event)) {
            return;
        }
        // the fields of a card edited as a form keep its value themselves - see `initializeFormCard`. an editor within
        // a card is in such a card of the editor around it, not in one of its own
        if (event.target instanceof HTMLElement && event.target.closest(".editor-card[data-kind=form]")?.closest(".editor") === editor) {
            return;
        }
        if (!shouldOpenCardSelect(event as InputEvent)) {
            setCardSelectVisibility(false)
            buildData();
            return
        }
        setCardSelectVisibility(true);
    });

    editorInput.addEventListener("keydown", (e) => {
        const event = e as KeyboardEvent;
        if (event.key !== "Escape" || !isOwnEvent(event)) return
        setCardSelectVisibility(false);
    })

    // some replacements of the text card change its markup without an input event - an editor within a card takes
    // their result as well, so the card around it is up to date (see `buildWysiwygControl`)
    if (nested) {
        for (const type of ["keyup", "focusout"]) {
            editorInput.addEventListener(type, (event) => {
                if (isOwnEvent(event)) {
                    buildData();
                }
            });
        }
    }

    // a click on the padding of a card (outside its field, e.g. of an empty code card) puts the cursor at the end of it
    editorInput.addEventListener("mousedown", (event) => {
        if (!isOwnEvent(event)) {
            return;
        }
        const card = event.target instanceof HTMLElement && event.target.classList.contains("editor-card") ? event.target : null;
        const field = card?.querySelector<HTMLTextAreaElement>(":scope > textarea.content");
        if (!field || field.readOnly) {
            return;
        }
        event.preventDefault();
        field.focus();
        field.setSelectionRange(field.value.length, field.value.length);
    });

    initializeSortable(editorInput as HTMLElement, {
        item: ":scope > .editor-card-container",
        handle: ".actions button[data-action=drag-drop]",
        onChange: () => buildData(),
        // the cards of the editors of the page go from one to another - e.g. from the content into a column
        ...(editorFixed ? {} : {
            group: "editor-card",
            accept: acceptCard,
            onReceive: receiveCard,
            onRemove: () => {
                // an editor always has a card to write in
                if (getOwnCards().length === 0) {
                    addEditorCard((getCardsOffered().find(card => card.type === "markdown-wysiwyg") ?? getCardsAllowed()[0])?.type ?? "markdown-wysiwyg");
                }
                updateDeleteButtons();
                buildData();
            }
        })
    });

    initializeExistingCards();

    /**
     * whether a card of another editor may be put here: this editor takes its type and the ones within it, not nested too deep
     */
    function acceptCard(container: HTMLElement): boolean {
        const offered = new Set(getCardsOffered().map(card => card.type));
        const all = [...container.querySelectorAll<HTMLElement>(".editor-card")];
        if (all.some(card => !offered.has(card.dataset.type as EditorCard["type"]))) {
            return false;
        }
        let depth = 1;
        for (const nestedEditor of container.querySelectorAll<HTMLElement>(".editor-nested")) {
            let level = 1;
            for (let element: HTMLElement | null = nestedEditor; element && element !== container; element = element.parentElement) {
                level += element.classList.contains("editor-nested") ? 1 : 0;
            }
            depth = Math.max(depth, level);
        }
        return editorDepth + depth - 1 <= editorDepthMax;
    }

    /**
     * a card dropped here from another editor - built anew with its value and its id, as its buttons and fields belong to
     * the editor it came from
     */
    function receiveCard(container: HTMLElement) {
        const card = container.querySelector<HTMLDivElement>(":scope > .editor-card");
        const clone = card ? createCardElement(card.dataset.type as EditorCard["type"], card.querySelector<HTMLInputElement>(":scope > input.data-card")?.value ?? null, card.dataset.id) : null;
        const created = clone?.querySelector<HTMLDivElement>(".editor-card");
        if (!clone || !created) {
            return;
        }
        container.before(clone);
        container.remove();
        setupEditableEditorCard(created);
        initializeEditorCard(created);
        updateDeleteButtons();
        buildData();
    }

    function initializeExistingCards() {
        if (!editor) return
        for (const item of getOwnCards()) {
            setupEditableEditorCard(item);
            initializeEditorCard(item);
        }
        updateDeleteButtons();
    }

    function addMinimizeListener(editorCardElement: HTMLDivElement) {
        const buttonMinimize = getCardActions(editorCardElement)?.querySelector<HTMLButtonElement>("button[data-action=minimize]");
        const buttonMaximize = getCardActions(editorCardElement)?.querySelector<HTMLButtonElement>("button[data-action=maximize]");
        if (!buttonMinimize) throw "minimize button not found"
        if (!buttonMaximize) throw "maxmize button not found"
        buttonMinimize.addEventListener("click", () => {
            setMinimizeStatus(editorCardElement, true);
            saveMinimizeStatus(editorCardElement, true);
        })
        buttonMaximize.addEventListener("click", () => {
            setMinimizeStatus(editorCardElement, false);
            saveMinimizeStatus(editorCardElement, false);
        })
    }

    /**
     * whether the user has minimized the card before - see `cardsMinimized`
     */
    function isCardMinimized(editorCardElement: HTMLDivElement): boolean {
        const id = editorCardElement.dataset.id;
        return editorCardIdKept && !!id && !!cardsMinimized?.has(id);
    }

    /**
     * keeps in the config of the user whether the card is minimized - by its id, which a new card gets now already
     * (`buildData` keeps it)
     */
    function saveMinimizeStatus(editorCardElement: HTMLDivElement, minimize: boolean) {
        if (!editorCardIdKept) {
            return;
        }
        const id = editorCardElement.dataset.id ||= createCardId();
        if (minimize) {
            cardsMinimized?.add(id);
        } else {
            cardsMinimized?.delete(id);
        }
        socket.emit("user/config/set-editor-card-minimized", { id, minimized: minimize }, (response: { status: string; error?: unknown }) => {
            if (response?.status !== "success") {
                console.error("the card could not be kept as minimized", response?.error);
            }
        });
    }

    function setMinimizeStatus(editorCardElement: HTMLDivElement, minimize: boolean) {
        const buttonMinimize = getCardActions(editorCardElement)?.querySelector<HTMLButtonElement>("button[data-action=minimize]");
        const buttonMaximize = getCardActions(editorCardElement)?.querySelector<HTMLButtonElement>("button[data-action=maximize]");
        if (!buttonMinimize) throw "minimize button not found"
        if (!buttonMaximize) throw "maxmize button not found"

        if (minimize) {
            buttonMinimize.classList.add("hidden");
            buttonMaximize.classList.remove("hidden");
            editorCardElement.classList.add("minimized");
        } else {
            buttonMinimize.classList.remove("hidden");
            buttonMaximize.classList.add("hidden");
            editorCardElement.classList.remove("minimized");
        }
    }

    let elementToAddCardTo: { element: HTMLDivElement, position: "before" | "after" } | null = null;

    function initializeEditorCard(editorCardElement: HTMLDivElement) {
        const editorCardContainer = editorCardElement.closest<HTMLDivElement>(".editor-card-container");
        if (!editorCardContainer) throw "card container not found"

        switch (editorCardElement.getAttribute("data-type") as EditorCard["type"]) {
            case "html":
            case "css":
            case "js":
            case "json":
            case "markdown":
            case "markdown-wysiwyg":
            case "mermaid":
                const content = editorCardElement.querySelector<HTMLDivElement>(".content");
                if (!content) return
                const data = editorCardElement.querySelector<HTMLInputElement>("input.data-card");
                if (!data) return
                content.textContent = data.value
                if (editorReadonly && content instanceof HTMLTextAreaElement) {
                    content.readOnly = true;
                }

                // a text edited in the preview of the content (content-preview) - the whole text of the card
                editorCardElement.addEventListener("editor-card-text", (event) => {
                    const { path, text } = (event as CustomEvent<{ path: (string | number)[]; text: string }>).detail;
                    if (path.length > 0) {
                        return;
                    }
                    if (content instanceof HTMLTextAreaElement) {
                        content.value = text;
                        content.dispatchEvent(new Event("input", { bubbles: true }));
                        return;
                    }
                    data.dispatchEvent(new CustomEvent("markdown-write", { detail: text }));
                    buildData();
                });

                // trigger syntax highlighting
                const event = new Event("input", {
                    cancelable: true
                });
                content.dispatchEvent(event)

                const buttonToggleLineNumbers = getCardActions(editorCardElement)?.querySelector<HTMLButtonElement>("button[data-action=toggle-line-numbers]");
                if (buttonToggleLineNumbers) {
                    buttonToggleLineNumbers.addEventListener("click", () => setLineNumbersVisibility(editorCardElement))
                }
                break;
            case "separator":
                break;
            default:
                initializeFormCard(editorCardElement);
                break;
        }


        addMinimizeListener(editorCardElement);
        setMinimizeStatus(editorCardElement, isCardMinimized(editorCardElement));

        // the buttons of its own head - a card within it has its own
        const actions = getCardActions(editorCardElement);
        const buttonDelete = actions?.querySelector<HTMLButtonElement>("button[data-action=delete-card]");
        if (!buttonDelete) throw "delete button not found"
        buttonDelete.addEventListener("click", () => deleteEditorCard(editorCardElement));

        const buttonsAddCard = actions?.querySelectorAll<HTMLButtonElement>("button[data-action=add-card]") ?? [];
        for (const button of buttonsAddCard) {
            const position = button.getAttribute("data-option") as ("before" | "after");
            button.addEventListener("click", () => {
                const { bottom, left } = button.getBoundingClientRect()
                setCardSelectPosition(bottom, left);
                setCardSelectVisibility();
                elementToAddCardTo = {
                    element: editorCardElement,
                    position
                };
            })

        }

    }

    /** a text of the interface, translated by the partial input/editor (`data-text-*`) */
    function getText(key: string, fallback: string): string {
        return editorRoot.dataset[`text${key.charAt(0).toUpperCase()}${key.slice(1)}`] || fallback;
    }

    /**
     * a card with fields (`EditorCard.field`): a form built from them, its values kept as json in the input of the
     * card. a card whose type is not registered (e.g. of an extension that was removed) keeps its value as it is
     */
    function initializeFormCard(editorCardElement: HTMLDivElement) {
        const type = editorCardElement.getAttribute("data-type");
        const definition = cardAll.find(card => card.type === type);
        const container = editorCardElement.closest<HTMLDivElement>(".editor-card-container");
        const form = editorCardElement.querySelector<HTMLDivElement>(":scope > .form");
        // its own input - a text field of the form has one as well (see `buildWysiwygControl`)
        const input = editorCardElement.querySelector<HTMLInputElement>(":scope > input.data-card");
        if (!form || !input) return
        const title = container?.querySelector<HTMLSpanElement>(".editor-card-heading .title");
        const subtitle = container?.querySelector<HTMLSpanElement>(".editor-card-heading .subtitle");
        if (!definition?.field) {
            if (title) title.textContent = type ?? "";
            if (subtitle) subtitle.textContent = getText("unknown", "This card is not available - its content is kept as it is");
            form.replaceChildren();
            return
        }
        if (title) title.textContent = definition.title;
        if (subtitle) subtitle.textContent = definition.subtitle ?? "";

        let value: Record<string, unknown>;
        try {
            const parsed = input.value ? JSON.parse(input.value) : null;
            value = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : getFieldDefault(definition.field);
        } catch (error) {
            value = getFieldDefault(definition.field);
        }
        const fields = definition.field;

        function save() {
            input!.value = JSON.stringify(value);
            buildData();
        }

        function render() {
            form!.replaceChildren(...buildFormFields(fields, value, save, render));
        }

        // a text edited in the preview of the content (content-preview): written into the value at its path and into
        // its control - the form is built anew once the user leaves the text, for a control that is not one field
        editorCardElement.addEventListener("editor-card-text", (event) => {
            const { path, text, done } = (event as CustomEvent<{ path: (string | number)[]; text: string; done: boolean }>).detail;
            if (!setFieldText(value, path, text)) {
                return;
            }
            save();
            const wrapper = getOwnField(editorCardElement, path);
            const control = wrapper?.querySelector<HTMLInputElement | HTMLTextAreaElement>(":scope > input, :scope > textarea");
            const markdown = wrapper?.querySelector<HTMLInputElement>(":scope > .editor-form-wysiwyg > input.data-card");
            if (markdown) {
                markdown.dispatchEvent(new CustomEvent("markdown-write", { detail: text }));
            } else if (control) {
                control.value = text;
            } else if (done) {
                render();
            }
        });

        render();
        // a new card holds its defaults
        if (!input.value) {
            save();
        }
    }

    /** the values of a new card or a new entry of a list */
    function getFieldDefault(field: EditorCardField[]): Record<string, unknown> {
        const value: Record<string, unknown> = {};
        for (const item of field) {
            if (item.type === "list") {
                value[item.code] = [];
            } else if (item.default !== undefined) {
                value[item.code] = item.default;
            }
        }
        return value;
    }

    /**
     * the controls of the fields, writing into `value`. `save` stores the value, `render` builds the form anew -
     * after a change of its structure (an entry of a list) or of a select another field depends on
     */
    function buildFormFields(
        field: EditorCardField[],
        value: Record<string, unknown>,
        save: () => void,
        render: () => void,
        at: (string | number)[] = []
    ): HTMLElement[] {
        /** the fields whose value another one reads (a resource field with `resource` "$<code>") */
        const dependency = new Set(field.filter(item => item.resource?.startsWith("$")).map(item => item.resource!.slice(1)));
        return field.map(item => {
            const wrapper = document.createElement("div");
            wrapper.classList.add("editor-form-field");
            wrapper.setAttribute("data-field-type", item.type);
            // where its value is in the data of the card - the preview of the content finds the field by it
            wrapper.dataset.fieldPath = JSON.stringify([...at, item.code]);
            const label = document.createElement("label");
            label.textContent = item.label + (item.required ? " *" : "");
            wrapper.appendChild(label);
            if (item.description) {
                const description = document.createElement("p");
                description.classList.add("meta");
                description.textContent = item.description;
                wrapper.appendChild(description);
            }
            const set = (fieldValue: unknown) => {
                value[item.code] = fieldValue;
                if (dependency.has(item.code)) {
                    // an item of the resource chosen before is none of the one chosen now
                    for (const dependent of field.filter(entry => entry.resource === `$${item.code}`)) {
                        delete value[dependent.code];
                    }
                }
                save();
                if (dependency.has(item.code)) {
                    render();
                }
            };
            const current = value[item.code];
            switch (item.type) {
                case "text":
                case "url":
                case "number": {
                    const control = document.createElement("input");
                    // a link is text with the keyboard of an address: the browser checks type url as an address with
                    // a scheme and refuses a path (/cart) or an anchor (#contact) - the card checks it when it renders
                    control.type = item.type === "number" ? "number" : "text";
                    if (item.type === "url") {
                        control.inputMode = "url";
                    }
                    // any decimal, not whole numbers only (the step of 1 of the browser)
                    if (item.type === "number") {
                        control.step = "any";
                    }
                    control.value = current === undefined || current === null ? "" : String(current);
                    control.addEventListener("input", () => set(item.type === "number" ? (control.value === "" ? null : Number(control.value)) : control.value));
                    wrapper.appendChild(control);
                    break;
                }
                case "textarea": {
                    const control = document.createElement("textarea");
                    control.rows = 4;
                    control.value = typeof current === "string" ? current : "";
                    control.addEventListener("input", () => set(control.value));
                    wrapper.appendChild(control);
                    break;
                }
                case "lines":
                    wrapper.appendChild(buildLinesControl(current, set));
                    break;
                case "markdown":
                    wrapper.appendChild(buildWysiwygControl(typeof current === "string" ? current : "", set));
                    break;
                case "boolean": {
                    const control = document.createElement("input");
                    control.type = "checkbox";
                    control.classList.add("toggle");
                    control.checked = current === true;
                    control.addEventListener("change", () => set(control.checked));
                    wrapper.classList.add("editor-form-boolean");
                    wrapper.appendChild(control);
                    break;
                }
                case "select": {
                    const control = document.createElement("select");
                    for (const option of item.option ?? []) {
                        const element = document.createElement("option");
                        element.value = option.value;
                        element.textContent = option.label;
                        element.selected = option.value === current;
                        control.appendChild(element);
                    }
                    control.addEventListener("change", () => set(control.value));
                    wrapper.appendChild(control);
                    break;
                }
                case "media":
                    wrapper.appendChild(buildMediaControl(typeof current === "string" ? current : "", set));
                    break;
                case "resource": {
                    const resource = item.resource?.startsWith("$") ? value[item.resource.slice(1)] : item.resource;
                    wrapper.appendChild(buildResourceControl(typeof resource === "string" ? resource : "", typeof current === "string" ? current : "", set));
                    break;
                }
                case "link":
                    wrapper.appendChild(buildLinkControl(typeof current === "string" ? current : "", set));
                    break;
                case "list":
                    wrapper.appendChild(buildListControl(item, value, save, render, at));
                    break;
                case "editor":
                    wrapper.appendChild(buildEditorControl(item, current, set));
                    break;
            }
            if (editorReadonly) {
                for (const control of wrapper.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | HTMLButtonElement>("input, textarea, select, button")) {
                    control.disabled = true;
                }
                for (const control of wrapper.querySelectorAll<HTMLElement>("[contenteditable]")) {
                    control.contentEditable = "false";
                }
            }
            return wrapper;
        });
    }

    /**
     * free texts, one per entry (a field of type lines) - the chips of a multi select with free values (the partial
     * input/multi-select, `.multi-select` of shared.css), one below the other. typed into the field and added with
     * enter or by the preview below it, changed by a click on one (enter or leaving it takes the change, escape keeps
     * the text, an empty one is removed), moved at their handle and removed by their x. text of several lines, pasted
     * or stored before the field was of this type (a textarea), is one entry per line
     */
    function buildLinesControl(current: unknown, set: (value: string[]) => void): HTMLElement {
        const container = document.createElement("div");
        container.classList.add("multi-select", "editor-form-lines");
        container.dataset.type = "editable";
        // its look only - its behavior is the one below, not the one main.ts gives every multi select of the page
        container.dataset.multiSelectInitialized = "true";
        const field = document.createElement("div");
        field.classList.add("input");
        const results = document.createElement("div");
        results.classList.add("results");
        const query = document.createElement("input");
        query.type = "text";
        field.append(results, query);
        // the text typed so far, with the action to add it - shown as the free value of the partial input/multi-select
        const options = document.createElement("div");
        options.classList.add("options", "hidden");
        const preview = document.createElement("div");
        preview.classList.add("item", "option-preview");
        const previewValue = document.createElement("span");
        previewValue.classList.add("value");
        const previewLabel = document.createElement("span");
        previewLabel.textContent = getText("addLine", "add");
        preview.append(previewValue, previewLabel);
        options.appendChild(preview);
        container.append(field, options);

        /**
         * stores the entries in the order they are shown - after one was added, moved, changed or removed
         */
        function save() {
            set(Array.from(results.querySelectorAll<HTMLElement>(":scope > .item > .name"), name => (name.textContent ?? "").trim()).filter(Boolean));
        }

        function createEntry(text: string): HTMLElement {
            const entry = document.createElement("div");
            entry.classList.add("item");
            // the handle to drag the entry at - see `initializeSortable` below
            const handle = document.createElement("button");
            handle.type = "button";
            handle.classList.add("unset");
            handle.dataset.icon = "drag-indicator";
            handle.dataset.action = "drag-drop";
            handle.title = getText("move", "Move");
            handle.setAttribute("aria-label", handle.title);
            const name = document.createElement("span");
            name.classList.add("name");
            name.textContent = text;
            name.addEventListener("click", () => editEntry(name));
            // the x of a chip of the multi select - its text is replaced by its icon
            const remove = document.createElement("button");
            remove.type = "button";
            remove.classList.add("unset", "remove");
            remove.textContent = "x";
            remove.title = getText("remove", "Remove");
            remove.setAttribute("aria-label", remove.title);
            remove.addEventListener("click", () => {
                entry.remove();
                save();
            });
            entry.append(handle, name, remove);
            return entry;
        }

        function addEntry(text: string) {
            const line = splitLines(text);
            query.value = "";
            previewValue.textContent = "";
            if (line.length === 0) return
            results.append(...line.map(createEntry));
            save();
        }

        /**
         * an entry changed in place - one of several lines becomes several entries
         */
        function editEntry(name: HTMLElement) {
            if (editorReadonly || name.isContentEditable) return
            const before = name.textContent ?? "";
            const listener = new AbortController();
            name.contentEditable = "plaintext-only";
            name.focus();
            // the caret at its end
            window.getSelection()?.selectAllChildren(name);
            window.getSelection()?.collapseToEnd();
            name.addEventListener("keydown", (event) => {
                if (event.key === "Enter" && !event.isComposing) {
                    event.preventDefault();
                    name.blur();
                } else if (event.key === "Escape") {
                    event.preventDefault();
                    event.stopPropagation();
                    name.textContent = before;
                    name.blur();
                }
            }, { signal: listener.signal });
            name.addEventListener("blur", () => {
                listener.abort();
                name.removeAttribute("contenteditable");
                const entry = name.closest<HTMLElement>(".item");
                const [first, ...rest] = splitLines(name.textContent ?? "");
                if (first === undefined) {
                    entry?.remove();
                } else {
                    name.textContent = first;
                    entry?.after(...rest.map(createEntry));
                }
                save();
            }, { signal: listener.signal });
        }

        for (const text of splitLines(current)) {
            results.appendChild(createEntry(text));
        }
        query.addEventListener("input", () => {
            previewValue.textContent = query.value.trim();
        });
        query.addEventListener("keydown", (event) => {
            if (event.key === "Enter" && !event.isComposing) {
                event.preventDefault();
                addEntry(query.value);
            }
        });
        // several lines pasted at once are several entries
        query.addEventListener("paste", (event) => {
            const text = event.clipboardData?.getData("text/plain") ?? "";
            if (!/\r?\n/.test(text.trim())) return
            event.preventDefault();
            addEntry(query.value + text);
        });
        // the preview is shown while the field has the focus - a click on it keeps the focus there
        query.addEventListener("focus", () => options.classList.remove("hidden"));
        query.addEventListener("blur", () => options.classList.add("hidden"));
        preview.addEventListener("pointerdown", (event) => event.preventDefault());
        preview.addEventListener("click", () => addEntry(query.value));
        // a click in the field outside the entries focuses its input, as in the multi select
        field.addEventListener("click", (event) => {
            if (event.target === field || event.target === results) {
                query.focus();
            }
        });
        if (!editorReadonly) {
            initializeSortable(results, {
                item: ":scope > .item",
                handle: "[data-action=drag-drop]",
                onChange: save
            });
        }
        return container;
    }

    /**
     * text in markdown, written as it is shown - the editor of the text card (markdown-wysiwyg), on a field of its
     * own: its contenteditable and its input (`data-card`), which the functions of that card keep in markdown
     */
    function buildWysiwygControl(current: string, set: (value: string) => void): HTMLElement {
        const container = document.createElement("div");
        container.classList.add("editor-form-wysiwyg");
        container.setAttribute("data-type", "markdown-wysiwyg");
        const content = document.createElement("div");
        content.classList.add("content");
        content.contentEditable = "true";
        content.spellcheck = false;
        const input = document.createElement("input");
        input.type = "hidden";
        input.classList.add("data-card");
        input.value = current;
        container.append(content, input);
        enableWysiwygAutoCloseTags(container);
        enableWysiwygMarkdown(container);
        enableWysiwygAutoReplace(container);
        // the listeners of the card run on the contenteditable, before this one - the input holds the markdown then
        // some replacements of the card change the markup without an input event - their result is taken as well
        let last = input.value;
        const take = () => {
            if (input.value === last) return
            last = input.value;
            set(input.value);
        };
        // one written from outside is the one of the field already
        input.addEventListener("markdown-write", () => {
            last = input.value;
        });
        container.addEventListener("input", take);
        container.addEventListener("keyup", take);
        container.addEventListener("focusout", take);
        return container;
    }

    /**
     * the cards of a field of type editor - an editor of its own within the card, which takes the cards of this one
     * that the field accepts. its value is the list of its cards; text (a field of markdown before) becomes a text card
     */
    function buildEditorControl(item: EditorCardField, current: unknown, set: (value: EditorContent[]) => void): HTMLElement {
        const offered = getCardsOffered().filter(card => !item.accept || item.accept.includes(card.type));
        const element = document.createElement("div");
        element.classList.add("editor", "editor-nested");
        element.dataset.name = `${editorName}.${item.code}`;
        element.dataset.depth = String(editorDepth + 1);
        if (editorFixed) element.dataset.fixed = "true";
        if (editorReadonly) element.dataset.readonly = "true";
        const input = document.createElement("div");
        input.classList.add("input");
        element.appendChild(input);

        let content: EditorContent[] = [];
        if (typeof current === "string" && current.trim()) {
            const type = ["markdown-wysiwyg", "markdown"].find(type => offered.some(card => card.type === type));
            content = type ? [{ type, data: current }] : [];
        } else if (Array.isArray(current)) {
            content = current.filter(entry => entry && typeof entry === "object" && typeof entry.type === "string");
        }
        // an empty editor starts with a card to write in - the first text card it takes, else its first card
        if (content.length === 0) {
            const first = offered.find(card => card.type === "markdown-wysiwyg") ?? offered.find(card => card.kind === "text") ?? offered[0];
            if (first) {
                content = [{ type: first.type, data: null }];
            }
        }
        for (const block of content) {
            const card = createCardElement(block.type, block.data, block.id);
            if (card) {
                input.appendChild(card);
            }
        }
        initializeEditor(element, {
            root: editorRoot,
            depth: editorDepth + 1,
            cards: cardAll,
            patterns: patternAll,
            offered,
            onChange: set
        }).catch(error => console.error(error));
        return element;
    }

    /** the entries of a list, each a group of the fields of the list, with buttons to move and remove them */
    function buildListControl(
        item: EditorCardField,
        value: Record<string, unknown>,
        save: () => void,
        render: () => void,
        at: (string | number)[] = []
    ): HTMLElement {
        const list = Array.isArray(value[item.code]) ? value[item.code] as Record<string, unknown>[] : [];
        value[item.code] = list;
        const container = document.createElement("div");
        container.classList.add("editor-form-list");
        list.forEach((entry, index) => {
            const group = document.createElement("fieldset");
            group.classList.add("editor-form-list-entry");
            // its position in the list - read once the entries were reordered by drag and drop
            group.dataset.index = String(index);
            group.dataset.fieldPath = JSON.stringify([...at, item.code, index]);
            const actions = document.createElement("div");
            actions.classList.add("editor-form-list-actions");
            const move = (offset: number) => {
                const target = index + offset;
                if (target < 0 || target >= list.length) return
                [list[index], list[target]] = [list[target]!, list[index]!];
                save();
                render();
            };
            // icons, as the actions of a card - their text is their title
            for (const [icon, text, action, disabled] of [
                ["arrow-upward", getText("moveUp", "Move up"), () => move(-1), index === 0],
                ["arrow-downward", getText("moveDown", "Move down"), () => move(1), index === list.length - 1],
                ["delete", getText("remove", "Remove"), () => { list.splice(index, 1); save(); render(); }, false]
            ] as const) {
                const button = document.createElement("button");
                button.type = "button";
                button.classList.add("unset");
                button.dataset.icon = icon;
                button.title = text;
                button.setAttribute("aria-label", text);
                button.disabled = disabled;
                button.addEventListener("click", action);
                actions.appendChild(button);
            }
            // the handle to drag the entry at, as the one of a card - see `initializeSortable` below
            const handle = document.createElement("button");
            handle.type = "button";
            handle.classList.add("unset");
            handle.dataset.icon = "drag-indicator";
            handle.dataset.action = "drag-drop";
            handle.title = getText("move", "Move");
            handle.setAttribute("aria-label", handle.title);
            actions.appendChild(handle);
            group.appendChild(actions);
            group.append(...buildFormFields(item.field ?? [], entry, save, render, [...at, item.code, index]));
            container.appendChild(group);
        });
        const add = document.createElement("button");
        add.type = "button";
        add.classList.add("unset", "editor-form-list-add");
        add.dataset.icon = "add";
        add.textContent = getText("add", "Add entry");
        add.addEventListener("click", () => {
            list.push(getFieldDefault(item.field ?? []));
            save();
            render();
        });
        container.appendChild(add);
        // the entries are reordered by drag and drop as the cards are - their values in the new order, the form built
        // anew. a sortable list within an entry (the cards of a field of type editor) has its own
        initializeSortable(container, {
            item: ":scope > .editor-form-list-entry",
            handle: ".editor-form-list-actions [data-action=drag-drop]",
            onChange: () => {
                const order = Array.from(container.querySelectorAll<HTMLElement>(":scope > .editor-form-list-entry"))
                    .map(element => list[Number(element.dataset.index)])
                    .filter((entry): entry is Record<string, unknown> => entry !== undefined);
                list.splice(0, list.length, ...order);
                save();
                render();
            }
        });
        return container;
    }

    /**
     * an image of the media - a url, with a preview and a selection of the published images of the media. where the
     * editor belongs to an item, the preview is a field to drop or choose a new image in (the upload field of the
     * backend, `.file-dropzone`) - it is stored as a custom media of the item
     */
    function buildMediaControl(current: string, set: (value: string) => void): HTMLElement {
        const container = document.createElement("div");
        container.classList.add("editor-form-media");
        const preview = document.createElement("img");
        preview.alt = "";
        const row = document.createElement("div");
        row.classList.add("editor-form-media-row");
        const control = document.createElement("input");
        control.type = "text";
        control.placeholder = "/media/…";
        control.value = current;
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = getText("choose", "Choose");
        row.append(control, button);
        const picker = document.createElement("div");
        picker.classList.add("editor-form-media-picker", "hidden");

        // the button that empties the field - in the corner of the upload field, as with the media of an item
        const clear = document.createElement("button");
        clear.type = "button";
        clear.classList.add("unset", "media-dropzone-delete");
        clear.title = getText("remove", "Remove");
        // the icon of the button that deletes a card - the editor has no icons of its own
        const icon = editorRoot.querySelector("button[data-action=delete-card] svg");
        if (icon) {
            clear.appendChild(icon.cloneNode(true));
        } else {
            clear.textContent = "✕";
        }
        clear.addEventListener("click", () => {
            control.value = "";
            set("");
            showPreview();
        });

        // an upload of a new image - stored with the item that is edited, if the editor belongs to one
        const mediaResource = editorRoot.dataset.mediaResource;
        const mediaUuid = editorRoot.dataset.mediaUuid;
        if (mediaResource && mediaUuid && !editorReadonly) {
            const dropzone = document.createElement("div");
            dropzone.classList.add("file-dropzone", "media-dropzone", "editor-form-media-dropzone");
            // no name - no form of the backend takes it for a field. it covers the field, so it takes a drop and a click
            const file = document.createElement("input");
            file.type = "file";
            file.accept = "image/png,image/jpeg,image/webp,image/gif,image/avif";
            file.addEventListener("change", async () => {
                const selected = file.files?.[0];
                // emptied before the field shows the name of the file (see `initializeFileDropzone` of main.ts) - it
                // shows that it uploads instead
                file.value = "";
                if (!selected) return
                setTimeout(() => {
                    dropzone.dataset.file = getText("uploading", "Uploading …");
                }, 0);
                dropzone.classList.add("uploading");
                file.disabled = true;
                // the overlays of the other uploads (listener file/upload-media): loading until the image is stored
                // and converted, the progress while it is sent
                window.toggleLoadingOverlay?.(true);
                window.toggleProgressOverlay?.(true);
                try {
                    const url = await uploadMedia(selected, mediaResource, mediaUuid);
                    control.value = url;
                    set(url);
                    showPreview();
                    picker.classList.add("hidden");
                } catch (error) {
                    window.displayStatusOverlay?.("#overlay-status-error", String(error));
                } finally {
                    window.toggleProgressOverlay?.(false);
                    window.toggleLoadingOverlay?.(false);
                    setTimeout(() => delete dropzone.dataset.file, 0);
                    dropzone.classList.remove("uploading");
                    file.disabled = false;
                }
            });
            dropzone.append(preview, clear, file);
            container.append(dropzone, row, picker);
        } else {
            preview.classList.add("editor-form-media-preview");
            container.append(preview, row, picker);
        }

        const showPreview = () => {
            // an image without a source is hidden by the upload field - and by the class where there is none
            if (control.value) {
                preview.src = control.value;
            } else {
                preview.removeAttribute("src");
            }
            preview.classList.toggle("hidden", !control.value && !preview.closest(".file-dropzone"));
            clear.classList.toggle("hidden", !control.value || editorReadonly);
        };
        showPreview();
        control.addEventListener("input", () => {
            set(control.value);
            showPreview();
        });

        let searchTimeout: ReturnType<typeof setTimeout> | null = null;
        const search = document.createElement("input");
        search.type = "search";
        search.placeholder = getText("search", "Search");
        const grid = document.createElement("div");
        grid.classList.add("editor-form-media-grid");
        picker.append(search, grid);

        const load = () => {
            socket.emit("editor/get-media", { search: search.value }, (response: { status: string; data?: { url: string; name: string }[] }) => {
                grid.replaceChildren();
                const media = response?.status === "success" ? response.data ?? [] : [];
                if (media.length === 0) {
                    const empty = document.createElement("p");
                    empty.classList.add("meta");
                    empty.textContent = getText("mediaEmpty", "No images found - upload them in the files under media");
                    grid.appendChild(empty);
                    return
                }
                for (const item of media) {
                    const option = document.createElement("button");
                    option.type = "button";
                    option.title = item.name;
                    const image = document.createElement("img");
                    image.src = item.url;
                    image.alt = item.name;
                    image.loading = "lazy";
                    option.appendChild(image);
                    option.addEventListener("click", () => {
                        control.value = item.url;
                        set(item.url);
                        showPreview();
                        picker.classList.add("hidden");
                    });
                    grid.appendChild(option);
                }
            });
        };
        search.addEventListener("input", () => {
            if (searchTimeout) clearTimeout(searchTimeout);
            searchTimeout = setTimeout(load, 250);
        });
        button.addEventListener("click", () => {
            const opening = picker.classList.contains("hidden");
            picker.classList.toggle("hidden", !opening);
            if (opening) load();
        });
        return container;
    }

    /** an item of a resource, chosen by its name */
    function buildResourceControl(resource: string, current: string, set: (value: string) => void): HTMLElement {
        const control = document.createElement("select");
        const placeholder = document.createElement("option");
        placeholder.value = "";
        placeholder.textContent = "…";
        control.appendChild(placeholder);
        control.addEventListener("change", () => set(control.value));
        if (!resource) {
            return control;
        }
        socket.emit("editor/get-items", { resource }, (response: { status: string; data?: { uuid: string; name: string }[]; error?: unknown }) => {
            if (response?.status !== "success") {
                placeholder.textContent = String(response?.error ?? "");
                return
            }
            for (const item of response.data ?? []) {
                const option = document.createElement("option");
                option.value = item.uuid;
                option.textContent = item.name;
                option.selected = item.uuid === current;
                control.appendChild(option);
            }
            // an item that is gone - kept until another is chosen
            if (current && !control.value) {
                const option = document.createElement("option");
                option.value = current;
                option.textContent = current;
                option.selected = true;
                control.appendChild(option);
            }
        });
        return control;
    }

    /**
     * a select of everything with an address on the website, grouped by its resource (a field of type link)
     */
    function buildLinkControl(current: string, set: (value: string) => void): HTMLElement {
        const control = document.createElement("select");
        const placeholder = document.createElement("option");
        placeholder.value = "";
        placeholder.textContent = "…";
        control.appendChild(placeholder);
        control.addEventListener("change", () => set(control.value));
        socket.emit("editor/get-links", (response: { status: string; data?: EditorLinkGroup[]; error?: unknown }) => {
            if (response?.status !== "success") {
                placeholder.textContent = String(response?.error ?? "");
                return
            }
            for (const group of response.data ?? []) {
                const element = document.createElement("optgroup");
                element.label = group.name;
                for (const item of group.item) {
                    const option = document.createElement("option");
                    option.value = item.uuid;
                    option.textContent = item.name;
                    option.selected = item.uuid === current;
                    element.appendChild(option);
                }
                control.appendChild(element);
            }
            // an item that is gone, or of a resource the user may not open - kept until another is chosen
            if (current && !control.value) {
                const option = document.createElement("option");
                option.value = current;
                option.textContent = current;
                option.selected = true;
                control.appendChild(option);
            }
        });
        return control;
    }

    function setCardSelectPosition(top: number, left: number) {
        cardSelect.style.setProperty("top", `${top}px`)
        cardSelect.style.setProperty("left", `${left}px`)
    }

    function shouldOpenCardSelect(event: InputEvent): boolean {
        if (editorFixed) return false
        if (event.data !== "/") return false
        const selection = window.getSelection();
        if (!selection || selection.rangeCount === 0) return false
        const node = selection.focusNode;
        const offset = selection.focusOffset;

        // Text vom Start des aktuellen HTML-Nodes bis zum Cursor prüfen
        const textBeforeCursor = node?.textContent?.substring(0, offset);
        event.preventDefault();
        if (textBeforeCursor !== "/") return false
        if (node) {
            const range = selection.getRangeAt(0);
            // Bereich auswählen: Ein Zeichen vor dem Cursor (offset - 1) bis zum Cursor (offset)
            range.setStart(node, offset - 1);
            range.setEnd(node, offset);
            // Ausgewählten Bereich (den Slash) löschen
            range.deleteContents();
        }
        return true
    }

    /**
     * shows or hides the selection of the cards - toggled without `visible`. opened, its search is emptied and has the
     * focus, so the card is found by typing. closed while the search has the focus (escape), the focus goes back to
     * where it was before, e.g. the text the selection was opened from with a slash
     */
    function setCardSelectVisibility(visible?: boolean) {
        if (visible === undefined) {
            visible = cardSelectVisible === false;
        }
        const search = cardSelect.querySelector<HTMLInputElement>(":scope > .editor-card-select-search");
        if (visible) {
            cardSelect.classList.remove("hidden")
            cardSelectVisible = true;
            if (search) {
                cardSelectFocusBefore = document.activeElement instanceof HTMLElement && document.activeElement !== search ? document.activeElement : null;
                search.value = "";
                filterCardSelect("");
                search.focus({ preventScroll: true });
            }
        } else {
            const focused = !!search && document.activeElement === search;
            cardSelect.classList.add("hidden");
            cardSelectVisible = false;
            if (focused && cardSelectFocusBefore?.isConnected) {
                cardSelectFocusBefore.focus({ preventScroll: true });
            }
            cardSelectFocusBefore = null;
        }
    }

    /**
     * shows the entries of the selection whose title or description contains the query (case ignored), and a group
     * only with one of them - the first one shown is marked, enter takes it (see `buildCardSelect`)
     */
    function filterCardSelect(query: string) {
        const term = query.trim().toLowerCase();
        let shown = 0;
        for (const section of cardSelect.querySelectorAll<HTMLElement>(":scope > .editor-card-select-list > section")) {
            let shownInSection = 0;
            for (const entry of section.querySelectorAll<HTMLLIElement>(":scope > ul > li")) {
                const match = !term || (entry.textContent ?? "").toLowerCase().includes(term);
                entry.classList.toggle("hidden", !match);
                if (match) shownInSection++;
            }
            section.classList.toggle("hidden", shownInSection === 0);
            shown += shownInSection;
        }
        cardSelect.querySelector(":scope > .editor-card-select-empty")?.classList.toggle("hidden", shown > 0);
        setCardSelectActive(getCardSelectShown()[0] ?? null);
    }

    /** the entries of the selection the search shows, in their order */
    function getCardSelectShown(): HTMLLIElement[] {
        return Array.from(cardSelect.querySelectorAll<HTMLLIElement>(":scope > .editor-card-select-list > section:not(.hidden) > ul > li:not(.hidden)"));
    }

    /** marks the entry the arrows are on and enter takes - the list scrolls to it, not for the mouse, which is on it */
    function setCardSelectActive(entry: HTMLLIElement | null, scroll: boolean = true) {
        for (const item of cardSelect.querySelectorAll(":scope > .editor-card-select-list li.active")) {
            item.classList.remove("active");
        }
        entry?.classList.add("active");
        if (scroll) entry?.scrollIntoView({ block: "nearest" });
    }

    async function buildCardSelect(): Promise<HTMLDivElement> {
        if (!editor) {
            throw "editor not found"
        }
        const cards = getCardsAllowed();
        const cardsByType: Record<string, EditorCard[]> = {};
        // by their group - the one of their kind, or one of their own (e.g. of a theme), offered after those
        for (const item of cards) {
            if (!(item.group in cardsByType)) {
                cardsByType[item.group] = [];
            }
            cardsByType[item.group]?.push(item)
        }

        const container = document.createElement("div");
        container.classList.add("editor-card-select");

        // the search above the list, which scrolls below it - see `filterCardSelect`
        const search = document.createElement("input");
        search.type = "search";
        search.classList.add("editor-card-select-search");
        search.placeholder = getText("search", "Search");
        search.setAttribute("aria-label", getText("search", "Search"));
        search.autocomplete = "off";
        const empty = document.createElement("p");
        empty.classList.add("meta", "editor-card-select-empty", "hidden");
        empty.textContent = getText("cardEmpty", "No card found");
        const list = document.createElement("div");
        list.classList.add("editor-card-select-list");
        container.append(search, empty, list);
        search.addEventListener("input", () => filterCardSelect(search.value));
        search.addEventListener("keydown", (event) => {
            const shown = getCardSelectShown();
            const active = cardSelect.querySelector<HTMLLIElement>(":scope > .editor-card-select-list li.active");
            const index = active ? shown.indexOf(active) : -1;
            switch (event.key) {
                case "ArrowDown":
                case "ArrowUp": {
                    event.preventDefault();
                    if (shown.length === 0) return
                    const step = event.key === "ArrowDown" ? 1 : -1;
                    setCardSelectActive(shown[(index + step + shown.length) % shown.length] ?? null);
                    break;
                }
                // takes the marked entry - and does not send the form the editor is in
                case "Enter":
                    if (event.isComposing) return
                    event.preventDefault();
                    active?.click();
                    break;
                case "Escape":
                    event.preventDefault();
                    // the selection of this editor only - not the one of the editor around it as well
                    event.stopPropagation();
                    setCardSelectVisibility(false);
                    break;
            }
        });

        for (const key in cardsByType) {
            const section = document.createElement("section");
            list.appendChild(section);
            const sectionTitle = document.createElement("div");
            sectionTitle.classList.add("title");
            section.appendChild(sectionTitle);
            sectionTitle.textContent = cardsByType[key]![0]?.kind_title ?? key;
            const ul = document.createElement("ul");
            section.appendChild(ul);
            for (const card of cardsByType[key]!) {
                const li = createSelectEntry(card, () => addEditorCard(card.type));
                li.setAttribute("data-card-type", card.type);
                ul.appendChild(li);
            }
        }

        const patterns = getPatternsAllowed();
        if (patterns.length > 0) {
            const section = document.createElement("section");
            section.dataset.group = "pattern";
            const title = document.createElement("div");
            title.classList.add("title");
            title.textContent = getText("pattern", "Patterns");
            const ul = document.createElement("ul");
            section.append(title, ul);
            for (const pattern of patterns) {
                ul.appendChild(createSelectEntry(pattern, () => addPattern(pattern)));
            }
            list.appendChild(section);
        }

        editor.appendChild(container);
        return container
    }

    /**
     * an entry of the selection: the icon, the title and, below it, what it is for
     */
    function createSelectEntry(entry: { title: string; subtitle: string | null; icon: string | null }, onSelect: () => void): HTMLLIElement {
        const li = document.createElement("li");
        // the icon as the backend delivers it - the markup of the svg helper, from the files of the backend
        if (entry.icon) {
            const icon = document.createElement("span");
            icon.classList.add("editor-card-select-icon");
            icon.setAttribute("aria-hidden", "true");
            icon.innerHTML = entry.icon;
            li.appendChild(icon);
        }
        const text = document.createElement("span");
        text.classList.add("editor-card-select-text");
        li.appendChild(text);
        const title = document.createElement("span");
        title.classList.add("editor-card-select-title");
        title.textContent = entry.title;
        text.appendChild(title);
        // cut to one line, whole in the tooltip
        if (entry.subtitle) {
            const subtitle = document.createElement("span");
            subtitle.classList.add("editor-card-select-subtitle");
            subtitle.textContent = entry.subtitle;
            text.appendChild(subtitle);
            li.title = entry.subtitle;
        }
        li.addEventListener("click", onSelect);
        // the mouse marks the entry as the arrows do, so one is marked at a time
        li.addEventListener("mousemove", () => {
            if (!li.classList.contains("active")) setCardSelectActive(li, false);
        });
        return li;
    }

    /**
     * the patterns that can be put in here: every card of one is taken, and one more level may be nested as deep as it is
     */
    function getPatternsAllowed(): EditorPattern[] {
        const offered = new Set(getCardsOffered().map(card => card.type));
        return patternAll.filter(pattern => pattern.card.every(type => offered.has(type)) && editorDepth + pattern.depth - 1 <= editorDepthMax);
    }

    /**
     * puts the cards of a pattern in - a copy, each with an id of its own (the cards within them get theirs in their editor)
     */
    function addPattern(pattern: EditorPattern) {
        let previous: HTMLDivElement | null = null;
        for (const block of pattern.content) {
            const created = addEditorCard(block.type, block.data ?? null, previous);
            previous = created ?? previous;
        }
    }

    /**
     * a new card of a type, its value set - from the templates of the editor of the page. not initialized yet: the
     * editor it is put in does that (see `initializeExistingCards`, `addEditorCard`)
     */
    function createCardElement(type: EditorCard["type"], data: unknown, id?: string): DocumentFragment | null {
        // a card with fields is edited as a form - one template for all of them, see the partial input/editor. so is a
        // card that is not there (e.g. of an extension that was removed), which keeps its value
        const definition = cardAll.find(card => card.type === type);
        const native = !definition?.field && type !== "form" && !!editorRoot.querySelector(`:scope > .editor-card-template[data-type="${CSS.escape(type)}"]`);
        const templateType = native ? type : "form";
        const cardElementTemplate = editorRoot.querySelector<HTMLTemplateElement>(`:scope > .editor-card-template[data-type="${CSS.escape(templateType)}"]`)
        if (!cardElementTemplate) {
            console.log(`template for ${type} not found`)
            return null
        }
        const clone = document.importNode(cardElementTemplate.content, true);
        const editorCard = clone.querySelector<HTMLDivElement>(".editor-card");
        if (!editorCard) return null
        if (templateType === "form") {
            editorCard.setAttribute("data-type", type);
        }
        // the template carries what the context of the page has as id
        delete editorCard.dataset.id;
        if (id) {
            editorCard.dataset.id = id;
        }
        const input = editorCard.querySelector<HTMLInputElement>(":scope > input.data-card");
        if (input) {
            input.value = typeof data === "string" ? data : (data && typeof data === "object" ? JSON.stringify(data) : "");
        }
        return clone;
    }

    function addEditorCard(type: EditorCard["type"], data: unknown = null, after: HTMLDivElement | null = null): HTMLDivElement | null {
        if (!editor) throw "editor not found"
        if (!editorInput) throw "editor input not found"
        const clone = createCardElement(type, data);
        const editorCard = clone?.querySelector<HTMLDivElement>(".editor-card");
        if (!clone || !editorCard) return null
        initializeEditorCard(editorCard);
        setupEditableEditorCard(editorCard);
        if (after) {
            after.closest(".editor-card-container")?.after(clone);
        } else if (elementToAddCardTo?.element.isConnected) {
            elementToAddCardTo.element.closest(".editor-card-container")?.[elementToAddCardTo.position](clone)
        } else {
            editorInput.appendChild(clone);
        }
        setCardSelectVisibility(false);
        updateDeleteButtons();
        buildData();
        return editorCard;
    }

    function deleteEditorCard(editorCardElement: HTMLDivElement) {
        const editorCardContainer = editorCardElement.closest<HTMLDivElement>(".editor-card-container");
        if (!editorCardContainer) throw "editor card container not found"
        // do not allow deleting the last element
        if (getOwnCards().length === 1) {
            return
        }
        editorCardContainer.remove();
        updateDeleteButtons();
        buildData();
    }

    function updateDeleteButtons() {
        const cards = getOwnCards();
        const deleteAllowed = cards.length > 1;
        for (const item of cards) {
            const buttonDelete = getCardActions(item)?.querySelector<HTMLButtonElement>("button[data-action=delete-card]")
            if (!buttonDelete) throw "no delete button found"
            if (deleteAllowed) {
                buttonDelete.removeAttribute("disabled")
            } else {
                buttonDelete.setAttribute("disabled", "")
            }
        }
    }

    async function getCards(): Promise<EditorCard[]> {
        return await new Promise<EditorCard[]>((resolve) => {
            socket.emit("editor/get-cards", (response: EditorCard[]) => resolve(Array.isArray(response) ? response : []))
        });
    }

    async function getPatterns(): Promise<EditorPattern[]> {
        return await new Promise<EditorPattern[]>((resolve) => {
            socket.emit("editor/get-patterns", (response: EditorPattern[]) => resolve(Array.isArray(response) ? response : []))
        });
    }

    /**
     * the cards this editor takes - only the types the field allows (`card` of the partial input/editor) and only
     * those that make html where the field takes html (`output`, e.g. a description). an editor within a card takes
     * those of the editor around it that its field accepts
     */
    function getCardsOffered(): EditorCard[] {
        if (nested) {
            return nested.offered;
        }
        const allowed = editor?.getAttribute("data-card")?.split(",").map(type => type.trim()).filter(Boolean);
        const output = editor?.getAttribute("data-output");
        return cardAll.filter(card => (
            (!allowed?.length || allowed.includes(card.type)) &&
            (!output || card.output === output)
        ));
    }

    /**
     * the cards that can be added here - those it takes, a card that holds cards only while one more level may be
     * nested (see `SettingThemeEditor.max_depth`)
     */
    function getCardsAllowed(): EditorCard[] {
        return getCardsOffered().filter(card => !card.nested || editorDepth < editorDepthMax);
    }

    function buildData() {
        if (!editor) {
            throw "editor not found"
        }
        const data: EditorContent[] = [];
        for (const item of getOwnCards()) {
            const type = item.getAttribute("data-type") as EditorCard["type"];
            if (!type) {
                continue
            }
            // stays with the card from now on - see `EditorContent.id`
            const id = item.dataset.id ||= createCardId();
            if (type === "separator") {
                data.push({ id, type });
                continue;
            }
            // the text of the card, or the json of the fields of a card edited as a form (see `initializeFormCard`)
            const value = item.querySelector<HTMLInputElement>(":scope > input.data-card")?.value;
            data.push({
                id,
                type,
                data: value && value !== "" ? value : null
            });
        }
        // an editor within a card gives its cards to the card
        if (nested) {
            nested.onChange(data);
            return;
        }
        const inputData = editor.querySelector<HTMLInputElement>(`:scope > input[type=hidden][name="${CSS.escape(editorName!)}"]`);
        if (!inputData) {
            throw "no data input found"
        }
        // one card whose text is the value of the field - see `raw` of the partial input/editor
        inputData.value = editor.getAttribute("data-raw") === "true" ? data[0]?.data ?? "" : JSON.stringify(data);
        // its value changed - e.g. for the preview of the content (content-preview). an event of its own, as `input`
        // would mark the form as changed while the editor is only set up
        editor.dispatchEvent(new CustomEvent("editor-change", { bubbles: true }));
    }

    function setEditorCardData(editorElement: HTMLDivElement) {
        const content = editorElement.querySelector<HTMLTextAreaElement>(".content")?.value ?? "";
        const editorData = editorElement.querySelector<HTMLInputElement>("input.data-card");
        if (!editorData) {
            throw "editor data element not found"
        }
        editorData.value = content;
        buildData();
    }

    function setupEditableEditorCard(editorCardElement: HTMLDivElement, lineNumbers: boolean = true) {
        switch (editorCardElement.getAttribute("data-type") as EditorCard["type"]) {
            case "html":
                enableHTMLAutoCloseTags(editorCardElement);
                enableHTMLSyntaxHighlighting(editorCardElement);
                enableHTMLAutoReplace(editorCardElement);
                if (lineNumbers) {
                    enableLineNumbers(editorCardElement)
                }
                editorCardElement.addEventListener("input", () => setEditorCardData(editorCardElement));
                break;
            case "css":
                enableCSSAutoCloseTags(editorCardElement);
                enableCSSSyntaxHighlighting(editorCardElement);
                enableCSSAutoReplace(editorCardElement);
                if (lineNumbers) {
                    enableLineNumbers(editorCardElement)
                }
                editorCardElement.addEventListener("input", () => setEditorCardData(editorCardElement));
                break;
            case "js":
                enableJSAutoCloseTags(editorCardElement);
                enableJSSyntaxHighlighting(editorCardElement);
                enableJSAutoReplace(editorCardElement);
                if (lineNumbers) {
                    enableLineNumbers(editorCardElement)
                }
                editorCardElement.addEventListener("input", () => setEditorCardData(editorCardElement));
                break;
            case "json":
                enableJSONAutoCloseTags(editorCardElement);
                enableJSONSyntaxHighlighting(editorCardElement);
                // indenting with tab, keeping the indent on enter - the same as for javascript
                enableJSAutoReplace(editorCardElement);
                if (lineNumbers) {
                    enableLineNumbers(editorCardElement)
                }
                editorCardElement.addEventListener("input", () => setEditorCardData(editorCardElement));
                break;
            case "markdown":
                enableMarkdownAutoCloseTags(editorCardElement);
                enableMarkdownSyntaxHighlighting(editorCardElement);
                enableMarkdownAutoReplace(editorCardElement);
                editorCardElement.addEventListener("input", () => setEditorCardData(editorCardElement));
                break;
            case "markdown-wysiwyg":
                enableWysiwygAutoCloseTags(editorCardElement);
                enableWysiwygMarkdown(editorCardElement);
                enableWysiwygAutoReplace(editorCardElement);
                break;
            case "mermaid":
                if (lineNumbers) {
                    enableLineNumbers(editorCardElement)
                }
                enableMermaidPreview(editorCardElement);
                editorCardElement.addEventListener("input", () => setEditorCardData(editorCardElement));
                break;
        }
    }

    function setLineNumbersVisibility(editorCardElement: HTMLDivElement, visible?: boolean) {
        switch (visible) {
            case true:
                editorCardElement.classList.add("has-line-numbers");
                break;
            case false:
                editorCardElement.classList.remove("has-line-numbers");
                break;
            case undefined:
                editorCardElement.classList.toggle("has-line-numbers");
                break;
        }
    }

    function enableLineNumbers(editorCardElement: HTMLDivElement) {
        const content = editorCardElement.querySelector<HTMLTextAreaElement>(".content");
        if (!content) return;

        const lineNumbersDiv = document.createElement("div");
        lineNumbersDiv.classList.add("line-numbers");
        editorCardElement.prepend(lineNumbersDiv);

        // hidden element to match line numbers to line breaks in text input
        const measurer = document.createElement("div");
        measurer.classList.add("measurer");
        editorCardElement.appendChild(measurer);

        const updateLineNumbers = () => {
            const computed = getComputedStyle(content);
            const lineHeight = parseFloat(computed.lineHeight) || parseFloat(computed.fontSize) * 1.2;
            measurer.style.font = `${computed.fontStyle} ${computed.fontWeight} ${computed.fontSize}/${computed.lineHeight} ${computed.fontFamily}`;
            measurer.style.width = `${content.clientWidth - parseFloat(computed.paddingLeft) - parseFloat(computed.paddingRight)}px`;

            measurer.innerHTML = "";
            const lineDivs = content.value.split('\n').map(line => {
                const div = document.createElement('div');
                div.textContent = line.length > 0 ? line : "";
                measurer.appendChild(div);
                return div;
            });

            const numberLines: string[] = [];
            lineDivs.forEach((div, index) => {
                const wrappedRows = Math.max(1, Math.round(div.getBoundingClientRect().height / lineHeight));
                numberLines.push(String(index + 1));
                for (let i = 1; i < wrappedRows; i++) {
                    numberLines.push('');
                }
            });
            lineNumbersDiv.innerHTML = numberLines.join('<br>');
        };

        updateLineNumbers();
        content.addEventListener("input", updateLineNumbers);

        // recalculate on resizing of window
        const resizeObserver = new ResizeObserver(() => updateLineNumbers());
        resizeObserver.observe(content);

        // scroll with content
        content.addEventListener("scroll", () => lineNumbersDiv.scrollTop = content.scrollTop);
    }

    function enableHTMLAutoReplace(editorCardElement: HTMLDivElement) {
        const content = editorCardElement.querySelector<HTMLTextAreaElement>(".content");
        if (!content) return;

        content.addEventListener("keydown", (e) => {
            const event = e as KeyboardEvent;
            if (content.readOnly) return;

            if (event.key === "Tab") {
                event.preventDefault();

                const start = content.selectionStart;
                const end = content.selectionEnd;
                const text = content.value;

                // determine line boundaries for selection
                const lineStart = start === 0 ? 0 : text.lastIndexOf("\n", start - 1) + 1;

                let effectiveEnd = end;
                if (end > start && text[end - 1] === "\n") {
                    effectiveEnd = end - 1;
                }
                const nextNewline = text.indexOf("\n", effectiveEnd);
                const lineEnd = nextNewline === -1 ? text.length : nextNewline;

                const selectedText = text.substring(lineStart, lineEnd);
                const lines = selectedText.split("\n");

                if (event.shiftKey) {
                    // outdent (shift + tab)
                    let firstLineRemoved = 0;
                    let totalRemoved = 0;

                    const newLines = lines.map((line, index) => {
                        let removeCount = 0;
                        if (line.startsWith("\t")) {
                            removeCount = 1;
                        } else {
                            while (removeCount < indentSpaces && (line[removeCount] === " " || line[removeCount] === "\u00A0")) {
                                removeCount++;
                            }
                        }
                        if (index === 0) {
                            firstLineRemoved = removeCount;
                        }
                        totalRemoved += removeCount;
                        return line.slice(removeCount);
                    });

                    const replacement = newLines.join("\n");
                    content.setRangeText(replacement, lineStart, lineEnd, "end");

                    const newStart = Math.max(lineStart, start - firstLineRemoved);
                    const newEnd = Math.max(newStart, end - totalRemoved);
                    content.selectionStart = newStart;
                    content.selectionEnd = newEnd;
                } else {
                    // indent (tab)
                    if (start !== end && lines.length > 1) {
                        // multi-line indent
                        const indentStr = " ".repeat(indentSpaces);
                        const newLines = lines.map(line => indentStr + line);
                        const replacement = newLines.join("\n");
                        content.setRangeText(replacement, lineStart, lineEnd, "end");

                        content.selectionStart = start + indentSpaces;
                        content.selectionEnd = end + (lines.length * indentSpaces);
                    } else {
                        // single cursor or single line selection indent
                        const spaces = " ".repeat(indentSpaces);
                        content.setRangeText(spaces, start, end, "end");
                    }
                }

                content.dispatchEvent(new Event("input", { bubbles: true }));
                return;
            }

            if (event.key === "Enter") {
                const start = content.selectionStart;
                const end = content.selectionEnd;
                const text = content.value;

                const textBefore = text.substring(0, start);
                const textAfter = text.substring(end);

                const beforeMatchBrace = textBefore.match(/\{[ \t]*$/);
                const afterMatchBrace = textAfter.match(/^[ \t]*\}/);

                const beforeMatchTag = textBefore.match(/<([a-zA-Z0-9\-]+)[^>]*>[ \t]*$/);
                const afterMatchTag = textAfter.match(/^[ \t]*<\/([a-zA-Z0-9\-]+)>/);

                if ((beforeMatchBrace && afterMatchBrace) || (beforeMatchTag && afterMatchTag && beforeMatchTag[1] === afterMatchTag[1])) {
                    event.preventDefault();

                    const lineBeforeCursor = textBefore.substring(textBefore.lastIndexOf("\n") + 1);
                    const currentIndentMatch = lineBeforeCursor.match(/^[ \t]*/);
                    const currentIndent = currentIndentMatch ? currentIndentMatch[0] : "";

                    const contentIndent = currentIndent + " ".repeat(indentSpaces);
                    const closingIndent = currentIndent;

                    let replaceStart = start;
                    let replaceEnd = end;

                    if (beforeMatchBrace && afterMatchBrace) {
                        replaceStart = start - (beforeMatchBrace[0].length - 1);
                        replaceEnd = end + (afterMatchBrace[0].length - 1);
                    } else if (beforeMatchTag && afterMatchTag) {
                        replaceStart = start - (beforeMatchTag[0].length - beforeMatchTag[0].lastIndexOf(">") - 1);
                        replaceEnd = end + (afterMatchTag[0].indexOf("</"));
                    }

                    const replacement = "\n" + contentIndent + "\n" + closingIndent;
                    content.setRangeText(replacement, replaceStart, replaceEnd, "end");

                    const newCursorPos = replaceStart + 1 + contentIndent.length;
                    content.selectionStart = newCursorPos;
                    content.selectionEnd = newCursorPos;

                    content.dispatchEvent(new Event("input", { bubbles: true }));
                    return;
                }

                const lineBeforeCursor = textBefore.substring(textBefore.lastIndexOf("\n") + 1);
                const leadingSpacesMatch = lineBeforeCursor.match(/^[ \t]+/);
                if (leadingSpacesMatch) {
                    event.preventDefault();
                    const indent = leadingSpacesMatch[0];
                    const replacement = "\n" + indent;
                    content.setRangeText(replacement, start, end, "end");

                    const newCursorPos = start + replacement.length;
                    content.selectionStart = newCursorPos;
                    content.selectionEnd = newCursorPos;

                    content.dispatchEvent(new Event("input", { bubbles: true }));
                    return;
                }
            }

            const start = content.selectionStart;
            const end = content.selectionEnd;

            const pairs: Record<string, string> = {
                '"': '"',
                "'": "'",
                '`': '`',
                '(': ')',
                '[': ']',
            };

            if (pairs[event.key] !== undefined) {
                event.preventDefault();

                content.setRangeText(event.key + pairs[event.key], start, end, "end");
                // move cursor between opening and closing tags
                content.selectionStart = content.selectionEnd = content.selectionStart - 1;
                return;
            }

            // handlebars
            if (event.key === "{") {
                // check if character before is already an "{"
                if (start > 0 && content.value.charAt(start - 1) === "{") {
                    event.preventDefault();
                    // add second opening bracket
                    content.setRangeText("{}}", start, end, "end");
                    // move cursor between opening and closing brackets
                    content.selectionStart = content.selectionEnd = content.selectionStart - 2;
                }
            }
        });
    }

    function enableHTMLSyntaxHighlighting(editorCardElement: HTMLDivElement) {
        const content = editorCardElement.querySelector<HTMLTextAreaElement>(".content");
        const preview = editorCardElement.querySelector<HTMLDivElement>(".preview");
        if (!content || !preview) return;

        content.addEventListener("input", () => {
            const rawText = content.value;

            // also supports multi line comments
            const comments: string[] = [];
            const extractComment = (match: string) => {
                const escaped = match
                    .replace(/&/g, '&amp;')
                    .replace(/</g, '&lt;')
                    .replace(/>/g, '&gt;');
                comments.push(`<span class='hl-comment'>${escaped}</span>`);
                return `\u0000${comments.length - 1}\u0000`;
            };
            const textWithoutComments = rawText
                .replace(/\{\{!--[\s\S]*?--\}\}/g, extractComment)
                .replace(/<!--[\s\S]*?-->/g, extractComment);

            // escape html entities
            let html = textWithoutComments
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;');

            // html
            html = html.replace(/&lt;(\/?)([a-zA-Z0-9\-]+)(.*?)&gt;/g, (_match, slash, tagName, rest) => {
                // attributes and values
                const coloredRest = rest.replace(/([a-zA-Z0-9\-]+)\s*=\s*(&quot;|".*?"|'.*?')/g,
                    "<span class='hl-attribute-key'>$1=</span><span class='hl-attribute-value'>$2</span>"
                );
                const openBracket = `<span class='hl-tag-bracket hl-tag-open'>&lt;</span>`;
                const closeBracket = `<span class='hl-tag-bracket hl-tag-close'>&gt;</span>`;
                const formattedSlash = slash ? `<span class='hl-tag-slash'>${slash}</span>` : '';

                return `${openBracket}<span class='hl-tag'>${formattedSlash}${tagName}</span>${coloredRest}${closeBracket}`;
            });

            // handlebars ({{ }} or {{{ }}})
            html = html.replace(/(\{\{[\s\S]*?\}\})/g, "<span class='hl-handlebars'>$1</span>");

            // replace place holder characters
            html = html.replace(/\u0000(\d+)\u0000/g, (_match, index) => comments[Number(index)] ?? '');

            preview.innerHTML = html;
        });
    }

    function enableHTMLAutoCloseTags(editorCardElement: HTMLDivElement) {
        const content = editorCardElement.querySelector<HTMLTextAreaElement>(".content");
        if (!content) return;

        content.addEventListener("input", (e) => {
            const event = e as InputEvent;

            // only react when an opening tag name was fully written
            if (event.data === ">") {
                const cursorPosition = content.selectionStart;
                const textBeforeCursor = content.value.substring(0, cursorPosition);

                const match = textBeforeCursor.match(/<([a-zA-Z0-9\-]+)[^>]*>$/);
                const voidElements = ["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"];

                if (match && match[1] && !voidElements.includes(match[1].toLowerCase())) {
                    const tagName = match[1];
                    const closingTag = `</${tagName}>`;
                    // add closing tag
                    content.setRangeText(closingTag, cursorPosition, cursorPosition, 'start');
                }
            }
        });
    }

    function enableCSSSyntaxHighlighting(editorCardElement: HTMLDivElement) {
        const content = editorCardElement.querySelector<HTMLTextAreaElement>(".content");
        const preview = editorCardElement.querySelector<HTMLDivElement>(".preview");
        if (!content || !preview) return;

        content.addEventListener("input", () => {
            const rawText = content.value;

            // held as placeholders rather than as entities until the rules below have run - see
            // `escapeForHighlighting`. a nested `&` would otherwise be torn apart by the element
            // selector rule further down
            let css = escapeForHighlighting(rawText);

            // comments (/* */)
            css = css.replace(/(\/\*[\s\S]*?\*\/)/g, "<span class='hl-comment'>$1</span>");

            // properties and values (color: red;)
            css = css.replace(/([a-zA-Z0-9\-]+)(\s*:\s*)([^;{\n\r]+)(;)/g, (match, prop, colonAndSpace, val, semi) => {
                return `<span class='hl-attribute-key'>${prop}</span>${colonAndSpace}<span class='hl-attribute-value'>${val}</span>${semi}`;
            });

            // selectors
            css = css.replace(/([^\n\r\{]+)(\s*\{)/g, (match, selector, brace) => {
                // skip already processed properties
                if (selector.includes('<span')) return match;

                let coloredSelector = selector;
                // pseudo classes (:) and elements (::)
                coloredSelector = coloredSelector.replace(/(::?[a-zA-Z0-9\-]+)/g, "<span class='hl-pseudo'>$1</span>");
                // class selectors (.class-name)
                coloredSelector = coloredSelector.replace(/(\.[a-zA-Z_\-][a-zA-Z0-9_\-]*)/g, "<span class='hl-class-selector'>$1</span>");
                // id selectors (#id-name)
                coloredSelector = coloredSelector.replace(/(#[a-zA-Z_\-][a-zA-Z0-9_\-]*)/g, "<span class='hl-id-selector'>$1</span>");
                // element selectors (div, section, ...), excluding parts already wrapped above
                coloredSelector = coloredSelector.replace(/(?<![.#:])(?![^<]*>)\b([a-zA-Z][a-zA-Z0-9\-]*)\b/g, "<span class='hl-tag'>$1</span>");

                return coloredSelector + brace;
            });

            preview.innerHTML = restoreHighlightingEntities(css);
        });
    }

    function enableCSSAutoCloseTags(editorCardElement: HTMLDivElement) {
        const content = editorCardElement.querySelector<HTMLTextAreaElement>(".content");
        if (!content) return;

        content.addEventListener("input", (e) => {
            const event = e as InputEvent;

            if (event.data === "{") {
                const cursorPosition = content.selectionStart;
                content.setRangeText("}", cursorPosition, cursorPosition, "end");

                // move cursor between brackets
                content.selectionStart = cursorPosition;
                content.selectionEnd = cursorPosition;
            }
        });
    }

    function enableCSSAutoReplace(editorElement: HTMLDivElement) {
        const content = editorElement.querySelector<HTMLTextAreaElement>(".content");
        if (!content) return;

        content.addEventListener("keydown", (e) => {
            const event = e as KeyboardEvent;
            if (content.readOnly) return;

            if (event.key === "Tab") {
                event.preventDefault();

                const start = content.selectionStart;
                const end = content.selectionEnd;
                const text = content.value;

                // determine line boundaries for selection
                const lineStart = start === 0 ? 0 : text.lastIndexOf("\n", start - 1) + 1;

                let effectiveEnd = end;
                if (end > start && text[end - 1] === "\n") {
                    effectiveEnd = end - 1;
                }
                const nextNewline = text.indexOf("\n", effectiveEnd);
                const lineEnd = nextNewline === -1 ? text.length : nextNewline;

                const selectedText = text.substring(lineStart, lineEnd);
                const lines = selectedText.split("\n");

                if (event.shiftKey) {
                    // outdent (shift + tab)
                    let firstLineRemoved = 0;
                    let totalRemoved = 0;

                    const newLines = lines.map((line, index) => {
                        let removeCount = 0;
                        if (line.startsWith("\t")) {
                            removeCount = 1;
                        } else {
                            while (removeCount < indentSpaces && line[removeCount] === " ") {
                                removeCount++;
                            }
                        }
                        if (index === 0) {
                            firstLineRemoved = removeCount;
                        }
                        totalRemoved += removeCount;
                        return line.slice(removeCount);
                    });

                    const replacement = newLines.join("\n");
                    content.setRangeText(replacement, lineStart, lineEnd, "end");

                    const newStart = Math.max(lineStart, start - firstLineRemoved);
                    const newEnd = Math.max(newStart, end - totalRemoved);
                    content.selectionStart = newStart;
                    content.selectionEnd = newEnd;
                } else {
                    // indent (tab)
                    if (start !== end && lines.length > 1) {
                        // multi-line indent
                        const indentStr = " ".repeat(indentSpaces);
                        const newLines = lines.map(line => indentStr + line);
                        const replacement = newLines.join("\n");
                        content.setRangeText(replacement, lineStart, lineEnd, "end");

                        content.selectionStart = start + indentSpaces;
                        content.selectionEnd = end + (lines.length * indentSpaces);
                    } else {
                        // single cursor or single line selection indent
                        const spaces = " ".repeat(indentSpaces);
                        content.setRangeText(spaces, start, end, "end");
                    }
                }

                content.dispatchEvent(new Event("input", { bubbles: true }));
                return;
            }

            if (event.key === "Enter") {
                const start = content.selectionStart;
                const end = content.selectionEnd;
                const text = content.value;

                const textBefore = text.substring(0, start);
                const textAfter = text.substring(end);

                const beforeMatch = textBefore.match(/\{[ \t]*$/);
                const afterMatch = textAfter.match(/^[ \t]*\}/);

                if (beforeMatch && afterMatch) {
                    event.preventDefault();

                    const openBraces = (textBefore.match(/\{/g) || []).length;
                    const closeBraces = (textBefore.match(/\}/g) || []).length;
                    const level = Math.max(1, openBraces - closeBraces);

                    const contentIndent = " ".repeat(level * indentSpaces);
                    const closingIndent = " ".repeat(Math.max(0, level - 1) * indentSpaces);

                    const replaceStart = start - (beforeMatch[0].length - 1);
                    const replaceEnd = end + (afterMatch[0].length - 1);

                    const replacement = "\n" + contentIndent + "\n" + closingIndent;
                    content.setRangeText(replacement, replaceStart, replaceEnd, "end");

                    const newCursorPos = replaceStart + 1 + contentIndent.length;
                    content.selectionStart = newCursorPos;
                    content.selectionEnd = newCursorPos;

                    content.dispatchEvent(new Event("input", { bubbles: true }));
                    return;
                }

                const lineBeforeCursor = textBefore.substring(textBefore.lastIndexOf("\n") + 1);
                const leadingSpacesMatch = lineBeforeCursor.match(/^[ \t]+/);
                if (leadingSpacesMatch) {
                    event.preventDefault();
                    const indent = leadingSpacesMatch[0];
                    const replacement = "\n" + indent;
                    content.setRangeText(replacement, start, end, "end");

                    const newCursorPos = start + replacement.length;
                    content.selectionStart = newCursorPos;
                    content.selectionEnd = newCursorPos;

                    content.dispatchEvent(new Event("input", { bubbles: true }));
                    return;
                }
            }
        });
    }

    function enableJSSyntaxHighlighting(editorCardElement: HTMLDivElement) {
        const content = editorCardElement.querySelector<HTMLTextAreaElement>(".content");
        const preview = editorCardElement.querySelector<HTMLDivElement>(".preview");
        if (!content || !preview) return;

        content.addEventListener("input", () => {
            const rawText = content.value || "";

            // escape html entities
            let js = rawText
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;');

            // multi line comments (/* */))
            js = js.replace(/(\/\*[\s\S]*?\*\/)/g, "<span class='hl-comment'>$1</span>");
            // single line comments (//)
            js = js.replace(/(\/\/[^\n]*)/g, "<span class='hl-comment'>$1</span>");

            // strings ('' and "")
            js = js.replace(/(?![^<]*>)(&quot;|&#39;|"|'|`)(.*?)\1/g, "<span class='hl-string'>$1$2$1</span>");

            // booleans (true / false)
            js = js.replace(/(?![^<]*>)\b(true|false)\b/g, "<span class='hl-boolean'>$1</span>");

            // reserved keywords
            const keywords = "const|let|var|function|return|if|else|for|while|class|new|import|export|true|false|null|undefined|switch|case|break|default|async|await";
            // true/false are already highlighted separately as hl-boolean above
            const highlightKeywords = keywords.split("|").filter(keyword => keyword !== "true" && keyword !== "false").join("|");

            const varNames = new Set<string>();
            const constVarNames = new Set<string>();

            // searches for variable names after const, let and var
            const declarationRegex = /\b(const|let|var)\s+([a-zA-Z_$][0-9a-zA-Z_$]*)\b/g;
            let match;
            while ((match = declarationRegex.exec(rawText)) !== null) {
                const kind = match[1];
                const varName = match[2];
                if (!varName) continue
                // prevents reserved keywords being treated as variable names
                if (keywords.includes(varName)) continue
                if (kind === "const") {
                    constVarNames.add(varName)
                } else {
                    varNames.add(varName)
                }
            }

            if (constVarNames.size > 0) {
                const constVarRegex = new RegExp(`(?![^<]*>)\\b(${Array.from(constVarNames).join('|')})\\b`, "g");
                js = js.replace(constVarRegex, "<span class='hl-const-variable'>$1</span>");
            }

            if (varNames.size > 0) {
                const varRegex = new RegExp(`(?![^<]*>)\\b(${Array.from(varNames).join('|')})\\b`, "g");
                js = js.replace(varRegex, "<span class='hl-variable'>$1</span>");
            }

            // functions
            js = js.replace(/(?![^<]*>)\b([a-zA-Z0-9_]+)(\s*\()/g, (match, funcName, parenthesis) => {
                return `<span class='hl-function'>${funcName}</span>${parenthesis}`;
            });

            // reserved keywords
            const keywordRegex = new RegExp(`(?![^<]*>)\\b(${highlightKeywords})\\b`, "g");
            js = js.replace(keywordRegex, "<span class='hl-keyword'>$1</span>");

            // numbers
            js = js.replace(/(?![^<]*>)\b(\d+)\b/g, "<span class='hl-number'>$1</span>");

            preview.innerHTML = js;
        });
    }

    function enableJSAutoCloseTags(editorCardElement: HTMLDivElement) {
        const content = editorCardElement.querySelector<HTMLTextAreaElement>(".content");
        if (!content) return;

        let isAutoClosing = false;

        content.addEventListener("input", (e) => {
            if (isAutoClosing) return;

            const event = e as InputEvent;
            if (!event.data) return;

            const closingPairs: { [key: string]: string } = {
                "{": "}",
                "(": ")",
                "[": "]",
                '"': '"',
                "'": "'",
                "`": "`"
            };

            const closingChar = closingPairs[event.data];
            if (!closingChar) return

            isAutoClosing = true;
            // the current position after typing the first char
            const cursorPosition = content.selectionStart;
            // add the closing char at the cursor position
            // add closing character
            content.setRangeText(closingChar, cursorPosition, cursorPosition, "end");
            // move the cursor back between the opening and closing char
            content.selectionStart = cursorPosition;
            content.selectionEnd = cursorPosition;
            isAutoClosing = false;
        });
    }

    function enableJSAutoReplace(editorCardElement: HTMLDivElement) {
        const content = editorCardElement.querySelector<HTMLTextAreaElement>(".content");
        if (!content) return;

        content.addEventListener("keydown", (e) => {
            const event = e as KeyboardEvent;
            if (content.readOnly) return;

            if (event.key === "Tab") {
                event.preventDefault();

                const start = content.selectionStart;
                const end = content.selectionEnd;
                const text = content.value;

                // determine line boundaries for selection
                const lineStart = start === 0 ? 0 : text.lastIndexOf("\n", start - 1) + 1;

                let effectiveEnd = end;
                if (end > start && text[end - 1] === "\n") {
                    effectiveEnd = end - 1;
                }
                const nextNewline = text.indexOf("\n", effectiveEnd);
                const lineEnd = nextNewline === -1 ? text.length : nextNewline;

                const selectedText = text.substring(lineStart, lineEnd);
                const lines = selectedText.split("\n");

                if (event.shiftKey) {
                    // outdent (shift + tab)
                    let firstLineRemoved = 0;
                    let totalRemoved = 0;

                    const newLines = lines.map((line, index) => {
                        let removeCount = 0;
                        if (line.startsWith("\t")) {
                            removeCount = 1;
                        } else {
                            while (removeCount < indentSpaces && line[removeCount] === " ") {
                                removeCount++;
                            }
                        }
                        if (index === 0) {
                            firstLineRemoved = removeCount;
                        }
                        totalRemoved += removeCount;
                        return line.slice(removeCount);
                    });

                    const replacement = newLines.join("\n");
                    content.setRangeText(replacement, lineStart, lineEnd, "end");

                    const newStart = Math.max(lineStart, start - firstLineRemoved);
                    const newEnd = Math.max(newStart, end - totalRemoved);
                    content.selectionStart = newStart;
                    content.selectionEnd = newEnd;
                } else {
                    // indent (tab)
                    if (start !== end && lines.length > 1) {
                        // multi-line indent
                        const indentStr = " ".repeat(indentSpaces);
                        const newLines = lines.map(line => indentStr + line);
                        const replacement = newLines.join("\n");
                        content.setRangeText(replacement, lineStart, lineEnd, "end");

                        content.selectionStart = start + indentSpaces;
                        content.selectionEnd = end + (lines.length * indentSpaces);
                    } else {
                        // single cursor or single line selection indent
                        const spaces = " ".repeat(indentSpaces);
                        content.setRangeText(spaces, start, end, "end");
                    }
                }

                content.dispatchEvent(new Event("input", { bubbles: true }));
                return;
            }

            if (event.key === "Enter") {
                const start = content.selectionStart;
                const end = content.selectionEnd;
                const text = content.value;

                const textBefore = text.substring(0, start);
                const textAfter = text.substring(end);

                const beforeMatch = textBefore.match(/\{[ \t]*$/);
                const afterMatch = textAfter.match(/^[ \t]*\}/);

                if (beforeMatch && afterMatch) {
                    event.preventDefault();

                    const openBraces = (textBefore.match(/\{/g) || []).length;
                    const closeBraces = (textBefore.match(/\}/g) || []).length;
                    const level = Math.max(1, openBraces - closeBraces);

                    const contentIndent = " ".repeat(level * indentSpaces);
                    const closingIndent = " ".repeat(Math.max(0, level - 1) * indentSpaces);

                    const replaceStart = start - (beforeMatch[0].length - 1);
                    const replaceEnd = end + (afterMatch[0].length - 1);

                    const replacement = "\n" + contentIndent + "\n" + closingIndent;
                    content.setRangeText(replacement, replaceStart, replaceEnd, "end");

                    const newCursorPos = replaceStart + 1 + contentIndent.length;
                    content.selectionStart = newCursorPos;
                    content.selectionEnd = newCursorPos;

                    content.dispatchEvent(new Event("input", { bubbles: true }));
                    return;
                }

                const lineBeforeCursor = textBefore.substring(textBefore.lastIndexOf("\n") + 1);
                const leadingSpacesMatch = lineBeforeCursor.match(/^[ \t]+/);
                if (leadingSpacesMatch) {
                    event.preventDefault();
                    const indent = leadingSpacesMatch[0];
                    const replacement = "\n" + indent;
                    content.setRangeText(replacement, start, end, "end");

                    const newCursorPos = start + replacement.length;
                    content.selectionStart = newCursorPos;
                    content.selectionEnd = newCursorPos;

                    content.dispatchEvent(new Event("input", { bubbles: true }));
                    return;
                }
            }
        });
    }

    /**
     * colors the keys, strings, numbers and literals of json and says where it is invalid - below the card, with the
     * message of the parser. an empty card is no error
     */
    function enableJSONSyntaxHighlighting(editorCardElement: HTMLDivElement) {
        const content = editorCardElement.querySelector<HTMLTextAreaElement>(".content");
        const preview = editorCardElement.querySelector<HTMLDivElement>(".preview");
        const error = editorCardElement.querySelector<HTMLDivElement>(".json-error");
        if (!content || !preview) return;

        const escape = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
        // a string (a key when a colon follows), a literal or a number
        const token = /("(?:\\.|[^"\\\n])*")(\s*:)?|\b(true|false|null)\b|-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b/g;

        content.addEventListener("input", () => {
            const raw = content.value || "";
            let html = "";
            let last = 0;
            for (const match of raw.matchAll(token)) {
                html += escape(raw.slice(last, match.index));
                if (match[1] !== undefined) {
                    html += match[2] !== undefined
                        ? `<span class='hl-key'>${escape(match[1])}</span>${escape(match[2])}`
                        : `<span class='hl-string'>${escape(match[1])}</span>`;
                } else if (match[3] !== undefined) {
                    html += `<span class='hl-boolean'>${match[3]}</span>`;
                } else {
                    html += `<span class='hl-number'>${match[0]}</span>`;
                }
                last = (match.index ?? 0) + match[0].length;
            }
            html += escape(raw.slice(last));
            preview.innerHTML = html;

            if (!error) return;
            let message: string | null = null;
            if (raw.trim() !== "") {
                try {
                    JSON.parse(raw);
                } catch (parseError) {
                    message = parseError instanceof Error ? parseError.message : String(parseError);
                }
            }
            error.textContent = message ?? "";
            error.hidden = message === null;
            editorCardElement.classList.toggle("json-invalid", message !== null);
        });
    }

    /**
     * closes the brackets and quotes of json as they are typed
     */
    function enableJSONAutoCloseTags(editorCardElement: HTMLDivElement) {
        const content = editorCardElement.querySelector<HTMLTextAreaElement>(".content");
        if (!content) return;

        let isAutoClosing = false;
        const closingPairs: Record<string, string> = { "{": "}", "[": "]", '"': '"' };

        content.addEventListener("input", (e) => {
            if (isAutoClosing || content.readOnly) return;
            const event = e as InputEvent;
            if (!event.data) return;
            const cursorPosition = content.selectionStart;
            // typed over a closing char that was added before - kept once instead of twice
            if (['"', "}", "]"].includes(event.data) && content.value[cursorPosition] === event.data) {
                const quoteOpening = event.data === '"' && (content.value.slice(0, cursorPosition - 1).split('"').length - 1) % 2 === 0;
                if (!quoteOpening) {
                    isAutoClosing = true;
                    content.setRangeText("", cursorPosition, cursorPosition + 1, "start");
                    isAutoClosing = false;
                    return;
                }
            }
            const closingChar = closingPairs[event.data];
            if (!closingChar) return;
            isAutoClosing = true;
            content.setRangeText(closingChar, cursorPosition, cursorPosition, "end");
            content.selectionStart = cursorPosition;
            content.selectionEnd = cursorPosition;
            isAutoClosing = false;
        });
    }

    function enableMarkdownSyntaxHighlighting(editorElement: HTMLDivElement) {
        const content = editorElement.querySelector<HTMLTextAreaElement>(".content");
        const preview = editorElement.querySelector<HTMLDivElement>(".preview");
        if (!content || !preview) return;

        content.addEventListener("input", () => {
            const rawText = content.value || "";

            // escape html entities
            let md = rawText
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;');

            // multi line code blocks
            md = md.replace(/(`{3})([\s\S]*?)\1/g, "<span class='hl-code-block'>$1$2$1</span>");

            // inline code blocks
            md = md.replace(/(?![^<]*>)(`)(.*?)\1/g, "<span class='hl-code-inline'>$1$2$1</span>");

            // strong text (** and __)
            md = md.replace(/(?![^<]*>)(\*\*|__)(.*?)\1/g, "<span class='hl-bold'>$1$2$1</span>");

            // italic text (* and _)
            md = md.replace(/(?![^<]*>)(\*|_)(.*?)\1/g, "<span class='hl-italic'>$1$2$1</span>");

            // headings
            md = md.replace(/(?![^<]*>)^(#+\s+.*)$/gm, "<span class='hl-heading'>$1</span>");

            // block quotes (> and &gt;)
            md = md.replace(/(?![^<]*>)^(&gt;\s+.*)$/gm, "<span class='hl-quote'>$1</span>");

            // lists (- and *)
            md = md.replace(/(?![^<]*>)^([ \t]*[-*+][ \t]+)/gm, "<span class='hl-list'>$1</span>");

            // links ([text](URL))
            md = md.replace(/(?![^<]*>)(\[.*?\])(\(.*?\))/g, "<span class='hl-link-text'>$1</span><span class='hl-link-url'>$2</span>");

            // forces rendering of last line
            if (rawText.endsWith("\n")) {
                md += "\n ";
            }

            // convert line breaks into html
            // needs to happen at the end for the other regex-rules to work
            md = md.replace(/\n/g, "<br>");

            preview.innerHTML = md;
        });
    }

    function enableMarkdownAutoCloseTags(editorElement: HTMLDivElement) {
        const content = editorElement.querySelector<HTMLTextAreaElement>(".content");
        if (!content) return;

        /** whether the character that is typed gets a closing one - see `getPairAction` */
        let close = false;

        content.addEventListener("beforeinput", (event) => {
            close = false;
            const { selectionStart: start, selectionEnd: end, value } = content;
            if (event.inputType !== "insertText" || event.data?.length !== 1 || event.isComposing) return;
            // the bullet of a list is no formatting - the closing one after it goes
            if (event.data === " " && start === end && isLoneMarker(value.slice(0, start), value.slice(start))) {
                content.setRangeText("", start, start + 1, "end");
                return;
            }
            const action = getPairAction(event.data, value.slice(0, start), value.slice(end));
            close = action === "close";
            if (action === "skip" && start === end) {
                event.preventDefault();
                content.setSelectionRange(start + 1, start + 1);
            }
        });

        content.addEventListener("input", (e) => {
            const event = e as InputEvent;
            if (!close || !event.data) return;
            close = false;

            const position = content.selectionStart;
            content.setRangeText(getClosing(event.data), position, position, "start");
        });
    }

    function enableMarkdownAutoReplace(editorElement: HTMLDivElement) {
        const content = editorElement.querySelector<HTMLTextAreaElement>(".content");
        if (!content) return;

        // the numbers of a list go on without a gap after an entry was deleted
        let lineCount = 0;
        content.addEventListener("beforeinput", () => {
            lineCount = content.value.split("\n").length;
        });
        content.addEventListener("input", (event) => {
            const { inputType } = event as InputEvent;
            const removed = lineCount - content.value.split("\n").length;
            if (!inputType?.startsWith("delete") || removed <= 0) return;
            const caret = content.selectionStart;
            const text = closeNumberGap(content.value, caret, removed);
            if (text === null) return;
            // only the lines that change - as typed, so it can be undone
            let start = 0;
            while (content.value[start] === text[start]) start++;
            const rest = content.value.length - start;
            let same = 0;
            while (same < Math.min(rest, text.length - start) && content.value.at(-1 - same) === text.at(-1 - same)) same++;
            content.setSelectionRange(start, content.value.length - same);
            document.execCommand("insertText", false, text.slice(start, text.length - same));
            content.setSelectionRange(caret, caret);
        });

        content.addEventListener("keydown", (e) => {
            const event = e as KeyboardEvent;
            if (content.readOnly) return;

            if (event.key === "Tab") {
                event.preventDefault();

                const start = content.selectionStart;
                const end = content.selectionEnd;
                const text = content.value;

                // determine line boundaries for selection
                const lineStart = start === 0 ? 0 : text.lastIndexOf("\n", start - 1) + 1;

                let effectiveEnd = end;
                if (end > start && text[end - 1] === "\n") {
                    effectiveEnd = end - 1;
                }
                const nextNewline = text.indexOf("\n", effectiveEnd);
                const lineEnd = nextNewline === -1 ? text.length : nextNewline;

                const selectedText = text.substring(lineStart, lineEnd);
                const lines = selectedText.split("\n");

                if (event.shiftKey) {
                    // outdent (shift + tab)
                    let firstLineRemoved = 0;
                    let totalRemoved = 0;

                    const newLines = lines.map((line, index) => {
                        let removeCount = 0;
                        if (line.startsWith("\t")) {
                            removeCount = 1;
                        } else {
                            while (removeCount < indentSpaces && (line[removeCount] === " " || line[removeCount] === "\u00A0")) {
                                removeCount++;
                            }
                        }
                        if (index === 0) {
                            firstLineRemoved = removeCount;
                        }
                        totalRemoved += removeCount;
                        return line.slice(removeCount);
                    });

                    const replacement = newLines.join("\n");
                    content.setRangeText(replacement, lineStart, lineEnd, "end");

                    const newStart = Math.max(lineStart, start - firstLineRemoved);
                    const newEnd = Math.max(newStart, end - totalRemoved);
                    content.selectionStart = newStart;
                    content.selectionEnd = newEnd;
                } else {
                    // indent (tab)
                    if ((start !== end && lines.length > 1) || /^[ \t]*([-+*]|\d{1,9}[.)])[ \t]/.test(selectedText)) {
                        // multi-line indent, and an entry of a list, which goes a level deeper
                        const indentStr = " ".repeat(indentSpaces);
                        const newLines = lines.map(line => indentStr + line);
                        const replacement = newLines.join("\n");
                        content.setRangeText(replacement, lineStart, lineEnd, "end");

                        content.selectionStart = start + indentSpaces;
                        content.selectionEnd = end + (lines.length * indentSpaces);
                    } else {
                        // single cursor or single line selection indent
                        const spaces = " ".repeat(indentSpaces);
                        content.setRangeText(spaces, start, end, "end");
                    }
                }

                content.dispatchEvent(new Event("input", { bubbles: true }));
                return;
            }

            if (event.key === "Enter") {
                const start = content.selectionStart;
                const end = content.selectionEnd;
                const text = content.value;

                const textBefore = text.substring(0, start);
                const textAfter = text.substring(end);

                const beforeMatch = textBefore.match(/\{[ \t]*$/);
                const afterMatch = textAfter.match(/^[ \t]*\}/);

                if (beforeMatch && afterMatch) {
                    event.preventDefault();

                    const openBraces = (textBefore.match(/\{/g) || []).length;
                    const closeBraces = (textBefore.match(/\}/g) || []).length;
                    const level = Math.max(1, openBraces - closeBraces);

                    const contentIndent = " ".repeat(level * indentSpaces);
                    const closingIndent = " ".repeat(Math.max(0, level - 1) * indentSpaces);

                    const replaceStart = start - (beforeMatch[0].length - 1);
                    const replaceEnd = end + (afterMatch[0].length - 1);

                    const replacement = "\n" + contentIndent + "\n" + closingIndent;
                    content.setRangeText(replacement, replaceStart, replaceEnd, "end");

                    const newCursorPos = replaceStart + 1 + contentIndent.length;
                    content.selectionStart = newCursorPos;
                    content.selectionEnd = newCursorPos;

                    content.dispatchEvent(new Event("input", { bubbles: true }));
                    return;
                }

                if (event.shiftKey || event.isComposing || start !== end) return;
                // the closing characters of a formatting stay with its text
                const closing = /\S$/.test(textBefore) ? /^(?:\*{1,3}|_{1,3}|`)(?=\n|$)/.exec(textAfter)?.[0].length ?? 0 : 0;
                content.setSelectionRange(start + closing, start + closing);
                const change = continueMarkdown(text, start + closing);
                if (change) {
                    event.preventDefault();
                    content.setSelectionRange(change.start, change.end);
                    // as typed, so it can be undone - and sends the event of the change
                    document.execCommand(change.text ? "insertText" : "delete", false, change.text);
                    content.setSelectionRange(change.caret, change.caret);
                }
            }
        });
    }

    function enableWysiwygMarkdown(editorCard: HTMLDivElement) {
        const content = editorCard.querySelector<HTMLDivElement>('.content[contenteditable="true"]');
        const hiddenInput = editorCard.querySelector<HTMLInputElement>('input.data-card');

        if (!content || !hiddenInput) return;

        // a formatting the caret is at the end of is left with the arrow, also where no text follows it
        content.addEventListener("keydown", (event) => {
            const selection = window.getSelection();
            if (event.key !== "ArrowRight" || event.shiftKey || event.altKey || event.metaKey || event.ctrlKey || !selection?.isCollapsed || !selection.focusNode) return;
            const format = (selection.focusNode as Element).closest?.("b, strong, i, em, del, s, code, a") ?? selection.focusNode.parentElement?.closest("b, strong, i, em, del, s, code, a");
            if (!format || !content.contains(format)) return;
            const rest = document.createRange();
            rest.selectNodeContents(format);
            rest.setStart(selection.focusNode, selection.focusOffset);
            if (rest.toString() || format.nextSibling?.textContent) return;
            event.preventDefault();
            const space = document.createTextNode("\u200B");
            format.after(space);
            selection.collapse(space, 1);
        });

        // enter in a quote goes on in the next line of it, in an empty line it ends the quote - the browser only divides it
        content.addEventListener("keydown", (event) => {
            const selection = window.getSelection();
            const node = selection?.focusNode;
            const quote = (node instanceof Element ? node : node?.parentElement)?.closest("blockquote");
            if (event.key !== "Enter" || event.shiftKey || event.isComposing || !selection?.rangeCount || !quote || !content.contains(quote)) return;
            event.preventDefault();
            const range = selection.getRangeAt(0);
            range.deleteContents();
            const ended = !quote.textContent?.replace(/\u200B/g, "").trim();
            const line = document.createElement(ended ? "div" : "blockquote");
            if (!ended) {
                range.setEnd(quote, quote.childNodes.length);
                line.append(range.extractContents());
            }
            if (!line.textContent) {
                line.replaceChildren(document.createElement("br"));
            }
            quote.after(line);
            if (ended) {
                quote.remove();
            } else if (!quote.textContent) {
                quote.replaceChildren(document.createElement("br"));
            }
            selection.collapse(line, 0);
            content.dispatchEvent(new Event("input", { bubbles: true }));
        });

        content.addEventListener("input", (e) => {
            // the browser has created the new line
            if ((e as InputEvent).inputType === "insertParagraph") {
                const selection = window.getSelection();
                if (!selection || !selection.focusNode) return;

                const node = selection.focusNode;
                const block = node.nodeType === Node.TEXT_NODE ? node.parentElement?.closest("div, li") : (node as HTMLElement).closest?.("div, li");

                if (block && block !== content) {
                    // delete all inherited tags if the line is completly empty (besides hidden space characters)
                    const text = block.textContent?.replace(/\u200B/g, '').trim();
                    if (!text) {
                        block.innerHTML = "<br>";

                        const range = document.createRange();
                        range.selectNodeContents(block);
                        range.collapse(true);
                        selection.removeAllRanges();
                        selection.addRange(range);
                    }
                }
            }
        });

        const renderMarkdownToHtml = (md: string) => {
            const escaped = renderMarkdownList(md.replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'));
            let html = escaped
                .replace(/^######\s+(.+)$/gm, '<h6>$1</h6>')
                .replace(/^#####\s+(.+)$/gm, '<h5>$1</h5>')
                .replace(/^####\s+(.+)$/gm, '<h4>$1</h4>')
                .replace(/^###\s+(.+)$/gm, '<h3>$1</h3>')
                .replace(/^##\s+(.+)$/gm, '<h2>$1</h2>')
                .replace(/^#\s+(.+)$/gm, '<h1>$1</h1>')
                .replace(/^&gt;\s+(.+)$/gm, '<blockquote>$1</blockquote>')
                .replace(/^-{3,}$/gm, '<hr>')
                .replace(/\*\*(?!\s)(.+?)(?<!\s)\*\*/g, '<b>$1</b>')
                .replace(/(?<![\p{L}\p{N}])__(?!\s)(.+?)(?<!\s)__(?![\p{L}\p{N}])/gu, '<b>$1</b>')
                .replace(/(?<!\*)\*(?![\s*])(.+?)(?<![\s*])\*(?!\*)/g, '<i>$1</i>')
                .replace(/(?<![\p{L}\p{N}_])_(?![\s_])(.+?)(?<![\s_])_(?![\p{L}\p{N}_])/gu, '<i>$1</i>')
                .replace(/~~(.+?)~~/g, '<del>$1</del>')
                .replace(/`(.+?)`/g, '<code>$1</code>')
                // only links that open a page - no javascript: or data: urls
                .replace(/\[(.+?)\]\((.+?)\)/g, (_match, text, url) => /^(https?:|mailto:|\/|#)/i.test(url)
                    ? `<a href="${url}" target="_blank" rel="noopener noreferrer">${text}</a>`
                    : text);

            // the line breaks around a block are taken out - not the empty lines between two of them
            html = html.replace(/(<\/(?:h[1-6]|ul|ol|blockquote)>|<hr>)((?:[ \t]*\n){2,})[ \t]*(?=<(?:h[1-6]|ul|ol|blockquote|hr)\b)/g,
                (_match, tag: string, line: string) => tag + '<br>'.repeat(line.split('\n').length - 2));
            html = html.replace(/(<\/(h[1-6]|ul|ol|blockquote)>)[ \t]*\n/g, '$1');
            html = html.replace(/\n[ \t]*(<(h[1-6]|ul|ol|blockquote)(?: start="\d+")?>)/g, '$1');
            html = html.replace(/(<hr\s*\/?>)[ \t]*\n/g, '$1');
            html = html.replace(/\n[ \t]*(<hr\s*\/?>)/g, '$1');
            return html.replace(/\n/g, '<br>');
        };

        const syncToMarkdown = () => {
            const clone = content.cloneNode(true) as HTMLDivElement;
            // the browser writes attributes into what it edits (e.g. <h1 style="font-family: …"> when two lines are
            // joined, <span style="…"> when text is pasted) - the conversion below only knows the plain tags, so
            // every attribute but the target of a link is dropped and spans and fonts are unwrapped
            for (const element of clone.querySelectorAll<HTMLElement>("*")) {
                for (const attribute of [...element.attributes]) {
                    if (!(element.tagName === "A" && attribute.name === "href") && !(element.tagName === "OL" && attribute.name === "start")) {
                        element.removeAttribute(attribute.name);
                    }
                }
            }
            for (const element of clone.querySelectorAll("span, font")) {
                element.replaceWith(...element.childNodes);
            }
            writeMarkdownList(clone);

            // Bei Heading/Blockquote/Trenner direkt gefolgt von einem <div>: dessen eigenes
            // führendes \n reicht als Trennung aus, sonst würde sich die Leerzeile verdoppeln.
            // Nur wenn danach kein <div> folgt (z.B. am Ende oder vor einem weiteren Block-Tag),
            // wird ein eigenes \n angehängt, damit die Blöcke beim Rendern nicht verschmelzen.
            let md = clone.innerHTML
                .replace(/<h([1-6])>(.*?)<\/h\1>(?=<div>)/gi, (_match, level, text) => '#'.repeat(Number(level)) + ' ' + text)
                .replace(/<h([1-6])>(.*?)<\/h\1>/gi, (_match, level, text) => '#'.repeat(Number(level)) + ' ' + text + '\n')
                // (a text after a quote keeps the empty line between them, it would belong to the quote otherwise)
                .replace(/<blockquote>(.*?)<\/blockquote>(?=<div>(?:<br>)?<\/div>)/gi, '> $1')
                .replace(/<blockquote>(.*?)<\/blockquote>/gi, '> $1\n')
                .replace(/<hr\s*\/?>(?=<div>)/gi, '---')
                .replace(/<hr\s*\/?>/gi, '---\n')
                .replace(/<li>(.*?)<\/li>/gi, '$1\n')
                .replace(/<\/?(ul|ol)[^>]*>/gi, '')
                .replace(/<(b|strong)>(.*?)<\/\1>/gi, '**$2**')
                .replace(/<(i|em)>(.*?)<\/\1>/gi, '*$2*')
                .replace(/<(del|s)>(.*?)<\/\1>/gi, '~~$2~~')
                .replace(/<code>(.*?)<\/code>/gi, '`$1`')
                .replace(/<a href="(.*?)".*?>(.*?)<\/a>/gi, '[$2]($1)')
                .replace(/<br\s*\/?>\s*<\/div>/gi, '</div>')
                .replace(/<div>\s*<\/div>/gi, '\n')
                .replace(/<div>(.*?)<\/div>/gi, '\n$1')
                .replace(/<br\s*\/?>/gi, '\n')
                .replace(/&nbsp;/gi, ' ')
                // a tag the conversion does not know (e.g. <u>) keeps its text only - markdown holds no html
                .replace(/<[^>]+>/g, '')
                // the text as typed - renderMarkdownToHtml escapes it again
                .replace(/&lt;/g, '<')
                .replace(/&gt;/g, '>')
                .replace(/&quot;/g, '"')
                .replace(/&amp;/g, '&');

            // without the characters that only hold the caret outside of a formatting
            hiddenInput.value = md.replace(/\u200B/g, "").trim();
        };

        if (hiddenInput.value) {
            content.innerHTML = renderMarkdownToHtml(hiddenInput.value);
        }

        // a text written from outside (the preview of the content) is shown, and kept as it is - not converted back
        hiddenInput.addEventListener("markdown-write", (event) => {
            hiddenInput.value = (event as CustomEvent<string>).detail;
            content.innerHTML = renderMarkdownToHtml(hiddenInput.value);
        });

        content.addEventListener('input', () => {
            const selection = window.getSelection();
            if (!selection || !selection.focusNode || !content.contains(selection.focusNode)) {
                syncToMarkdown();
                content.innerHTML = renderMarkdownToHtml(hiddenInput.value);
                return;
            }

            const node = selection.focusNode;

            if (node.nodeType === Node.TEXT_NODE) {
                const text = node.textContent || '';
                const parent = node.parentElement;

                if (parent && parent !== content && parent.tagName !== 'DIV') {
                    const tagName = parent.tagName;
                    const textContent = parent.textContent || '';
                    let charsToRemove = 0;

                    if ((tagName === 'B' || tagName === 'STRONG') && (textContent.endsWith('**') || textContent.endsWith('__'))) charsToRemove = 2;
                    else if ((tagName === 'I' || tagName === 'EM') && (textContent.endsWith('*') || textContent.endsWith('_')) && !textContent.endsWith('**') && !textContent.endsWith('__')) charsToRemove = 1;
                    else if (tagName === 'DEL' && textContent.endsWith('~~')) charsToRemove = 2;
                    else if (tagName === 'CODE' && textContent.endsWith('`')) charsToRemove = 1;

                    if (charsToRemove > 0) {
                        parent.textContent = textContent.slice(0, -charsToRemove);

                        const spaceNode = document.createTextNode('\u200B');
                        parent.parentNode?.insertBefore(spaceNode, parent.nextSibling);

                        const range = document.createRange();
                        range.setStartAfter(spaceNode);
                        range.collapse(true);
                        selection.removeAllRanges();
                        selection.addRange(range);

                        syncToMarkdown(); return;
                    }
                }

                let blockElement: HTMLElement | null = parent;
                let elementToReplace: Node = node;

                while (blockElement && blockElement !== content && blockElement.tagName !== 'DIV' && blockElement.tagName !== 'P' && !/^H[1-6]$/.test(blockElement.tagName) && blockElement.tagName !== 'LI') {
                    // remember the highest element before the block
                    elementToReplace = blockElement;
                    blockElement = blockElement.parentElement;
                }

                if (blockElement) {
                    const blockText = (blockElement === content ? elementToReplace.textContent : blockElement.textContent) || '';

                    const headingMatch = blockText.match(/^(#{1,6})\s+(.+)/);
                    const quoteMatch = blockText.match(/^>\s+(.+)/);
                    const listMatch = blockText.match(/^(\s*)(?:[-*]|(\d{1,9})\.)\s+(.+)/);
                    const hrMatch = blockText.match(/^-{3,}$/);

                    const targetToReplace = blockElement === content ? elementToReplace : blockElement;
                    const parentOfTarget = blockElement === content ? content : blockElement.parentElement;

                    if (headingMatch && parentOfTarget) {
                        const level = headingMatch[1]!.length;
                        replaceWithBlockElement(`h${level}`, headingMatch[2]!, targetToReplace, parentOfTarget, selection);
                        syncToMarkdown(); return;
                    }
                    else if (quoteMatch && parentOfTarget) {
                        replaceWithBlockElement('blockquote', quoteMatch[1]!, targetToReplace, parentOfTarget, selection);
                        syncToMarkdown(); return;
                    }
                    else if (hrMatch && parentOfTarget) {
                        const hr = document.createElement('hr');
                        parentOfTarget.replaceChild(hr, targetToReplace);

                        const range = document.createRange();
                        if (hr.nextSibling) {
                            range.setStartAfter(hr);
                        } else {
                            // divider is the last element, set cursor to next line
                            const newLine = document.createElement('div');
                            newLine.innerHTML = '<br>';
                            hr.after(newLine);
                            range.selectNodeContents(newLine);
                        }
                        range.collapse(true);
                        selection.removeAllRanges();
                        selection.addRange(range);

                        syncToMarkdown(); return;
                    }
                    else if (listMatch && parentOfTarget) {
                        const depth = Math.floor((listMatch[1] || '').length / 4);

                        const tag = listMatch[2] === undefined ? 'ul' : 'ol';
                        const topElement = document.createElement(tag);
                        if (listMatch[2] !== undefined) {
                            topElement.setAttribute('start', listMatch[2]);
                        }
                        let currentUl = topElement;
                        for (let i = 0; i < depth; i++) {
                            const newUl = document.createElement(tag);
                            currentUl.appendChild(newUl);
                            currentUl = newUl;
                        }
                        const li = document.createElement('li');
                        li.textContent = listMatch[3] ?? "";
                        currentUl.appendChild(li);

                        const rest = getCaretRest(selection);
                        parentOfTarget.replaceChild(topElement, targetToReplace);

                        setCaretRest(li, rest, selection);

                        syncToMarkdown(); return;
                    }
                }

                const inlineRules = [
                    { regex: /\*\*(?!\s)(.+?)(?<!\s)\*\*/, tag: 'b' },
                    { regex: /(?<![\p{L}\p{N}])__(?!\s)(.+?)(?<!\s)__(?![\p{L}\p{N}])/u, tag: 'b' },
                    { regex: /(?<!\*)\*(?![\s*])(.+?)(?<![\s*])\*(?!\*)/, tag: 'i' },
                    { regex: /(?<![\p{L}\p{N}_])_(?![\s_])(.+?)(?<![\s_])_(?![\p{L}\p{N}_])/u, tag: 'i' },
                    { regex: /~~(.+?)~~/, tag: 'del' },
                    { regex: /`(.+?)`/, tag: 'code' }
                ];

                for (const rule of inlineRules) {
                    const match = text.match(rule.regex);
                    if (match) {
                        replaceInlineElement(rule.tag, match[0], match[1]!, node, selection);
                        syncToMarkdown(); return;
                    }
                }

                const linkMatch = text.match(/\[(.+?)\]\((.+?)\)/);
                // once its end is typed - the closing bracket is there from the start
                if (linkMatch && selection.focusOffset >= linkMatch.index! + linkMatch[0].length) {
                    const matchText = linkMatch[0];
                    const linkText = linkMatch[1];
                    const linkUrl = linkMatch[2];

                    const range = selection.getRangeAt(0);
                    const matchIndex = text.indexOf(matchText);

                    range.setStart(node, matchIndex);
                    range.setEnd(node, matchIndex + matchText.length);
                    range.deleteContents();

                    const aElement = document.createElement('a');
                    aElement.textContent = linkText ?? "";
                    aElement.href = linkUrl ?? "";
                    aElement.target = '_blank';
                    aElement.rel = 'noopener noreferrer';

                    range.insertNode(aElement);
                    range.setStartAfter(aElement);
                    range.collapse(true);
                    selection.removeAllRanges();
                    selection.addRange(range);

                    syncToMarkdown(); return;
                }
            }

            syncToMarkdown();
        });

        /**
         * how far the caret is from the end of its text - e.g. before the closing characters
         */
        function getCaretRest(selection: Selection): number {
            return (selection.focusNode?.textContent?.length ?? 0) - selection.focusOffset;
        }

        /**
         * sets the caret into the text of a new element
         */
        function setCaretRest(element: HTMLElement, rest: number, selection: Selection) {
            const text = element.firstChild;
            if (text) {
                selection.collapse(text, Math.max(0, (text.textContent?.length ?? 0) - rest));
            }
        }

        function replaceWithBlockElement(tagName: string, innerText: string, node: Node, parent: HTMLElement | null, selection: Selection) {
            const rest = getCaretRest(selection);
            const element = document.createElement(tagName);
            element.textContent = innerText;
            if (parent) {
                parent.replaceChild(element, node);
            } else if (node.parentNode) {
                node.parentNode.replaceChild(element, node);
            }
            setCaretRest(element, rest, selection);
        }

        function replaceInlineElement(tagName: string, matchText: string, innerText: string, node: Node, selection: Selection) {
            const text = node.textContent || '';
            const range = selection.getRangeAt(0);

            const cursorOffset = range.startOffset;
            const matchIndex = text.indexOf(matchText);

            range.setStart(node, matchIndex);
            range.setEnd(node, matchIndex + matchText.length);
            range.deleteContents();

            const element = document.createElement(tagName);
            element.textContent = innerText;
            range.insertNode(element);

            const prefixLength = (matchText.length - innerText.length) / 2;
            const isCursorInside = cursorOffset > matchIndex && cursorOffset < matchIndex + matchText.length;

            if (isCursorInside) {
                const innerCursorPos = cursorOffset - matchIndex - prefixLength;
                const clampedPos = Math.max(0, Math.min(innerText.length, innerCursorPos));

                if (!element.firstChild) {
                    element.appendChild(document.createTextNode(''));
                }
                range.setStart(element.firstChild!, clampedPos);
            } else {
                const spaceNode = document.createTextNode('\u200B');
                element.parentNode?.insertBefore(spaceNode, element.nextSibling);
                range.setStartAfter(spaceNode);
            }

            range.collapse(true);
            selection.removeAllRanges();
            selection.addRange(range);
        }
    }

    function enableWysiwygAutoReplace(editorElement: HTMLDivElement, indentSpaces: number = 4) {
        const content = editorElement.querySelector<HTMLDivElement>('.content[contenteditable="true"]');
        if (!content) return;

        content.addEventListener("keydown", (e) => {
            const event = e as KeyboardEvent;

            if (event.key === "Tab") {
                // Verhindert in jedem Fall den Fokus-Verlust aus dem Editor
                event.preventDefault();

                const selection = window.getSelection();
                if (!selection || selection.rangeCount === 0) return;

                const node = selection.focusNode;
                if (!node) return;

                // Prüfen, ob sich der Cursor innerhalb eines Listenelements (<li>) befindet
                const parentElement = node.nodeType === Node.TEXT_NODE ? node.parentElement : node as HTMLElement;
                const closestLi = parentElement?.closest('li');

                // Sicherstellen, dass das gefundene <li> auch wirklich Teil unseres Editors ist
                const isInsideList = closestLi && content.contains(closestLi);

                if (isInsideList) {
                    // Listen-Logik (verschachtelt die Liste eine Ebene tiefer oder holt sie zurück)
                    if (!event.shiftKey) {
                        document.execCommand('indent', false);
                    } else {
                        document.execCommand('outdent', false);
                    }
                }
                else if (!event.shiftKey) {
                    // Reguläre Text-Logik (fügt Leerzeichen ein)
                    const range = selection.getRangeAt(0);
                    range.deleteContents();

                    const spaces = " ".repeat(indentSpaces);
                    const textNode = document.createTextNode(spaces);

                    range.insertNode(textNode);
                    range.setStartAfter(textNode);
                    range.collapse(true);

                    selection.removeAllRanges();
                    selection.addRange(range);
                }
                else if (event.shiftKey) {
                    let blockElement: HTMLElement | null = node.nodeType === Node.TEXT_NODE ? node.parentElement : (node as HTMLElement);
                    while (blockElement && blockElement !== content && blockElement.parentElement !== content && blockElement.tagName !== 'DIV' && blockElement.tagName !== 'P' && !/^H[1-6]$/.test(blockElement.tagName)) {
                        blockElement = blockElement.parentElement;
                    }

                    const targetNode = (blockElement && blockElement !== content ? blockElement : node) as HTMLElement;

                    const findFirstTextNode = (n: Node): Text | null => {
                        if (n.nodeType === Node.TEXT_NODE) return n as Text;
                        for (let i = 0; i < n.childNodes.length; i++) {
                            const res = findFirstTextNode(n.childNodes[i]!);
                            if (res) return res;
                        }
                        return null;
                    };

                    const firstText = findFirstTextNode(targetNode);
                    if (firstText && firstText.textContent) {
                        const rawText = firstText.textContent;
                        let removeCount = 0;
                        while (removeCount < indentSpaces && (rawText[removeCount] === ' ' || rawText[removeCount] === '\u00A0')) {
                            removeCount++;
                        }
                        if (removeCount > 0) {
                            firstText.textContent = rawText.slice(removeCount);
                        }
                    }
                }

                content.dispatchEvent(new Event("input", { bubbles: true }));
            }
        });
    }

    function enableWysiwygAutoCloseTags(editorElement: HTMLDivElement) {
        const content = editorElement.querySelector<HTMLDivElement>('.content[contenteditable="true"]');
        if (!content) return;

        /** whether the character that is typed gets a closing one - see `getPairAction` */
        let close = false;

        content.addEventListener("beforeinput", (event) => {
            close = false;
            const selection = window.getSelection();
            if (event.inputType !== "insertText" || event.data?.length !== 1 || event.isComposing || !selection?.isCollapsed) return;
            const node = selection.focusNode;
            const offset = selection.focusOffset;
            const text = node?.nodeType === Node.TEXT_NODE ? node.textContent ?? "" : "";
            // the bullet of a list is no formatting - the closing one after it goes
            if (event.data === " " && isLoneMarker(text.slice(0, offset), text.slice(offset))) {
                (node as Text).deleteData(offset, 1);
                return;
            }
            const action = getPairAction(event.data, text.slice(0, offset), text.slice(offset));
            close = action === "close";
            if (action === "skip") {
                event.preventDefault();
                selection.collapse(node, offset + 1);
                // e.g. the end of a link
                content.dispatchEvent(new Event("input", { bubbles: true }));
            }
        });

        content.addEventListener("input", (e) => {
            const event = e as InputEvent;
            if (!close || !event.data) return;
            close = false;

            const selection = window.getSelection();
            const node = selection?.focusNode;
            if (!selection || node?.nodeType !== Node.TEXT_NODE) return;

            const offset = selection.focusOffset;
            (node as Text).insertData(offset, getClosing(event.data));
            selection.collapse(node, offset);
            content.dispatchEvent(new Event("input", { bubbles: true }));
        });
    }
}

type MermaidLib = {
    initialize: (config: Record<string, unknown>) => void;
    render: (id: string, definition: string, container?: Element) => Promise<{ svg: string }>;
};

declare global {
    interface Window {
        mermaid?: MermaidLib;
    }
}

let mermaidLoadPromise: Promise<MermaidLib> | null = null;

/**
 * reloads the mermaid lib once via a cdn script
 */
function loadMermaid(): Promise<MermaidLib> {
    if (window.mermaid) {
        return Promise.resolve(window.mermaid);
    }
    if (!mermaidLoadPromise) {
        mermaidLoadPromise = new Promise((resolve, reject) => {
            const script = document.createElement("script");
            const mermaidCdnUrl: MermaidCDNURL = "https://cdn.jsdelivr.net/npm/mermaid@13/dist/mermaid.min.js";
            script.src = mermaidCdnUrl;
            script.addEventListener("load", () => {
                if (!window.mermaid) {
                    reject(new Error("Mermaid-Bibliothek konnte nicht initialisiert werden"));
                    return;
                }
                window.mermaid.initialize({ startOnLoad: false });
                resolve(window.mermaid);
            });
            script.addEventListener("error", () => reject(new Error("Mermaid-Bibliothek konnte nicht geladen werden")));
            document.head.appendChild(script);
        });
    }
    return mermaidLoadPromise;
}

let mermaidDiagramCounter = 0;

/**
 * renders mermaid content as svg
 */
function enableMermaidPreview(editorCardElement: HTMLDivElement) {
    const content = editorCardElement.querySelector<HTMLTextAreaElement>(".content");
    const preview = editorCardElement.querySelector<HTMLDivElement>(".mermaid-preview");
    if (!content || !preview) return;

    let renderToken = 0;

    const render = async () => {
        const definition = content.value.trim();
        const currentToken = ++renderToken;

        if (!definition) {
            preview.classList.remove("mermaid-error");
            preview.innerHTML = "";
            return;
        }

        try {
            const mermaid = await loadMermaid();
            const id = `mermaid-diagram-${mermaidDiagramCounter++}`;
            const { svg } = await mermaid.render(id, definition, preview);
            if (currentToken !== renderToken) return;
            preview.classList.remove("mermaid-error");
            preview.innerHTML = svg;
        } catch (error) {
            if (currentToken !== renderToken) return;
            preview.classList.add("mermaid-error");
            preview.textContent = error instanceof Error ? error.message : String(error);
        }
    };

    let debounceTimeout: ReturnType<typeof setTimeout> | null = null;
    content.addEventListener("input", () => {
        if (debounceTimeout) {
            clearTimeout(debounceTimeout);
        }
        debounceTimeout = setTimeout(render, 300);
    });

    render();
}

/** the uploads of images from the cards that wait for their answer, by the id sent along */
const uploadPending = new Map<string, { resolve: (url: string) => void; reject: (error: unknown) => void }>();
let uploadListening = false;

/**
 * uploads an image as a custom media of an item (see `editor/media` of the socket of the backend) - its url once it is
 * stored with its sizes
 */
async function uploadMedia(file: File, resource: string, uuid: string): Promise<string> {
    if (!uploadListening) {
        uploadListening = true;
        socket.on("editor/media-created", (response: { request?: string; status?: string; url?: string; error?: string }) => {
            const pending = response?.request ? uploadPending.get(response.request) : undefined;
            if (!pending || !response.request) return
            uploadPending.delete(response.request);
            if (response.status === "success" && response.url) {
                pending.resolve(response.url);
            } else {
                pending.reject(response.error ?? "upload failed");
            }
        });
    }
    const request = crypto.randomUUID();
    const buffer = await file.arrayBuffer();
    return await new Promise<string>((resolve, reject) => {
        // no answer (e.g. the connection was lost while the image was converted) - the button is free again
        const timeout = setTimeout(() => {
            uploadPending.delete(request);
            reject("the upload took too long - try again");
        }, 120000);
        uploadPending.set(request, {
            resolve: url => { clearTimeout(timeout); resolve(url); },
            reject: error => { clearTimeout(timeout); reject(error); }
        });
        socket.transfer("editor/media", buffer, {
            name: file.name,
            size: file.size,
            type: file.type,
            // sent along with the file, see `data` of the receive on the server
            request,
            resource,
            uuid
        } as { name: string; size: number; type: string }, meta => {
            // the progress of the transfer in the corner, as with the other uploads (see `updateProgress` of main.ts)
            window.updateProgress?.(meta.progress);
        });
    });
}

/** the editors that are initialized - an editor a refresh renders anew is a new element, so it is initialized again */
const editorInitialized = new WeakSet<HTMLDivElement>();

/**
 * initializes every editor of the page that is not initialized yet. the module is loaded once (the browser runs a
 * module only once per url, and the scripts of a refresh do not run at all), so it looks for new editors itself - on
 * load, after a refresh and after an async block arrived
 */
function initializeEditors() {
    // an editor within a card is initialized by the card - see `buildEditorControl`
    for (const editor of document.querySelectorAll<HTMLDivElement>(".editor:not(.editor-nested)")) {
        if (editorInitialized.has(editor)) {
            continue;
        }
        editorInitialized.add(editor);
        initializeEditor(editor).catch((error) => console.error(error));
    }
}

/**
 * new editors of a refresh or an async block - the module may run before the runtime (/@hubsome/main.js), which is
 * included after the partial input/editor, so the events are registered once the runtime is there. every deferred and
 * module script has run by DOMContentLoaded
 */
function registerRefresh() {
    if (!window.hubsome) {
        console.error("editor: the runtime (window.hubsome) is missing, editors of a refresh are not initialized");
        return;
    }
    window.hubsome.on("refresh", initializeEditors);
    window.hubsome.on("render-async", initializeEditors);
}

initializeEditors();
if (window.hubsome) {
    registerRefresh();
} else {
    document.addEventListener("DOMContentLoaded", registerRefresh, { once: true });
}
