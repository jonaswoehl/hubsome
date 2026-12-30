import type { BackgroundJobView, SocketClient } from "@src/types/index.js";

import {
    encodeRegistrationCredential,
    decodeCreationOptions
} from "./webauthn.js";
import { initializeSortable } from "./sortable.js";
import { initializeThemePreview } from "./theme-preview.js";
import { initializeContentPreview } from "./content-preview.js";

declare global {
    interface Window {
        displayStatusOverlay: (overlay: HTMLElement | string, message?: string, visible?: boolean) => void;
        toggleLoadingOverlay: (visible: boolean) => void;
        toggleProgressOverlay: (visible?: boolean) => void;
        updateProgress: (progress: number) => void;
        toggleOverlay: (overlay: HTMLElement | string, visible?: boolean, reset?: boolean) => void;
        revealToken: (container: HTMLElement | string, token: string) => void;
        toggleSearchMain: (visible?: boolean) => void;
        initializeMultiSelect: (item: HTMLDivElement | string) => void;
        dispatchInput: (querySelector: string) => void;
        appendInputValue: (querySelector: string, text: string, reset?: boolean) => void;
        setBusy: (querySelector: string, busy: boolean) => void;
        scrollToEnd: (querySelector: string) => void;
        updateBackgroundJob: (backgroundJob: BackgroundJobView) => void;
        updateThemePreview: () => void;
        /** loads the preview of the content of a page or post at the address of the item, see content-preview */
        /** the address of the item of a preview - null for an item without an address, which has none */
        updateContentPreview: (url: string | null) => void;
    }
}

const { socket } = window;

window.addEventListener("load", () => window.document.body.classList.add("loaded"));

const buttonDelete = document.querySelectorAll('[data-action="delete"]');
for (const item of buttonDelete) {
    item.addEventListener("click", function (this: Element) {
        const sortableItem = this.closest("[data-sortable] > *");
        const parent = sortableItem ?? this.parentElement;
        if (!parent) {
            throw "unable to find parent"
        }
        const form = parent.closest("form");
        if (form) {
            form.dataset.update = "true";
        }
        parent.remove();
    });
}

/*
 * a form with unsaved changes gets the attribute `data-update` - e.g. the cards of the system settings (partial
 * setting/card) show it. delegated, so it applies to rows added later and to the form of a refresh as well
 */
document.addEventListener("input", (event) => {
    const form = event.target instanceof Element ? event.target.closest("form") : null;
    if (form) {
        form.dataset.update = "true";
    }
});

document.addEventListener("click", (event) => {
    const button = event.target instanceof Element ? event.target.closest('form [data-action="reset"]') : null;
    const form = button?.closest("form");
    if (!form) {
        return;
    }
    form.reset();
    delete form.dataset.update;
});

/*
 * an element with the attribute data-tab-target opens the tab of the slider with that data-tab (e.g. the status in the
 * header of page/edit opens the tab visibility) - a click on the entry, so the address and the indicator follow
 */
document.addEventListener("click", (event) => {
    const trigger = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-tab-target]") : null;
    if (!trigger) {
        return;
    }
    const tab = document.querySelector<HTMLElement>(`.content-slider > nav > [data-tab="${CSS.escape(trigger.dataset.tabTarget ?? "")}"]`);
    if (!tab) {
        return;
    }
    tab.click();
    tab.scrollIntoView({ behavior: "smooth", block: "nearest" });
});

initializeContentSlider();
initializeFileDropzone();
initializeSeoPreview();
initializeThemePreview();
initializeContentPreview();
initializeColorField();
// a refresh renders the slider anew - without the class active on a slide, none would be shown
window.hubsome?.on("render", () => {
    initializeContentSlider();
    updateSeoPreview();
    // e.g. the multi selects of the extended filters of a resource list, rendered anew by a refresh
    for (const element of document.querySelectorAll<HTMLDivElement>(".multi-select:not([data-multi-select-initialized])")) {
        initializeMultiSelect(element);
    }
});

/**
 * the previews of the partial seo-preview follow the inputs of their form while typing - delegated, so it applies to
 * the form of a refresh as well. the fallbacks are those of the meta tags of the website: the title if there is no meta
 * title, the excerpt if there is no meta description
 */
function initializeSeoPreview() {
    document.addEventListener("input", (event) => {
        const input = event.target;
        if (input instanceof HTMLElement && input.matches("[name=meta_title], [name=title], [name=meta_description], [name=excerpt]")) {
            updateSeoPreview(input.closest("form") ?? undefined);
        }
    });
    updateSeoPreview();
}

/**
 * the text of the value of an editor (its cards as json, e.g. the excerpt of a post) - without markup, as a search engine
 * shows it. a value that is no list of cards is taken as it is
 */
function getEditorText(value: string): string {
    let text = value;
    if (value.startsWith("[")) {
        try {
            text = (JSON.parse(value) as { data?: string | null }[]).map(card => card.data ?? "").join(" ");
        } catch {
            return "";
        }
    }
    return text.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

function updateSeoPreview(parent: ParentNode = document) {
    for (const preview of parent.querySelectorAll<HTMLElement>("[data-seo-preview]")) {
        const form = preview.closest("form");
        const getValue = (name: string) =>
            form?.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[name=${name}]`)?.value.trim() ?? "";
        const value: Record<string, string> = {
            title: getValue("meta_title") || getValue("title") || (preview.dataset.fallbackTitle ?? ""),
            description: getValue("meta_description") || getEditorText(getValue("excerpt")) || (preview.dataset.fallbackDescription ?? "")
        };
        for (const element of preview.querySelectorAll<HTMLElement>("[data-seo]")) {
            element.textContent = value[element.dataset.seo ?? ""] ?? "";
        }
        for (const element of preview.querySelectorAll<HTMLElement>("[data-seo-count]")) {
            const length = (value[element.dataset.seoCount ?? ""] ?? "").length;
            const count = element.querySelector("span");
            if (count) {
                count.textContent = String(length);
            }
            element.toggleAttribute("data-exceeded", length > Number(element.dataset.limit));
        }
    }
}

/**
 * the state of the upload fields (.file-dropzone, see main.css) - delegated, so it applies to the fields of a refresh as
 * well: the class `dragover` while a file is dragged over one, the attribute `data-file` with the names of the chosen
 * files
 */
function initializeFileDropzone() {
    const getDropzone = (event: Event) =>
        event.target instanceof Element ? event.target.closest<HTMLElement>(".file-dropzone") : null;
    document.addEventListener("dragenter", (event) => {
        if (event.dataTransfer?.types.includes("Files")) {
            getDropzone(event)?.classList.add("dragover");
        }
    });
    for (const type of ["dragleave", "drop"]) {
        document.addEventListener(type, (event) => {
            const dropzone = getDropzone(event);
            // a dragleave also fires when the pointer moves onto a child of the zone
            if (dropzone && !(event instanceof DragEvent && event.type === "dragleave" && dropzone.contains(event.relatedTarget as Node | null))) {
                dropzone.classList.remove("dragover");
            }
        });
    }
    document.addEventListener("change", (event) => {
        const input = event.target;
        if (!(input instanceof HTMLInputElement) || input.type !== "file") {
            return;
        }
        const dropzone = input.closest<HTMLElement>(".file-dropzone");
        if (!dropzone) {
            return;
        }
        const names = Array.from(input.files ?? []).map(file => file.name).join(", ");
        if (names) {
            dropzone.dataset.file = names;
        } else {
            delete dropzone.dataset.file;
        }
    });
}

/**
 * the swatch and the hex code of a color (.color-field) follow each other - delegated and captured, so the value is there
 * before a listener of the form reads it. an unfinished code changes nothing and is set back once the field is left
 */
function initializeColorField() {
    const getField = (event: Event) => {
        const input = event.target;
        const field = input instanceof HTMLInputElement ? input.closest(".color-field") : null;
        const color = field?.querySelector<HTMLInputElement>("input[type=color]");
        const code = field?.querySelector<HTMLInputElement>("input[type=text]");
        return color && code ? { color, code, typed: input === code } : null;
    };
    document.addEventListener("input", (event) => {
        const field = getField(event);
        if (!field) {
            return;
        }
        if (!field.typed) {
            field.code.value = field.color.value;
            return;
        }
        const value = /^#?([0-9a-f]{6})$/i.exec(field.code.value.trim())?.[1];
        if (value) {
            field.color.value = `#${value.toLowerCase()}`;
        } else {
            event.stopPropagation();
        }
    }, true);
    document.addEventListener("change", (event) => {
        const field = getField(event);
        if (field) {
            field.code.value = field.color.value;
        }
    }, true);
}

