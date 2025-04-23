addEventListener("load", function () {
    this.document.body.classList.add("loaded");
});

const buttonDelete = document.querySelectorAll('[data-action="delete"]');
for (const item of buttonDelete) {
    item.addEventListener("click", function () {
        const sortableItem = this.closest("[data-sortable] > *");
        const parent = sortableItem ?? this.parentNode;
        if (sortableItem?.nextElementSibling.classList.contains("dropzone")) {
            sortableItem.nextElementSibling.remove();
        }
        parent.remove();
    });
}

const forms = document.querySelectorAll("form");
if (forms) {
    for (const form of forms) {
        const inputItem = form.querySelectorAll("input, select");
        for (const item of inputItem) {
            item.addEventListener("input", function () {
                this.closest("form").dataset.update = "true";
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
                    addExpandEventListener(expand);
                }
                item.replaceWith(newForm);
            }
        }
    }
}

initializeContentSlider();

function initializeContentSlider(parent) {
    if (!parent) {
        parent = document;
    }
    const contentSlider = parent.querySelectorAll(".content-slider");
    for (const item of contentSlider) {
        const navigation = item.querySelector(":scope > nav");
        const navigationItem = navigation.querySelectorAll(":scope > *");
        const content = item.querySelector(":scope > div");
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
            function clickHandler() {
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
            [...navigationItem].at(0).classList.add("active");
        }
    }
}

const siteHeader = document.querySelector("body > header");
const siteMain = document.querySelector("body > main");
const overlays = document.querySelector("#overlays");
const overlaysCloseToggle = document.querySelector("#overlays-close-toggle");
overlaysCloseToggle.onclick = function () {
    overlays.classList.remove("open");
    toggleOverlay(
        overlays.querySelector(".overlay-static:not(.hidden)"),
        false
    );
};

