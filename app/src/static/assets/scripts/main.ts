import type { SocketClient } from "@src/types/index.js";

import {
    encodeRegistrationCredential,
    decodeCreationOptions
} from "./webauthn.js";

declare global {
    interface Window {
        displayStatusOverlay: (overlay: HTMLElement | string, message?: string, visible?: boolean) => void;
        toggleLoadingOverlay: (visible: boolean) => void;
        toggleOverlay: (overlay: HTMLElement | string, visible?: boolean, skipCloseOverlays?: boolean) => void;
        revealToken: (container: HTMLElement | string, token: string) => void;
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
        if (sortableItem?.nextElementSibling?.classList.contains("dropzone")) {
            sortableItem.nextElementSibling.remove();
        }
        parent.remove();
    });
}

const forms = document.querySelectorAll("form");
if (forms) {
    for (const form of forms) {
        const inputItem = form.querySelectorAll<HTMLInputElement>("input, select");
        for (const item of inputItem) {
            item.addEventListener("input", function (this: Element) {
                const form = this.closest("form");
                if (!form) {
                    return
                }
                form.dataset.update = "true";
            });
        }
        for (const item of form) {
            const html = item.outerHTML;
            const resetButton = item.querySelector(
                '.header [data-action="reset"]'
            );
            if (!resetButton) {
                continue;
            }
            resetButton.addEventListener("click", resetButtonListener);

            function resetButtonListener() {
                const newForm = document
                    .createRange()
                    .createContextualFragment(html);
                for (const expand of newForm.querySelectorAll("details")) {
                    // @ts-ignore
                    addExpandEventListener(expand);
                }
                item.replaceWith(newForm);
            }
        }
    }
}

initializeContentSlider();

function initializeContentSlider(parent?: Element | HTMLDocument) {
    if (!parent) {
        parent = document;
    }
    const contentSlider = parent.querySelectorAll(".content-slider");
    for (const item of contentSlider) {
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
                content.style.transform = `translateX(-${this * 100}%)`;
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
        }
    }
}

const siteHeader = document.querySelector("body > header");
const siteMain = document.querySelector("body > main");
const overlays = document.querySelector("#overlays");
const overlaysCloseToggle = document.querySelector<HTMLButtonElement>("#overlays-close-toggle");

if (overlaysCloseToggle && overlays) {
    overlaysCloseToggle.onclick = () => {
        overlays.classList.remove("open");
        const overlay = overlays.querySelector<HTMLFormElement>(".overlay-static:not(.hidden)");
        if (!overlay) {
            throw "unable to find overlay"
        }
        window.toggleOverlay(overlay, false);
    }


    window.toggleOverlay = function(overlay, visible?, skipCloseOverlays?) {
        if (!overlays) {
            throw ""
        }
        const main = document.querySelector("body > main");
        if (!main) {
            throw ""
        }
        const blurElements = [main];
        if (typeof overlay === "string") {
            const element = document.querySelector<HTMLElement>(overlay);
            if (!element) {
                throw `unable to find element with query selector ${overlay}`
            }
            overlay = element;
        }
        if (!overlay) {
            throw `invalid overlay element`;
        }
        if (!skipCloseOverlays) {
            closeAllOverlays();
        }
        switch (visible) {
            case true:
                overlays.classList.add("open");
                overlay.classList.remove("hidden");
                for (const item of blurElements) {
                    item.classList.add("blur");
                    item.addEventListener("transitionend", addClickListener);
                    function addClickListener() {
                        item.addEventListener("click", handleBlurElementClick);
                        item.removeEventListener("transitionend", addClickListener);
                    }
                    function handleBlurElementClick() {
                        window.toggleOverlay(overlay, false);
                        for (const item of blurElements) {
                            item.removeEventListener(
                                "click",
                                handleBlurElementClick
                            );
                        }
                    }
                }
                break;
            case false:
                overlays.classList.remove("open");
                overlay.classList.add("hidden");
                for (const item of blurElements) {
                    item.classList.remove("blur");
                }
                break;
            default:
                overlays.classList.toggle("open");
                overlay.classList.toggle("hidden");
                for (const item of blurElements) {
                    item.classList.toggle("blur");
                }
                break;
        }
    }

    function closeAllOverlays() {
        const overlays = document.querySelectorAll<HTMLElement>(".overlay, [popovertarget]");
        for (const item of overlays) {
            window.toggleOverlay(item, false, true);
        }
    }
}

const overlayClipboard = document.querySelector<HTMLDivElement>("#overlay-clipboard");
const clipboardValue = overlayClipboard?.querySelector(".value");
const clipBoardItem = document.querySelectorAll("[data-clipboard-value");
if (overlayClipboard && clipBoardItem && clipboardValue) {
    for (const item of clipBoardItem) {
        item.addEventListener("click", async () => {
            try {
                const copyText = item.getAttribute("data-clipboard-value");
                if (!copyText) {
                    throw "no clipboard text defined"
                }
                await navigator.clipboard.writeText(copyText);
                clipboardValue.textContent = item.getAttribute("data-clipboard-value");
                window.displayStatusOverlay(overlayClipboard);
            } catch (error) { }
        });
    }
}