function initializeContentSlider(parent?: Element | HTMLDocument) {
    if (!parent) {
        parent = document;
    }
    // once per slider - one that a refresh left as it was keeps its listeners
    const contentSlider = parent.querySelectorAll<HTMLElement>(".content-slider:not([data-slider-initialized])");
    for (const item of contentSlider) {
        item.dataset.sliderInitialized = "true";
        const navigation = item.querySelector(":scope > nav");
        if (!navigation) {
            throw "navigation not found"
        }
        const navigationItem = navigation.querySelectorAll<HTMLElement>(":scope > *");
        const indicator = document.createElement("div");
        indicator.classList.add("indicator");
        navigation.appendChild(indicator);
        let iteration = 0;
        let setActiveDefault = true;
        for (const item2 of navigationItem) {
            if (item2.classList.contains("active")) {
                clickHandler.bind(iteration)();
                setActiveDefault = false;
            }
            item2.addEventListener("click", clickHandler.bind(iteration));
            function clickHandler(this: number) {
                const content = item.querySelector<HTMLDivElement>(":scope > div");
                if (!content) {
                    throw "unable to find content"
                }
                // faded in by the stylesheet, see .content-slider in main.css
                for (const [index, slide] of Array.from(content.children).entries()) {
                    slide.classList.toggle("active", index === this);
                }
                indicator.style.width = `${item2.offsetWidth}px`;
                indicator.style.left = `${item2.offsetLeft}px`;
                for (const item of navigationItem) {
                    item.classList.remove("active");
                    if (item === item2) {
                        item.classList.add("active");
                    }
                }
            }
            iteration++;
        }
        if (setActiveDefault) {
            const [firstItem] = Array.from(navigationItem);
            if (!firstItem) {
                throw "unable to find first navigation item"
            }
            firstItem.classList.add("active");
            item.querySelector(":scope > div > *")?.classList.add("active");
        }
        // the transitions only from the next frame on, so the first slide is there at once
        requestAnimationFrame(() => item.classList.add("ready"));
    }
}

/**
 * the overlays (`.overlay-static` in #overlays) are popovers: in the top layer, with the page blurred behind them
 * (::backdrop), closed by a click outside or escape - and an auto popover closes the other one that is open
 *
 * toggleOverlay(overlay, true | false | undefined) shows, hides or toggles one - an element without the attribute
 * `popover` becomes one, so an overlay of a theme or an extension works as well. it gets a button to close it
 */
function getOverlay(overlay: HTMLElement | string): HTMLElement {
    const element = typeof overlay === "string" ? document.querySelector<HTMLElement>(overlay) : overlay;
    if (!element) {
        throw `unable to find overlay ${overlay}`;
    }
    if (!element.hasAttribute("popover")) {
        element.setAttribute("popover", "auto");
    }
    return element;
}

function addOverlayClose(overlay: HTMLElement) {
    if (overlay.classList.contains("overlay-status") || overlay.querySelector(":scope > .overlay-close")) {
        return;
    }
    const button = document.createElement("button");
    button.type = "button";
    button.className = "unset overlay-close";
    // client side, without a server locale - the backend layouts set the language on <html>
    button.title = document.documentElement.lang === "de" ? "Schließen" : "Close";
    button.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M6.4,19L5,17.6L10.6,12L5,6.4L6.4,5L12,10.6L17.6,5L19,6.4L13.4,12L19,17.6L17.6,19L12,13.4L6.4,19Z"/></svg>';
    button.addEventListener("click", () => overlay.hidePopover());
    overlay.prepend(button);
}

/**
 * shows or hides an overlay (toggles it without `visible`). `reset` empties the form of an overlay that is hidden, e.g.
 * after a resource was created from it
 */
window.toggleOverlay = function (overlay, visible?, reset?) {
    const element = getOverlay(overlay);
    const open = element.matches(":popover-open");
    const show = visible ?? !open;
    if (show && !open) {
        addOverlayClose(element);
        element.showPopover();
    } else if (!show && open) {
        element.hidePopover();
    }
    if (!show && reset && element instanceof HTMLFormElement) {
        element.reset();
    }
};

/**
 * the buttons that open the overlay to create a resource (partial resource-list, `data-overlay` names it) - delegated,
 * so the buttons of a refresh open it as well
 */
document.addEventListener("click", (event) => {
    const button = event.target instanceof Element ? event.target.closest<HTMLElement>(".toggle-resource-create[data-overlay]") : null;
    if (button?.dataset.overlay) {
        window.toggleOverlay(button.dataset.overlay, true);
    }
});

/**
 * an overlay rendered with `data-open="true"` (e.g. the import after its file was checked) is shown - also after a
 * refresh, which renders it anew and so closes it
 */
function openRenderedOverlay() {
    for (const overlay of document.querySelectorAll<HTMLElement>("#overlays [data-open=true]")) {
        window.toggleOverlay(overlay, true);
    }
}
window.hubsome?.on("render", openRenderedOverlay);
openRenderedOverlay();