function toggleOverlay(overlay, visible, skipCloseOverlays) {
    const blurElements = [document.querySelector("body > main")];
    if (typeof overlay === "string") {
        overlay = document.querySelector(overlay);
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
                    toggleOverlay(overlay, false);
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
    const overlays = document.querySelectorAll(".overlay, [popovertarget]");
    for (const item of overlays) {
        toggleOverlay(item, false, true);
    }
}

const overlayClipboard = document.querySelector("#overlay-clipboard");
const clipboardValue = overlayClipboard?.querySelector(".value") ?? null;

const clipBoardItem = document.querySelectorAll("[data-clipboard-value");
if (clipBoardItem) {
    for (const item of clipBoardItem) {
        item.addEventListener("click", async function () {
            try {
                await navigator.clipboard.writeText(
                    item.dataset.clipboardValue
                );
                clipboardValue.textContent = item.dataset.clipboardValue;
                displayStatusOverlay(overlayClipboard);
            } catch (error) { }
        });
    }
}

const statusOverlayDuration = 5000;
function displayStatusOverlay(overlay, message, visible) {
    if (typeof overlay === "string") {
        overlay = document.querySelector(overlay);
    }
    if (!overlay) {
        throw `invalid overlay element`;
    }
    if (message) {
        const overlayMessage = overlay.querySelector("p");
        overlayMessage.textContent = message ?? "";
    }
    switch (visible) {
        case false:
            overlay.classList.add("hidden");
            break;
        default:
            overlay.classList.remove("hidden");
            window.setTimeout(function () {
                overlay.classList.add("hidden");
            }, statusOverlayDuration);
            break;
    }
}

function toggleLoadingOverlay(visible) {
    const loadingOverlay = document.querySelector("#overlay-loading");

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
const searchMainResult = document.querySelector("#search-main-result");
function showSearchMainResult() {
    searchMainResult.show();
}
document.addEventListener("keydown", function (event) {
    if ((event.metaKey || event.ctrlKey) && event.key === "f") {
        // prevent the default behaviour which would be the file save dialog
        event.preventDefault();
        const input = searchMain.querySelector("input[name=query]");
        input.focus();
        input.select();
    }
});

const toggleResourceCreate = document.querySelector(".toggle-resource-create");
if (toggleResourceCreate) {
    document.addEventListener("keydown", function (event) {
        if ((event.metaKey || event.ctrlKey) && event.key === "n") {
            // prevent the default behaviour which would be the file save dialog
            event.preventDefault();
            toggleResourceCreate.click();
        }
    });
}

const toggleResourceUpdate = document.querySelector(".toggle-resource-update");
if (toggleResourceUpdate) {
    document.addEventListener("keydown", function (event) {
        if ((event.metaKey || event.ctrlKey) && event.key === "s") {
            // prevent the default behaviour which would be the file save dialog
            event.preventDefault();
            toggleResourceUpdate.click();
        }
    });
}

const multiSelect = document.querySelectorAll(".multi-select");
if (multiSelect) {
    for (const item of multiSelect) {
        initializeMultiSelect(item);
    }
}

const checkbox = document.querySelectorAll(".checkbox");
if (checkbox) {
    for (const item of checkbox) {
        initializeCheckbox(item);
    }
}

function initializeCheckbox(item) {
    item.addEventListener("click", function () {
        item.dataset.active = item.dataset.active === "false" ? true : false;
    });
}

function initializeMultiSelect(item) {
    if (typeof item === "string") {
        item = document.querySelectorAll(item);
        if (!item) {
            return;
        }
        for (const element of item) {
            initializeMultiSelect(element);
        }
        return;
    }
    const inputQuery = item.querySelector('input[name="query"]');
    const multiSelectOptions = item.querySelector(".options");
    const multiSelectResults = item.querySelector(".results");
    const multiSelectOptionsItem = multiSelectOptions.querySelectorAll(
        ".item:not(.option-preview)"
    );
    switch (item.dataset.type) {
        case "editable":
            const optionPreview = item.querySelector(".option-preview");
            const optionPreviewValue = optionPreview.querySelector(".value");
            inputQuery.oninput = function () {
                optionPreviewValue.textContent = inputQuery.value;
            };
            optionPreview.onclick = function () {
                const insertElement = document.createElement("div");
                const spanTextContent = document.createElement("span");
                const spanRemoveToggle = document.createElement("span");
                spanRemoveToggle.classList.add("remove");
                spanRemoveToggle.classList.add("icon-toggle");
                spanRemoveToggle.textContent = "x";
                spanRemoveToggle.onclick = function () {
                    event.target.closest(".item").remove();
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
            inputQuery.oninput = function () {
                for (const item of multiSelectOptionsItem) {
                    if (
                        !item
                            .querySelector("span")
                            .textContent.toLowerCase()
                            .includes(inputQuery.value.toLowerCase())
                    ) {
                        item.classList.add("hidden");
                    } else {
                        item.classList.remove("hidden");
                    }
                }
            };
            break;
    }
    const multiSelectItemRemove =
        multiSelectResults.querySelectorAll(".item .remove");
    for (const item of multiSelectItemRemove) {
        item.addEventListener("click", removeMultiSelectOption);
    }
    function removeMultiSelectOption() {
        const parentItem = event.target.closest(".item");
        const { uuid } = parentItem.dataset;
        const option = multiSelectOptions.querySelector(
            `.item[data-uuid="${uuid}"]`
        );
        option.classList.remove("disabled");
        option.addEventListener("click", handleOptionClick);
        parentItem.remove();
        updateUuid();
    }
    const multiSelectInputContainer = item.querySelector(".input");
    multiSelectInputContainer.scrollLeft =
        multiSelectInputContainer.getBoundingClientRect().width;
    const input = item.querySelector('input[name="query"]');
    const inputUuid = item.querySelector('input[type="hidden"]');
    input.addEventListener("focus", showMultiSelectOptions);
    for (const option of multiSelectOptionsItem) {
        option
            .querySelector(".name")
            .addEventListener("click", handleOptionClick);
    }
    function handleOptionClick() {
        const option = event.target.closest(".item");
        selectMultiSelectOption(option);
        hideMultiSelectOptions();
        option
            .querySelector(".name")
            .removeEventListener("click", handleOptionClick);
    }
    function showMultiSelectOptions() {
        multiSelectOptions.classList.remove("hidden");
    }

    function hideMultiSelectOptions() {
        multiSelectOptions.classList.add("hidden");
    }

    function selectMultiSelectOption(option) {
        const clone = option.cloneNode(true);
        clone.querySelector(".remove").classList.remove("hidden");
        clone
            .querySelector(".remove")
            .addEventListener("click", removeMultiSelectOption);
        option.classList.add("disabled");
        multiSelectResults.insertAdjacentElement("beforeend", clone);
        updateUuid();
    }

    function updateUuid() {
        const multiSelectResultItems =
            multiSelectResults.querySelectorAll(".item");
        inputUuid.value = "";
        const uuid = [];
        for (const item of multiSelectResultItems) {
            const identifier = item.dataset.resource
                ? `${item.dataset.uuid}:${item.dataset.resource}`
                : item.dataset.uuid;
            uuid.push(identifier);
        }
        inputUuid.value = uuid.join(",");
    }
}

const progressOverlay = document.querySelector("#overlay-progress");
function toggleProgressOverlay(visible) {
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

function updateProgress(progress) {
    const progressBar = progressOverlay.querySelector("progress");
    if (progress === 0) {
        delete progressBar.value;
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
    buttonAdd.addEventListener("click", function () {
        const clone = item.cloneNode(true);
        clone.classList.remove("placeholder");
        const buttonCloned = clone.querySelector(".button");
        buttonCloned.dataset.action = "delete";
        buttonCloned.addEventListener("click", function () {
            this.parentNode.remove();
        });
        buttonCloned.textContent = "Löschen";
        for (const input of item.querySelectorAll("input, select")) {
            clone.querySelector(
                `${input.tagName.toLowerCase()}[name=${input.getAttribute("name")}]`
            ).value = input.value;
            // input.value = "";
        }
        item.parentNode.insertBefore(clone, item);
    });
}

socket.on("@hubsome/client/refresh", function () {
    console.log("REFRESHED");
});

const navMainToggle = document.querySelector("#nav-main-toggle");
const sidebarMain = document.querySelector("#sidebar-main");
navMainToggle.onclick = function () {
    sidebarMain.classList.toggle("open");
};

function showFileInput(item) {
    const mediaUpload = item.closest(".media-upload");
    mediaUpload.querySelector("input[type=file]").click();
}

const sortable = document.querySelectorAll("[data-sortable]");
for (const sortableItem of sortable) {
    const dragItems = sortableItem.querySelectorAll("[draggable=true]");
    const dropZone = document.createElement("div");
    dropZone.classList.add("dropzone");
    let index = 0;
    for (const item of dragItems) {
        const dropZoneClone = dropZone.cloneNode(true);
        dropZoneClone.classList.add(index);

        /**
         * handling of drag/drop
         */

        item.addEventListener("dragstart", function (event) {
            for (const item of getDropzones()) {
                item.classList.add("dropable");
            }
            event.dataTransfer.clearData();
            event.dataTransfer.setData("text/plain", this)
        }.bind(index));
        item.addEventListener("dragend", function () {
            for (const item of getDropzones()) {
                item.classList.remove("dropable");
                item.classList.remove("hover");
            }
        })
        item.insertAdjacentElement("afterend", dropZoneClone);

        /**
         * handling of manual up/down toggles
         */

        const buttons = item.querySelectorAll("[data-action=move-up], [data-action=move-down]");
        for (const button of buttons) {
            button.addEventListener("click", function () {
                const dropzone = item.nextElementSibling;
                const { action } = button.dataset;
                const selector = action === "move-up" ? "previousElementSibling" : "nextElementSibling";
                if (!item[selector]) {
                    return
                }
                const target = action === "move-down" ? item[selector][selector][selector] : item[selector][selector]
                target.insertAdjacentElement(action === "move-down" ? "afterend" : "beforebegin", item)
                item.insertAdjacentElement("afterend", dropzone)
            })
        }

        index++;
    }

    for (const item of getDropzones()) {
        item.addEventListener("dragover", function (event) {
            event.preventDefault();
        });
        item.addEventListener("dragenter", function (event) {
            event.preventDefault();
            item.classList.add("hover")
        });
        item.addEventListener("dragleave", function (event) {
            event.preventDefault();
            item.classList.remove("hover")
        });
        item.addEventListener("drop", function (event) {
            event.preventDefault();
            const movedItem = dragItems[event.dataTransfer.getData("text/plain")];
            const movedItemDropzone = movedItem.nextElementSibling;
            event.target.insertAdjacentElement("afterend", movedItem);
            if (!movedItemDropzone.classList.contains("dropzone")) {
                return
            }
            movedItem.insertAdjacentElement("afterend", movedItemDropzone)
        });
    }

    /**
     * 
     * @returns {NodeListOf<Element>}
     */
    function getDropzones() {
        return sortableItem.querySelectorAll(".dropzone");
    }
}