const statusOverlayDuration = 5000;
window.displayStatusOverlay = (overlay, message, visible) => {
    if (typeof overlay === "string") {
        const element = document.querySelector<HTMLElement>(overlay);
        if (!element) {
            throw `element with query selector ${overlay} not found`
        }
        overlay = element;
    }
    if (!overlay) {
        throw `invalid overlay element`;
    }
    if (message) {
        const overlayMessage = overlay.querySelector<HTMLParagraphElement>("p");
        if (!overlayMessage) {
            throw "overlay message not found"
        }
        overlayMessage.textContent = message ?? "";
    }
    switch (visible) {
        case false:
            overlay.classList.add("hidden");
            break;
        default:
            overlay.classList.remove("hidden");
            window.setTimeout(() => overlay.classList.add("hidden"), statusOverlayDuration);
            break;
    }
}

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

// site main search
const searchMain = document.querySelector("#search-main");
const searchMainResult = document.querySelector<HTMLDialogElement>("#search-main-result");
if (!searchMainResult) {
    throw "unable to find search main result dialog"
}
if (!searchMain) {
    throw "unable to find search main"
}
document.addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key === "f") {
        // prevent the default behaviour which would be the file save dialog
        event.preventDefault();
        const input = searchMain.querySelector<HTMLInputElement>("input[name=query]");
        if (!input) {
            throw "unable to find search query input"
        }
        input.focus();
        input.select();
    }
});

const toggleResourceCreate = document.querySelector<HTMLButtonElement>(".toggle-resource-create");
if (toggleResourceCreate) {
    document.addEventListener("keydown", (event) => {
        if ((event.metaKey || event.ctrlKey) && event.key === "n") {
            // prevent the default behaviour which would be the file save dialog
            event.preventDefault();
            toggleResourceCreate.click();
        }
    });
}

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

const multiSelect = document.querySelectorAll<HTMLDivElement>(".multi-select");
if (multiSelect) {
    for (const item of multiSelect) {
        initializeMultiSelect(item);
    }
}

const checkbox = document.querySelectorAll<HTMLDivElement>(".checkbox");
if (checkbox) {
    for (const item of checkbox) {
        initializeCheckbox(item);
    }
}

function initializeCheckbox(item: HTMLDivElement) {
    item.addEventListener("click", () => item.dataset.active = (item.dataset.active === "false").toString());
}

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
            inputQuery.oninput = () => optionPreviewValue.textContent = inputQuery.value;
            optionPreview.onclick = (event) => {
                const insertElement = document.createElement("div");
                const spanTextContent = document.createElement("span");
                const spanRemoveToggle = document.createElement("span");
                spanRemoveToggle.classList.add("remove");
                spanRemoveToggle.classList.add("icon-toggle");
                spanRemoveToggle.textContent = "x";
                spanRemoveToggle.onclick = () => {
                    (event.target as HTMLElement)?.closest(".item")?.remove();
                    updateUuid();
                };
                insertElement.dataset.uuid = optionPreviewValue.textContent;
                spanTextContent.textContent = optionPreviewValue.textContent;
                insertElement.classList.add("item");
                insertElement.appendChild(spanTextContent);
                insertElement.appendChild(spanRemoveToggle);
                multiSelectResults.insertAdjacentElement(
                    "beforeend",
                    insertElement
                );
                inputQuery.value = "";
                updateUuid();
            };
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
}

const progressOverlay = document.querySelector("#overlay-progress");
function toggleProgressOverlay(visible?: boolean) {
    if (!progressOverlay) {
        throw "unable to find progress overlay"
    }
    switch (visible) {
        case true:
            progressOverlay.classList.add("visible");
            break;
        case false:
            progressOverlay.classList.remove("visible");
            break;
        default:
            progressOverlay.classList.toggle("visible");
            break;
    }
}

function updateProgress(progress: number) {
    if (!progressOverlay) {
        throw "unable to find progress overlay"
    }
    const progressBar = progressOverlay.querySelector<HTMLProgressElement>("progress");
    if (!progressBar) {
        throw "unable to find progress bar"
    }
    if (progress === 0) {
        progressBar.removeAttribute("value")
        return;
    }
    progressBar.value = progress;
}