const overlayClipboard = document.querySelector<HTMLDivElement>("#overlay-clipboard");
const clipboardValue = overlayClipboard?.querySelector(".value");
/**
 * copies the value of an element with `data-clipboard-value` on a click (e.g. the partial clipboard) - delegated, so it
 * applies to the elements of a refresh and to the values set later (revealToken) as well. the class `copied` on the
 * element for a moment, the partial shows a check meanwhile
 */
const clipboardCopiedTimer = new WeakMap<HTMLElement, number>();
document.addEventListener("click", async (event) => {
    const item = event.target instanceof Element
        ? event.target.closest<HTMLElement>("[data-clipboard-value]")
        : null;
    const copyText = item?.getAttribute("data-clipboard-value");
    if (!item || !copyText) {
        return;
    }
    try {
        await navigator.clipboard.writeText(copyText);
    } catch (error) {
        return;
    }
    item.classList.add("copied");
    window.clearTimeout(clipboardCopiedTimer.get(item));
    clipboardCopiedTimer.set(item, window.setTimeout(() => item.classList.remove("copied"), 1500));
    if (overlayClipboard && clipboardValue) {
        clipboardValue.textContent = copyText;
        window.displayStatusOverlay(overlayClipboard);
    }
});

/**
 * the status messages (`.overlay-status`) are manual popovers in the corner - they do not close each other or an
 * overlay, and hide by themselves after the duration, shown by the bar at their bottom. a pointer on the message
 * holds it
 */
const statusOverlayDuration = 5000;
const statusOverlayTimer = new WeakMap<HTMLElement, number>();
function startStatusOverlayTimer(element: HTMLElement) {
    window.clearTimeout(statusOverlayTimer.get(element));
    element.classList.remove("running");
    // a reflow in between, so the animation starts over
    void element.offsetWidth;
    element.classList.add("running");
    statusOverlayTimer.set(element, window.setTimeout(() => window.displayStatusOverlay(element, undefined, false), statusOverlayDuration));
}
window.displayStatusOverlay = (overlay, message, visible) => {
    const element = typeof overlay === "string" ? document.querySelector<HTMLElement>(overlay) : overlay;
    if (!element) {
        throw `unable to find status overlay ${overlay}`;
    }
    if (!element.hasAttribute("popover")) {
        element.setAttribute("popover", "manual");
    }
    if (message) {
        const overlayMessage = element.querySelector<HTMLParagraphElement>(".title") ?? element.querySelector<HTMLParagraphElement>("p");
        if (!overlayMessage) {
            throw "overlay message not found";
        }
        overlayMessage.textContent = message;
    }
    window.clearTimeout(statusOverlayTimer.get(element));
    if (visible === false) {
        element.classList.remove("running");
        if (element.matches(":popover-open")) {
            element.hidePopover();
        }
        return;
    }
    // shown anew, so the bar starts over and the message comes to the front of the top layer
    if (element.matches(":popover-open")) {
        element.hidePopover();
    }
    element.style.setProperty("--status-duration", `${statusOverlayDuration}ms`);
    element.showPopover();
    startStatusOverlayTimer(element);
};
document.addEventListener("pointerover", (event) => {
    const element = event.target instanceof Element ? event.target.closest<HTMLElement>(".overlay-status:popover-open:not([data-type=progress])") : null;
    if (element) {
        window.clearTimeout(statusOverlayTimer.get(element));
        element.classList.remove("running");
    }
});
document.addEventListener("pointerout", (event) => {
    const element = event.target instanceof Element ? event.target.closest<HTMLElement>(".overlay-status:popover-open:not([data-type=progress])") : null;
    if (!element || (event.relatedTarget instanceof Node && element.contains(event.relatedTarget))) {
        return;
    }
    startStatusOverlayTimer(element);
});

window.toggleLoadingOverlay = (visible) => {
    const loadingOverlay = document.querySelector("#overlay-loading");
    if (!loadingOverlay) {
        throw "unable to find loading overlay"
    }

    switch (visible) {
        case true:
            loadingOverlay.classList.add("visible");
            document.body.classList.remove("loaded");
            break;
        case false:
            loadingOverlay.classList.remove("visible");
            document.body.classList.add("loaded");
            break;
        default:
            loadingOverlay.classList.toggle("visible");
            document.body.classList.toggle("loading");
            break;
    }
}

/*
 * site main search - an overlay (popover) with the field of the query, the filter by resource and the results. the
 * field of the header only opens it. the results (#search-main-result) are rendered anew with every search by the
 * listener shared/search - the filter and the selected result are applied again after each refresh
 */
const searchMainElement = document.querySelector<HTMLFormElement>("#search-main");
const searchMainQueryElement = document.querySelector<HTMLInputElement>("#search-main-query");
const searchMainTrigger = document.querySelector<HTMLInputElement>("#search-main-trigger input");
if (!searchMainElement || !searchMainQueryElement) {
    throw "unable to find search main"
}
const searchMain: HTMLFormElement = searchMainElement;
const searchMainQuery: HTMLInputElement = searchMainQueryElement;
/** the resource the results are filtered by - empty for all */
let searchMainFilter = "";
/** the href of the selected result, so it stays selected while the results are rendered anew */
let searchMainSelected: string | null = null;

window.toggleSearchMain = (visible?: boolean) => {
    const open = searchMain.matches(":popover-open");
    if (visible ?? !open) {
        if (!open) {
            searchMain.showPopover();
        }
        searchMainQuery.focus();
        searchMainQuery.select();
    } else if (open) {
        searchMain.hidePopover();
    }
};

function getSearchMainItems(): HTMLAnchorElement[] {
    return [...searchMain.querySelectorAll<HTMLAnchorElement>("#search-main-result section:not([hidden]) .search-main-item")];
}

/** selects a result (marks it, scrolls it into view) - the first one if none or no longer existing one is given */
function selectSearchMainItem(item?: HTMLAnchorElement | null) {
    const items = getSearchMainItems();
    const selected = item && items.includes(item) ? item : items[0] ?? null;
    for (const entry of searchMain.querySelectorAll(".search-main-item.active")) {
        entry.classList.remove("active");
        entry.removeAttribute("aria-selected");
    }
    searchMainSelected = selected?.getAttribute("href") ?? null;
    if (selected) {
        selected.classList.add("active");
        selected.setAttribute("aria-selected", "true");
        selected.scrollIntoView({ block: "nearest" });
    }
}

/** shows the results of a resource only - an empty one or no longer existing one shows all */
function setSearchMainFilter(filter: string) {
    const tabs = [...searchMain.querySelectorAll<HTMLButtonElement>(".search-main-filter [data-filter]")];
    if (!tabs.some(tab => tab.dataset.filter === filter)) {
        filter = "";
    }
    searchMainFilter = filter;
    for (const tab of tabs) {
        const active = tab.dataset.filter === filter;
        tab.classList.toggle("active", active);
        tab.setAttribute("aria-selected", String(active));
        if (active) {
            tab.scrollIntoView({ block: "nearest", inline: "nearest" });
        }
    }
    for (const section of searchMain.querySelectorAll<HTMLElement>("#search-main-result section[data-resource]")) {
        section.hidden = filter !== "" && section.dataset.resource !== filter;
    }
    selectSearchMainItem(getSearchMainItems().find(item => item.getAttribute("href") === searchMainSelected));
}

// the field of the header opens the overlay - by a click, or by typing into it, which goes on in the overlay
searchMainTrigger?.addEventListener("click", () => window.toggleSearchMain(true));
searchMainTrigger?.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " " || event.key.length === 1) {
        event.preventDefault();
        window.toggleSearchMain(true);
        if (event.key.length === 1 && event.key !== " ") {
            searchMainQuery.value += event.key;
            searchMainQuery.dispatchEvent(new Event("input", { bubbles: true }));
        }
    }
});
// back to the field of the header after the overlay closes (escape, a click outside or the close button)
searchMain.addEventListener("toggle", (event) => {
    if ((event as ToggleEvent).newState === "closed" && document.activeElement === document.body) {
        searchMainTrigger?.focus({ preventScroll: true });
    }
});
searchMain.addEventListener("click", (event) => {
    const tab = (event.target as Element).closest<HTMLButtonElement>(".search-main-filter [data-filter]");
    if (tab) {
        setSearchMainFilter(tab.dataset.filter ?? "");
        searchMainQuery.focus();
    }
});
searchMain.addEventListener("pointermove", (event) => {
    const item = (event.target as Element).closest<HTMLAnchorElement>(".search-main-item");
    if (item && !item.classList.contains("active")) {
        selectSearchMainItem(item);
    }
});
searchMainQuery.addEventListener("keydown", (event) => {
    const items = getSearchMainItems();
    const index = items.findIndex(item => item.classList.contains("active"));
    switch (event.key) {
        case "ArrowDown":
        case "ArrowUp": {
            if (items.length === 0) {
                return;
            }
            event.preventDefault();
            const step = event.key === "ArrowDown" ? 1 : -1;
            selectSearchMainItem(items[(index + step + items.length) % items.length]);
            break;
        }
        case "Enter": {
            const item = items[index] ?? items[0];
            // without a result, enter searches right away (the submit of the form)
            if (item) {
                event.preventDefault();
                item.click();
            }
            break;
        }
        case "Tab": {
            const tabs = [...searchMain.querySelectorAll<HTMLButtonElement>(".search-main-filter [data-filter]")];
            if (tabs.length < 2) {
                return;
            }
            event.preventDefault();
            const current = tabs.findIndex(tab => tab.dataset.filter === searchMainFilter);
            const step = event.shiftKey ? -1 : 1;
            setSearchMainFilter(tabs[(current + step + tabs.length) % tabs.length]?.dataset.filter ?? "");
            break;
        }
    }
});
window.hubsome?.on("refresh", (detail) => {
    if (detail?.query_selector === "#search-main-result") {
        setSearchMainFilter(searchMainFilter);
    }
});
document.addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key === "k") {
        event.preventDefault();
        window.toggleSearchMain(true);
        return;
    }
    const target = event.target as HTMLElement | null;
    const typing = target?.isContentEditable || target?.closest?.("input, textarea, select, [contenteditable]");
    if (event.key === "/" && !typing && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault();
        window.toggleSearchMain(true);
    }
});

// looked up on the key press - a refresh renders the button anew
document.addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key === "n") {
        const toggleResourceCreate = document.querySelector<HTMLButtonElement>(".toggle-resource-create");
        if (!toggleResourceCreate) {
            return;
        }
        // prevent the default behaviour which would be a new window
        event.preventDefault();
        toggleResourceCreate.click();
    }
});

const toggleResourceUpdate = document.querySelector<HTMLButtonElement>(".toggle-resource-update");
if (toggleResourceUpdate) {
    document.addEventListener("keydown", (event) => {
        if ((event.metaKey || event.ctrlKey) && event.key === "s") {
            // prevent the default behaviour which would be the file save dialog
            event.preventDefault();
            toggleResourceUpdate.click();
        }
    });
}

window.initializeMultiSelect = (item) => initializeMultiSelect(item);

/**
 * tells the page that the server changed the value of fields (`client.setValue` fires no event) - whatever follows
 * typing follows it as well, e.g. the seo preview and its counters. called by the listeners of the ai
 */
/**
 * adds text to a field or an element - the answer of the ai as it is written, piece by piece.
 * `reset` replaces what is there. the element is scrolled along, so the newest text stays in view
 */
window.appendInputValue = (querySelector, text, reset) => {
    const element = document.querySelector<HTMLElement>(querySelector);
    if (!element) {
        return;
    }
    if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
        element.value = reset ? text : element.value + text;
        element.scrollTop = element.scrollHeight;
    } else {
        element.textContent = reset ? text : (element.textContent ?? "") + text;
        element.scrollIntoView({ block: "nearest" });
    }
};

/** marks a part of the page as busy while the ai works on it - its buttons and fields take no input (data-busy) */
window.setBusy = (querySelector, busy) => {
    const element = document.querySelector<HTMLElement>(querySelector);
    if (element) {
        element.dataset.busy = String(busy);
    }
};

window.scrollToEnd = (querySelector) => {
    const element = document.querySelector<HTMLElement>(querySelector);
    if (element) {
        element.scrollTop = element.scrollHeight;
    }
};

/**
 * the actions the role of the user does not allow: the helper `on` marks their elements with `data-listener-denied`
 * instead of a listener. a button is hidden by the stylesheet, an overlay loses the buttons that open it and any other
 * form is shown as read only. the server refuses the action in any case
 */