const placeholder = document.querySelectorAll(".placeholder");
for (const item of placeholder) {
    const buttonAdd = item.querySelector('[data-action="add"]');
    if (!buttonAdd) {
        continue;
    }
    buttonAdd.addEventListener("click", () => {
        const clone = item.cloneNode(true) as HTMLElement;
        clone.classList.remove("placeholder");
        const buttonCloned = clone.querySelector<HTMLDivElement>(".button");
        if (!buttonCloned) {
            throw "button not found"
        }
        buttonCloned.dataset.action = "delete";
        buttonCloned.addEventListener("click", function () {
            (this.parentNode as HTMLElement)?.remove();
        });
        // client side, without a server locale - the backend layouts set the language on <html>
        buttonCloned.textContent = document.documentElement.lang === "de" ? "Löschen" : "Delete";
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
    });
}

const navMainToggle = document.querySelector<HTMLButtonElement>("#nav-main-toggle");
if (!navMainToggle) {
    throw "nav main toggle not found"
}
const sidebarMain = document.querySelector("#sidebar-main");
if (!sidebarMain) {
    throw "side bar main"
}
navMainToggle.onclick = () => sidebarMain.classList.toggle("open");

function showFileInput(item: HTMLElement) {
    const fileInput = item.closest(".media-upload")?.querySelector<HTMLInputElement>("input[type=file]");
    if (!fileInput) {
        throw "unable to find file input"
    }
    fileInput.click();
}

const sortable = document.querySelectorAll("[data-sortable]");
for (const sortableItem of sortable) {
    const dragItems = sortableItem.querySelectorAll<HTMLDivElement>("[draggable=true]");
    const dropZone = document.createElement("div");
    dropZone.classList.add("dropzone");
    let index = 0;
    for (const item of dragItems) {
        const dropZoneClone = dropZone.cloneNode(true) as HTMLElement;
        dropZoneClone.classList.add(index.toString());

        /**
         * handling of drag/drop
         */
        item.addEventListener("dragstart", (event: DragEvent) => {
            for (const item of getDropzones()) {
                item.classList.add("dropable");
            }
            if (event.dataTransfer) {
                event.dataTransfer.clearData();
                event.dataTransfer.setData("text/plain", index.toString());
            }
        });
        item.addEventListener("dragend", () => {
            for (const item of getDropzones()) {
                item.classList.remove("dropable");
                item.classList.remove("hover");
            }
        });
        item.insertAdjacentElement("afterend", dropZoneClone);

        /**
         * handling of manual up/down toggles
         */

        const buttons = item.querySelectorAll("[data-action=move-up], [data-action=move-down]");
        for (const button of buttons) {
            button.addEventListener("click", () => {
                const dropzone = item.nextElementSibling;
                if (!dropzone) {
                    throw ""
                }
                const action = button.getAttribute("data-action");
                const selector = action === "move-up" ? "previousElementSibling" : "nextElementSibling";
                if (!item[selector]) {
                    return
                }
                const target = action === "move-down" ? item[selector][selector]?.[selector] : item[selector][selector]
                if (!target) {
                    throw ""
                }
                target.insertAdjacentElement(action === "move-down" ? "afterend" : "beforebegin", item)
                item.insertAdjacentElement("afterend", dropzone)
            })
        }

        index++;
    }

    for (const item of getDropzones()) {
        item.addEventListener("dragover", (event: DragEvent) => {
            event.preventDefault();
        });
        item.addEventListener("dragenter", (event: DragEvent) => {
            event.preventDefault();
            item.classList.add("hover")
        });
        item.addEventListener("dragleave", (event: DragEvent) => {
            event.preventDefault();
            item.classList.remove("hover")
        });
        item.addEventListener("drop", (event: DragEvent) => {
            event.preventDefault();
            const index = event.dataTransfer?.getData("text/plain");
            if (!index) {
                throw "no index found"
            }
            const movedItem = dragItems[parseInt(index)];
            if (!movedItem) {
                throw "unable to determine moved item"
            }
            const movedItemDropzone = movedItem.nextElementSibling;
            if (!movedItemDropzone) {
                throw "unable to find drop zone of moved item"
            }
            if (!event.target) {
                throw "unable to find event target"
            }
            (event.target as HTMLElement).insertAdjacentElement("afterend", movedItem);
            if (!movedItemDropzone.classList.contains("dropzone")) {
                return
            }
            movedItem.insertAdjacentElement("afterend", movedItemDropzone)
        });
    }

    function getDropzones() {
        return sortableItem.querySelectorAll<HTMLDivElement>(".dropzone");
    }
}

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
 * which is bound here, as it was rendered after the clipboard listeners above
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
        copy.setAttribute("data-clipboard-value", token);
        copy.addEventListener("click", async () => {
            try {
                await navigator.clipboard.writeText(token);
                if (overlayClipboard && clipboardValue) {
                    clipboardValue.textContent = token;
                    window.displayStatusOverlay(overlayClipboard);
                }
            } catch (error) { }
        });
    }
    element.classList.remove("hidden");
    input?.select();
};