function initializeDenied() {
    for (const form of document.querySelectorAll<HTMLFormElement>("form[data-listener-denied]")) {
        if (form.popover) {
            // the confirmation to delete a row of a list ends with the uuid of its item - the button above the list does not
            for (const id of [form.id, form.id.replace(/-[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/, "")]) {
                for (const button of document.querySelectorAll<HTMLElement>(`[popovertarget="${id}"], [data-overlay="#${id}"]`)) {
                    button.hidden = true;
                }
            }
            continue;
        }
        for (const field of form.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>("input:not([type=hidden]), select, textarea")) {
            field.disabled = true;
        }
        for (const element of form.querySelectorAll<HTMLElement>(".multi-select, .editor")) {
            element.inert = true;
        }
    }
}
window.hubsome?.on("render", initializeDenied);
initializeDenied();

// a form without its listener would be sent to the address of the page
document.addEventListener("submit", (event) => {
    if (event.target instanceof HTMLFormElement && event.target.matches("[data-listener-denied]")) {
        event.preventDefault();
    }
});

/**
 * a field with data-submit-enter sends its form with enter, like a chat - shift + enter makes a new line. not while
 * a text is being composed (ime), where enter confirms the composition
 */
document.addEventListener("keydown", (event) => {
    const field = event.target;
    if (
        event.key !== "Enter" || event.shiftKey || event.isComposing ||
        !(field instanceof HTMLTextAreaElement) || !field.matches("[data-submit-enter]")
    ) {
        return;
    }
    event.preventDefault();
    if (field.value.trim() && !field.closest('[data-busy="true"]')) {
        field.form?.requestSubmit();
    }
});

window.dispatchInput = (querySelector) => {
    for (const element of document.querySelectorAll(querySelector)) {
        element.dispatchEvent(new Event("input", { bubbles: true }));
        element.dispatchEvent(new Event("change", { bubbles: true }));
    }
};

const multiSelect = document.querySelectorAll<HTMLDivElement>(".multi-select");
if (multiSelect) {
    for (const item of multiSelect) {
        initializeMultiSelect(item);
    }
}

/**
 * makes a multi select usable - also called by listeners after they rendered one anew (client.execute
 * "initializeMultiSelect", e.g. policy/update-filter-resource), so it is on the window as well
 */
function initializeMultiSelect(item: HTMLDivElement | string) {
    if (typeof item === "string") {
        const elements = document.querySelectorAll<HTMLDivElement>(item);
        if (!elements) {
            throw ""
        }
        for (const element of elements) {
            initializeMultiSelect(element);
        }
        return;
    }
    // once per element - a multi select that a refresh left as it was keeps its listeners (see the event "render")
    if (item.dataset.multiSelectInitialized) {
        return;
    }
    item.dataset.multiSelectInitialized = "true";
    const inputQuery = item.querySelector<HTMLInputElement>('input[name="query"]');
    if (!inputQuery) {
        throw "can not find input query"
    }
    const multiSelectOptions = item.querySelector(".options");
    if (!multiSelectOptions) {
        throw "can not find multi select opionts"
    }
    const multiSelectResults = item.querySelector(".results");
    if (!multiSelectResults) {
        throw "can not find multi select results"
    }
    const multiSelectOptionsItem = multiSelectOptions.querySelectorAll(
        ".item:not(.option-preview)"
    );
    // free values instead of items to choose (e.g. the options of a select of field/edit) - see `updateUuid`
    const editable = item.dataset.type === "editable";
    switch (item.dataset.type) {
        case "editable":
            const optionPreview = item.querySelector<HTMLDivElement>(".option-preview");
            if (!optionPreview) {
                throw "can not find option-preview"
            }
            const optionPreviewValue = optionPreview.querySelector<HTMLSpanElement>(".value");
            if (!optionPreviewValue) {
                throw "can not find option preview value"
            }
            inputQuery.oninput = () => optionPreviewValue.textContent = inputQuery.value.trim();
            /**
             * the value typed into the field as an item of its own
             */
            function addValue() {
                if (!inputQuery || !optionPreviewValue || !multiSelectResults) {
                    throw "multi select input, preview or results not found"
                }
                const value = inputQuery.value.trim();
                inputQuery.value = "";
                optionPreviewValue.textContent = "";
                if (!value) {
                    return;
                }
                const insertElement = document.createElement("div");
                const spanTextContent = document.createElement("span");
                const spanRemoveToggle = document.createElement("span");
                spanRemoveToggle.classList.add("remove");
                spanRemoveToggle.classList.add("icon-toggle");
                spanRemoveToggle.textContent = "x";
                spanRemoveToggle.onclick = () => {
                    insertElement.remove();
                    updateUuid();
                };
                insertElement.dataset.value = value;
                spanTextContent.classList.add("name");
                spanTextContent.textContent = value;
                insertElement.classList.add("item");
                insertElement.appendChild(spanTextContent);
                insertElement.appendChild(spanRemoveToggle);
                multiSelectResults.insertAdjacentElement(
                    "beforeend",
                    insertElement
                );
                updateUuid();
            }
            optionPreview.onclick = addValue;
            // enter adds the value - it would send the form around the field, without it
            inputQuery.addEventListener("keydown", (event) => {
                if (event.key === "Enter" && !event.isComposing) {
                    event.preventDefault();
                    addValue();
                }
            });
            break;
        default:
            inputQuery.oninput = () => {
                for (const item of multiSelectOptionsItem) {
                    if (
                        !item.querySelector("span")?.textContent.toLowerCase().includes(inputQuery.value.toLowerCase())
                    ) {
                        item.classList.add("hidden");
                    } else {
                        item.classList.remove("hidden");
                    }
                }
            };
            break;
    }
    const multiSelectItemRemove = multiSelectResults.querySelectorAll(".item .remove");
    for (const item of multiSelectItemRemove) {
        item.addEventListener("click", (event) => removeMultiSelectOption(event));
    }
    function removeMultiSelectOption(event: Event) {
        if (!multiSelectOptions) {
            throw "no multi select options found"
        }
        const parentItem = (event.target as HTMLElement)?.closest<HTMLElement>(".item");
        if (!parentItem) {
            throw "parent item not found"
        }
        // a free value has no option to choose again
        if (editable) {
            parentItem.remove();
            updateUuid();
            return;
        }
        const uuid = parentItem.getAttribute("data-uuid");
        const option = multiSelectOptions.querySelector(
            `.item[data-uuid="${uuid}"]`
        );
        if (!option) {
            throw `option with uuid ${uuid} not found`
        }
        option.classList.remove("disabled");
        option.addEventListener("click", handleOptionClick);
        parentItem.remove();
        updateUuid();
    }
    const multiSelectInputContainer = item.querySelector(".input");
    if (!multiSelectInputContainer) {
        throw "multi select input container not found"
    }
    multiSelectInputContainer.scrollLeft = multiSelectInputContainer.getBoundingClientRect().width;
    const input = item.querySelector('input[name="query"]');
    if (!input) {
        throw "input not found"
    }
    const inputUuid = item.querySelector<HTMLInputElement>('input[type="hidden"]');
    input.addEventListener("focus", showMultiSelectOptions);
    // a click in the field outside the search input focuses it, which opens the options
    multiSelectInputContainer.addEventListener("click", (event) => {
        if (event.target === multiSelectInputContainer) {
            (input as HTMLInputElement).focus();
        }
    });
    // closed without a selection: by a click outside, escape, or the focus leaving the field (e.g. by tab) - a click on
    // an option takes no focus, so the focus leaving alone (relatedTarget null) does not close them
    document.addEventListener("pointerdown", (event) => {
        if (!item.contains(event.target as Node | null)) {
            hideMultiSelectOptions();
        }
    });
    item.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && !multiSelectOptions?.classList.contains("hidden")) {
            event.stopPropagation();
            hideMultiSelectOptions();
        }
    });
    item.addEventListener("focusout", (event) => {
        const next = event.relatedTarget as Node | null;
        if (next && !item.contains(next)) {
            hideMultiSelectOptions();
        }
    });
    for (const option of multiSelectOptionsItem) {
        option.querySelector(".name")?.addEventListener("click", (event) => handleOptionClick(event));
    }
    function handleOptionClick(event: Event) {
        const option = (event.target as HTMLElement)?.closest(".item") as HTMLElement;
        if (!option) {
            throw "option not found"
        }
        selectMultiSelectOption(option);
        hideMultiSelectOptions();
        option.querySelector(".name")?.removeEventListener("click", handleOptionClick);
    }
    function showMultiSelectOptions() {
        if (!multiSelectOptions) {
            throw "multi select options not found"
        }
        multiSelectOptions.classList.remove("hidden");
    }

    function hideMultiSelectOptions() {
        if (!multiSelectOptions) {
            throw "multi select options not found"
        }
        multiSelectOptions.classList.add("hidden");
    }

    function selectMultiSelectOption(option: HTMLElement) {
        if (!multiSelectResults) {
            throw "multi select results not found"
        }
        const clone = option.cloneNode(true) as HTMLElement;
        clone.querySelector(".remove")?.classList.remove("hidden");
        clone.querySelector(".remove")?.addEventListener("click", removeMultiSelectOption);
        option.classList.add("disabled");
        multiSelectResults.insertAdjacentElement("beforeend", clone);
        updateUuid();
    }

    function updateUuid() {
        if (!multiSelectResults) {
            throw "multi select results not found"
        }
        if (!inputUuid) {
            throw "input uuid not found"
        }
        const multiSelectResultItems = multiSelectResults.querySelectorAll<HTMLElement>(".item");
        // the free values as a json list - a value may hold a comma
        if (editable) {
            inputUuid.value = JSON.stringify(Array.from(multiSelectResultItems, (entry) => entry.dataset.value ?? ""));
            return;
        }
        inputUuid.value = "";
        const uuid = [];
        for (const item of multiSelectResultItems) {
            const identifier = item.getAttribute("data-resource")
                ? `${item.dataset.uuid}:${item.dataset.resource}`
                : item.dataset.uuid;
            uuid.push(identifier);
        }
        inputUuid.value = uuid.join(",");
    }

    // the free values the page was rendered with - the partial leaves their hidden input empty
    if (editable) {
        updateUuid();
    }
}

/*
 * the progress of a transfer (an upload, an import - the socket sends a file in 100 packets, so the progress is the
 * percentage): a status message in the corner (#overlay-progress of the layout), shown only while a transfer
 * runs. it appears after a moment, so a small file that is sent at once shows nothing, and it does not hide by itself
 * like the other status messages (see `data-type=progress` in their pointer handlers)
 */
const PROGRESS_OVERLAY_DELAY = 300;
let progressOverlayTimer: number | undefined;
window.toggleProgressOverlay = (visible) => {
    const element = document.querySelector<HTMLElement>("#overlay-progress");
    if (!element) {
        return;
    }
    const show = visible ?? !element.matches(":popover-open");
    window.clearTimeout(progressOverlayTimer);
    if (!show) {
        if (element.matches(":popover-open")) {
            element.hidePopover();
        }
        window.updateProgress(0);
        return;
    }
    progressOverlayTimer = window.setTimeout(() => {
        if (!element.matches(":popover-open")) {
            element.showPopover();
        }
    }, PROGRESS_OVERLAY_DELAY);
};

/** the percentage of the transfer - 0 (or none) while it is not known, the bar runs then without a value */
window.updateProgress = (progress) => {
    const element = document.querySelector<HTMLElement>("#overlay-progress");
    if (!element) {
        return;
    }
    const value = Math.max(0, Math.min(100, Math.round(progress || 0)));
    const label = element.querySelector<HTMLElement>(".value");
    if (value === 0) {
        element.removeAttribute("aria-valuenow");
        element.style.removeProperty("--value");
        if (label) {
            label.textContent = "";
        }
        return;
    }
    element.setAttribute("aria-valuenow", String(value));
    element.style.setProperty("--value", String(value));
    if (label) {
        label.textContent = `${value} %`;
    }
};

/*
 * the background jobs of the user: the indicator in the header of every page, a message once one is over, and what the
 * page shows of a background job - an element with `data-background-job-uuid` (its `progress` and
 * `.background-job-count`). a button with `data-background-job-refresh` (the codes of background jobs, or `*`) is
 * clicked when the status of such a background job changed, its listener renders the page anew
 */
const backgroundJobOpen = new Map<string, BackgroundJobView>();
const backgroundJobRefreshTimer = new WeakMap<HTMLElement, number>();

function renderBackgroundJob() {
    const indicator = document.querySelector<HTMLElement>("#background-job-indicator");
    if (!indicator) {
        return;
    }
    const backgroundJob = [...backgroundJobOpen.values()].filter(item => item.status !== "paused");
    indicator.hidden = backgroundJob.length === 0;
    const sum = (key: "done" | "total") => backgroundJob.reduce((value, item) => value + item[key], 0);
    const percent = Math.round(sum("done") / Math.max(1, sum("total")) * 100);
    indicator.querySelector(".label")!.textContent = backgroundJob.length === 1 ? backgroundJob[0]!.label : (indicator.dataset.textCount ?? "").replace("{count}", String(backgroundJob.length));
    indicator.querySelector(".value")!.textContent = `${percent} %`;
    indicator.querySelector("progress")!.value = percent;
}

function refreshBackgroundJob(backgroundJob: Pick<BackgroundJobView, "code" | "status">) {
    for (const button of document.querySelectorAll<HTMLElement>("[data-background-job-refresh]")) {
        const code = (button.dataset.backgroundJobRefresh ?? "").split(" ");
        // a page shows what a background job did, so its start is nothing new to it - the page of the background jobs shows every change
        if (!code.includes("*") && (!code.includes(backgroundJob.code) || ["queued", "running"].includes(backgroundJob.status))) {
            continue;
        }
        window.clearTimeout(backgroundJobRefreshTimer.get(button));
        backgroundJobRefreshTimer.set(button, window.setTimeout(() => {
            // what somebody is typing is not rendered away
            if (!document.querySelector("main form[data-update]")) {
                button.click();
            }
        }, 200));
    }
}

function announceBackgroundJobEnd(backgroundJob: BackgroundJobView) {
    const text = document.querySelector<HTMLElement>("#background-job-indicator")?.dataset;
    const template = backgroundJob.status === "failed"
        ? text?.textFailed
        : backgroundJob.status === "paused"
            ? text?.textPaused
            : backgroundJob.status === "done" && backgroundJob.failed > 0
                ? text?.textPartly
                : backgroundJob.status === "done" && !backgroundJob.silent
                    ? text?.textDone
                    : null;
    if (!template) {
        return;
    }
    const value: Record<string, unknown> = { ...backgroundJob, label: backgroundJob.detail ? `${backgroundJob.label} (${backgroundJob.detail})` : backgroundJob.label };
    window.displayStatusOverlay(
        backgroundJob.status === "done" && backgroundJob.failed === 0 ? "#overlay-status-success" : "#overlay-status-error",
        template.replace(/\{(\w+)\}/g, (_match, key: string) => String(value[key] ?? ""))
    );
}

window.updateBackgroundJob = (backgroundJob) => {
    const status = backgroundJobOpen.get(backgroundJob.uuid)?.status;
    if (["queued", "running", "paused"].includes(backgroundJob.status)) {
        backgroundJobOpen.set(backgroundJob.uuid, backgroundJob);
    } else {
        backgroundJobOpen.delete(backgroundJob.uuid);
    }
    renderBackgroundJob();
    for (const element of document.querySelectorAll<HTMLElement>(`[data-background-job-uuid="${CSS.escape(backgroundJob.uuid)}"]`)) {
        const count = element.querySelector(".background-job-count");
        const progress = element.querySelector("progress");
        if (count) {
            count.textContent = `${backgroundJob.done}/${backgroundJob.total}`;
        }
        if (progress) {
            progress.max = Math.max(1, backgroundJob.total);
            progress.value = backgroundJob.done;
        }
    }
    if (status !== backgroundJob.status) {
        announceBackgroundJobEnd(backgroundJob);
        refreshBackgroundJob(backgroundJob);
    }
};

// a page that was loaded or connects again asks for the background jobs that did not end - one missing ended meanwhile
window.hubsome?.on("connection", () => {
    if (!document.querySelector("#background-job-indicator")) {
        return;
    }
    socket.emit("background_job/active", null, (active: BackgroundJobView[]) => {
        for (const backgroundJob of [...backgroundJobOpen.values()]) {
            if (!active.some(item => item.uuid === backgroundJob.uuid)) {
                backgroundJobOpen.delete(backgroundJob.uuid);
                refreshBackgroundJob({ code: backgroundJob.code, status: "done" });
            }
        }
        for (const backgroundJob of active) {
            backgroundJobOpen.set(backgroundJob.uuid, backgroundJob);
        }
        renderBackgroundJob();
    });
});

// the conditions of the extended filters (partial resource-list/filter-condition) - delegated, so the buttons work in a
// list that was rendered anew
document.addEventListener("click", (event) => {
    const button = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-action=condition-add], [data-action=condition-remove]") : null;
    if (!button) {
        return;
    }
    switch (button.dataset.action) {
        case "condition-add": {
            const list = button.closest(".resource-filter-conditions")?.querySelector(".resource-filter-condition-list");
            const last = list?.querySelector<HTMLElement>(".resource-filter-condition:last-child");
            if (!list || !last) {
                return;
            }
            const clone = last.cloneNode(true) as HTMLElement;
            const value = clone.querySelector<HTMLInputElement>("input[name=filter_value]");
            if (value) {
                value.value = "";
            }
            list.append(clone);
            value?.focus();
            break;
        }
        case "condition-remove": {
            const row = button.closest<HTMLElement>(".resource-filter-condition");
            if (!row) {
                return;
            }
            // the last row stays, emptied - it is the one a new condition is entered in
            if (row.parentElement?.querySelectorAll(".resource-filter-condition").length === 1) {
                const value = row.querySelector<HTMLInputElement>("input[name=filter_value]");
                if (value) {
                    value.value = "";
                }
                return;
            }
            row.remove();
            break;
        }
    }
});

const placeholder = document.querySelectorAll(".placeholder");
for (const item of placeholder) {
    const buttonAdd = item.querySelector('[data-action="add"]');
    if (!buttonAdd) {
        continue;
    }
    buttonAdd.addEventListener("click", () => {
        const clone = item.cloneNode(true) as HTMLElement;
        clone.classList.remove("placeholder");
        let buttonCloned: HTMLElement | null;
        // the placeholder may bring the delete button of the new row as a <template> - it replaces the add button
        const templateDelete = clone.querySelector<HTMLTemplateElement>("template[data-template=delete]");
        const buttonAddCloned = clone.querySelector<HTMLElement>('[data-action="add"]');
        if (templateDelete && buttonAddCloned) {
            buttonCloned = templateDelete.content.firstElementChild?.cloneNode(true) as HTMLElement | null;
            if (!buttonCloned) {
                throw "button not found"
            }
            buttonAddCloned.replaceWith(buttonCloned);
            templateDelete.remove();
        } else {
            buttonCloned = clone.querySelector<HTMLElement>(".button");
            if (!buttonCloned) {
                throw "button not found"
            }
            buttonCloned.dataset.action = "delete";
            // client side, without a server locale - the backend layouts set the language on <html>
            buttonCloned.textContent = document.documentElement.lang === "de" ? "Löschen" : "Delete";
        }
        buttonCloned.addEventListener("click", function () {
            const form = this.closest("form");
            if (form) {
                form.dataset.update = "true";
            }
            (this.parentNode as HTMLElement)?.remove();
        });
        for (const input of item.querySelectorAll<HTMLInputElement | HTMLSelectElement>("input, select")) {
            const element = clone.querySelector<HTMLInputElement | HTMLSelectElement>(
                `${input.tagName.toLowerCase()}[name=${input.getAttribute("name")}]`
            );
            if (!element) {
                throw ""
            }
            element.value = input.value;
        }
        item.parentNode?.insertBefore(clone, item);
        // a clone has none of the listeners of the original - the multi selects of the new row get their own
        for (const element of clone.querySelectorAll<HTMLDivElement>(".multi-select")) {
            // the clone took the mark of the original along
            delete element.dataset.multiSelectInitialized;
            initializeMultiSelect(element);
        }
        // the multi selects of the placeholder are emptied for the next row - by their own remove buttons, so the
        // options become selectable again and the hidden input is updated
        for (const element of item.querySelectorAll<HTMLDivElement>(".multi-select")) {
            for (const remove of element.querySelectorAll<HTMLElement>(".results .item .remove")) {
                remove.click();
            }
            const query = element.querySelector<HTMLInputElement>('input[name="query"]');
            if (query) {
                query.value = "";
                // shows the options again that the previous search filtered out
                query.dispatchEvent(new Event("input"));
            }
        }
        const form = item.closest("form");
        if (form) {
            form.dataset.update = "true";
        }
    });
}

// minimizes the sidebar to the icons of the navigation - the state is saved to the user config by the
// listener of the button (user/config/set-layout-navigation-open), the class is toggled right away
const sidebar = document.querySelector<HTMLElement>("#sidebar");
document.querySelector("#toggle-sidebar")?.addEventListener("click", () => {
    sidebar?.classList.toggle("collapsed");
});
// the width is animated only once the page is loaded and drawn with its fonts - see #sidebar in main.css
Promise.all([
    document.readyState === "complete" ? Promise.resolve() : new Promise(resolve => window.addEventListener("load", resolve, { once: true })),
    document.fonts.ready
]).then(() => requestAnimationFrame(() => requestAnimationFrame(() => sidebar?.classList.add("animated"))));

/*
 * the lists with the attribute `data-sortable` (e.g. the sections of navigation/edit): their items are moved by drag
 * and drop at the handle (data-action=drag-drop) or by the buttons data-action=move-up | move-down.
 * the order is the one of the fields in the form, so nothing else is to be done after a move
 */
function initializeSortableList() {
    for (const item of document.querySelectorAll<HTMLElement>("[data-sortable]")) {
        initializeSortable(item, {
            onChange: (moved) => {
                const form = moved.closest("form");
                if (form) {
                    form.dataset.update = "true";
                }
            }
        });
    }
}
initializeSortableList();
window.hubsome?.on("render", initializeSortableList);

type SocketCallbackResult = { status: "success" | "error"; data?: any; error?: any };

const passkeyMessage = document.querySelector<HTMLElement>("#passkey-message");
const passkeyRegisterButton = document.querySelector<HTMLButtonElement>("[data-action=passkey-register]");
const passkeyNameInput = document.querySelector<HTMLInputElement>("[name=passkey-name]");

if (passkeyRegisterButton) {
    passkeyRegisterButton.addEventListener("click", async () => {
        hidePasskeyMessage();
        passkeyRegisterButton.disabled = true;
        try {
            const options = await new Promise<Record<string, any>>((resolve, reject) => {
                socket.emit("passkey/registration-options", null, (result: SocketCallbackResult) =>
                    result.status === "success"
                        ? resolve(result.data)
                        : reject(result.error)
                );
            });
            const credential = await navigator.credentials.create(
                decodeCreationOptions(options)
            );
            if (!credential) {
                throw "Passkey-Registrierung abgebrochen.";
            }
            await new Promise<void>((resolve, reject) => {
                socket.emit(
                    "passkey/registration-verify",
                    {
                        challenge: options.challenge,
                        credential: encodeRegistrationCredential(
                            credential as PublicKeyCredential
                        ),
                        name: passkeyNameInput?.value.trim() || null
                    },
                    (result: SocketCallbackResult) =>
                        result.status === "success"
                            ? resolve()
                            : reject(result.error)
                );
            });
            window.location.reload();
        } catch (error) {
            console.error(error);
            showPasskeyMessage(
                getPasskeyErrorMessage(error, "Passkey-Registrierung fehlgeschlagen.")
            );
        } finally {
            passkeyRegisterButton.disabled = false;
        }
    });
}

function getPasskeyErrorMessage(error: unknown, fallback: string): string {
    if (typeof error === "string") {
        return error;
    }
    if (
        error &&
        typeof error === "object" &&
        "message" in error &&
        typeof (error as { message: unknown }).message === "string"
    ) {
        return (error as { message: string }).message;
    }
    return fallback;
}

function showPasskeyMessage(message: string) {
    if (!passkeyMessage) {
        return;
    }
    passkeyMessage.textContent = message;
    passkeyMessage.hidden = false;
}

function hidePasskeyMessage() {
    if (!passkeyMessage) {
        return;
    }
    passkeyMessage.hidden = true;
}
/**
 * shows a token the one time it is available in plain text - a token stored as its hash can not be
 * shown again later. the container holds a read only input and a `data-clipboard-value` element,
 * which gets the token as its value
 */
window.revealToken = (container, token) => {
    const element = typeof container === "string"
        ? document.querySelector<HTMLElement>(container)
        : container;
    if (!element) {
        throw `unable to find token container ${container}`;
    }
    const input = element.querySelector<HTMLInputElement>("input");
    const copy = element.querySelector<HTMLElement>("[data-clipboard-value]");
    if (input) {
        input.value = token;
    }
    if (copy) {
        // the click is handled by the delegated clipboard listener
        copy.setAttribute("data-clipboard-value", token);
    }
    // hidden by the attribute (e.g. api/edit) or the class (e.g. the linkages of setting/core)
    element.hidden = false;
    element.classList.remove("hidden");
    input?.select();
};

/**
 * mobile (up to 1000px, see main.css): a group of the navigation opens as a sheet above the tab bar - so none is open
 * after loading (the active one is rendered open for the sidebar of large screens), only one is open at a time and a
 * click outside closes it
 */
const mobileNavigation = window.matchMedia("(width <= 1000px)");
const navigationGroups = [...document.querySelectorAll<HTMLDetailsElement>("#sidebar-main details.group")];
function closeNavigationGroups(except?: HTMLDetailsElement) {
    navigationGroups.forEach(group => {
        if (group !== except) {
            group.open = false;
        }
    });
}
/*
 * the sheet of a group is a manual popover on mobile, so it lies in the top layer: inside the tab bar, which scrolls
 * sideways (overflow-x: auto), safari on ios clips a fixed element to the scrolling box and hides the sheet
 */
function navigationSheet(group: HTMLDetailsElement) {
    return group.querySelector<HTMLElement>(":scope > .items");
}
function syncNavigationSheets() {
    navigationGroups.forEach(group => {
        const sheet = navigationSheet(group);
        if (!sheet) {
            return;
        }
        if (mobileNavigation.matches) {
            sheet.popover = "manual";
            if (group.open && !sheet.matches(":popover-open")) {
                sheet.showPopover();
            }
        } else {
            sheet.removeAttribute("popover");
        }
    });
}
if (mobileNavigation.matches) {
    closeNavigationGroups();
}
syncNavigationSheets();
mobileNavigation.addEventListener("change", syncNavigationSheets);
navigationGroups.forEach(group => group.addEventListener("toggle", () => {
    if (!mobileNavigation.matches) {
        return;
    }
    const sheet = navigationSheet(group);
    if (group.open) {
        closeNavigationGroups(group);
        if (sheet && !sheet.matches(":popover-open")) {
            sheet.showPopover();
        }
    } else if (sheet?.matches(":popover-open")) {
        sheet.hidePopover();
    }
}));
document.addEventListener("click", event => {
    if (mobileNavigation.matches && event.target instanceof Element && !event.target.closest("#sidebar-main details.group")) {
        closeNavigationGroups();
    }
});
