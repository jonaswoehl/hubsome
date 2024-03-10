// site main search
const searchMain = document.querySelector("#search-main");
const toggleSearchMain = document.querySelector("#toggle-search-main");
document.addEventListener("keydown", function (event) {
    if ((event.metaKey || event.ctrlKey) && event.key === "f") {
        // prevent the default behaviour which would be the file save dialog
        event.preventDefault();
        toggleSearchMain.click();
        const input = searchMain.querySelector('input[type="text"]');
        input.focus();
        input.select();
    }
})

const toggleNavigationMain = document.querySelector("#toggle-navigation-main");
document.addEventListener("keydown", function (event) {
    if ((event.metaKey || event.ctrlKey) && event.key === "m") {
        // prevent the default behaviour which would be the file save dialog
        event.preventDefault();
        toggleNavigationMain.click();
    }
})

const toggleResourceCreate = document.querySelector(".toggle-resource-create");
document.addEventListener("keydown", function(event) {
    if ((event.metaKey || event.ctrlKey) && event.key === "n") {
        // prevent the default behaviour which would be the file save dialog
        event.preventDefault();
        toggleResourceCreate.click();
    }
})

const blurElements = document.querySelectorAll("body > :is(header, main, footer)");

function toggleBlurElements(visible) {
    for (const item of blurElements) {
        if (visible) {
            item.classList.remove("blur")
        }  else {
            item.classList.add("blur")
        }
    }
}

function toggleOverlay(overlay, visible) {
    if (typeof overlay === "string") {
        overlay = document.querySelector(overlay)
    }
    if (!overlay) {
        throw `invalid overlay element`
    }
    switch (visible) {
        case true:
            overlay.classList.remove("hidden");
            for (const item of blurElements) {
                item.classList.add("blur")
                item.addEventListener("transitionend", addClickListener)
                function addClickListener() {
                    item.addEventListener("click", handleBlurElementClick);
                    item.removeEventListener("transitionend", addClickListener)
                }
                function handleBlurElementClick() {
                    toggleOverlay(overlay, false);
                    for (const item of blurElements) {
                        item.removeEventListener("click", handleBlurElementClick)
                    }
                }
            }
            break;
        case false:
            overlay.classList.add("hidden");
            for (const item of blurElements) {
                item.classList.remove("blur")
            }
            break;
        default:
            overlay.classList.toggle("hidden");
            for (const item of blurElements) {
                item.classList.toggle("blur")
            }
            break;
    }
}

const statusOverlayDuration = 5000;
function displayStatusOverlay(overlay, message, visible) {
    if (typeof overlay === "string") {
        overlay = document.querySelector(overlay)
    }
    if (!overlay) {
        throw `invalid overlay element`
    }
    if (message) {
        const overlayMessage = overlay.querySelector("p");
        overlayMessage.textContent = message ?? "";
    }
    switch (visible) {
        case false:
            overlay.classList.add("hidden")
            break;
        default:
            overlay.classList.remove("hidden");
            window.setTimeout(function() {
                overlay.classList.add("hidden");
            }, statusOverlayDuration);
            break;
    }
}

function toggle(item) {
    const checkbox = item.querySelector('input[type="checkbox"]');
    switch (item.dataset.active) {
        case "true":
            item.dataset.active = "false";
            checkbox.checked = false;
            break;
        case "false":
            item.dataset.active = "true";
            checkbox.checked = true;
            break;
    }
}

function validateSlug() {
    if (/\s|\$/gm.test(event.key)) {
        replaceLetter("-");
    }
    if (event.key.length === 1 && /[A-Z]/gm.test(event.key)) {
        replaceLetter(event.key.toLowerCase());
    }
    function replaceLetter(replacement) {
        event.preventDefault();
        const start = event.target.selectionStart;
        const end = event.target.selectionEnd;
        event.target.value = event.target.value.slice(0, start) + replacement + event.target.value.slice(end);
    }
}

function updateSlugPreview(item) {
    if (/\s/gm.test(item.value)) {
        event.preventDefault();
        return
    }
    const slugPreview = item.parentNode.querySelector(".slug-preview .slug");
    slugPreview.textContent = item.value;
}


const multiSelect = document.querySelectorAll(".multi-select");
if (multiSelect) {
    for (const item of multiSelect) {
        initializeMultiSelect(item)
    }
}

function initializeMultiSelect(item) {
    if (typeof item === "string") {
        item = document.querySelectorAll(item)
        if (!item) {
            return
        }
        for (const element of item) {
            initializeMultiSelect(element)
        }
        return
    }
    const inputQuery = item.querySelector('input[name="query"]');
    const multiSelectOptions = item.querySelector(".options");
    const multiSelectOptionsItem = multiSelectOptions.querySelectorAll(".item");
    inputQuery.addEventListener("input", function() {
        for (const item of multiSelectOptionsItem) {
            if (!item.querySelector("span").textContent.toLowerCase().includes(inputQuery.value.toLowerCase())) {
                item.classList.add("hidden")
            } else {
                item.classList.remove("hidden")
            }
        }
    })
    const multiSelectResults = item.querySelector(".results");
    const multiSelectItemRemove = multiSelectResults.querySelectorAll(".item .remove");
    for (const item of multiSelectItemRemove) {
        item.addEventListener("click", removeMultiSelectOption);
    }
    function removeMultiSelectOption() {
        const parentItem = event.target.closest(".item");
        const { uuid } = parentItem.dataset;
        const option = multiSelectOptions.querySelector(`.item[data-uuid="${uuid}"]`);
        option.classList.remove("disabled");
        option.addEventListener("click", handleOptionClick)
        parentItem.remove();
        updateUuid();
    }
    const multiSelectInputContainer = item.querySelector(".input");
    multiSelectInputContainer.scrollLeft = multiSelectInputContainer.getBoundingClientRect().width;
    const input = item.querySelector('input[name="query"]');
    const inputUuid = item.querySelector('input[type="hidden"]');
    input.addEventListener("focus", showMultiSelectOptions);
    input.addEventListener("blur", hideMultiSelectOptions);
    for (const option of multiSelectOptionsItem) {
        option.addEventListener("click", handleOptionClick);
    }
    function handleOptionClick() {
        const option = event.target.closest(".item");
        selectMultiSelectOption(option);
        hideMultiSelectOptions();
        option.removeEventListener("click", handleOptionClick)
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
        clone.querySelector(".remove").addEventListener("click", removeMultiSelectOption)
        option.classList.add("disabled");
        multiSelectResults.insertAdjacentElement("beforeend", clone);
        updateUuid();
    }

    function updateUuid() {
        const multiSelectResultItems = multiSelectResults.querySelectorAll(".item");
        inputUuid.value = "";
        const uuid = [];
        for (const item of multiSelectResultItems) {
            const identifier = item.dataset.resource ? `${item.dataset.uuid}:${item.dataset.resource}` : item.dataset.uuid;
            uuid.push(identifier)
        }
        inputUuid.value = uuid.join(",")
    }
}

function toggleLoadingOverlay(visible) {
    const loadingOverlay = document.querySelector("#overlay-loading");
    toggleOverlay(loadingOverlay, visible)
}

const progressOverlay = document.querySelector("#overlay-progress");
function toggleProgressOverlay(visible) {
    toggleOverlay(progressOverlay, visible);
}

function updateProgress(progress) {
    const progressBar = progressOverlay.querySelector("progress");
    progressBar.value = progress;
}

const overlayClipboard = document.querySelector("#overlay-clipboard");
const clipboardValue = document.querySelector("#clipboard-value");

const clipBoardItem = document.querySelectorAll("[data-clipboard-value");
if (clipBoardItem) {
    for (const item of clipBoardItem) {
        item.addEventListener("click", async function() {
            try {
                await navigator.clipboard.writeText(item.dataset.clipboardValue);
                clipboardValue.textContent = item.dataset.clipboardValue;
                displayStatusOverlay(overlayClipboard)
            } catch(error) {
                console.log(`clipboard error: ${error}`)
            }
        })
    }
}


const placeholder = document.querySelectorAll(".placeholder");
for (const item of placeholder) {
    const buttonAdd = item.querySelector('[data-action="add"]');
    if (!buttonAdd) {
        continue
    }
    buttonAdd.addEventListener("click", function() {
        const clone = item.cloneNode(true);
        clone.classList.remove("placeholder");
        const buttonCloned = clone.querySelector(".button");
        buttonCloned.dataset.action = "delete";
        buttonCloned.addEventListener("click", function() {
            this.parentNode.remove()
        })
        buttonCloned.textContent = "Löschen";
        for (const input of item.querySelectorAll("input")) {
            input.value = "";
        }
        item.parentNode.insertBefore(clone, item);
    })
}

const buttonDelete = document.querySelectorAll('[data-action="delete"]');
for (const item of buttonDelete) {
    item.addEventListener("click", function() {
        this.parentNode.remove()
    })
}

const forms = document.querySelectorAll("form");
if (forms) {
    for (const form of forms) {
        const inputItem = form.querySelectorAll("input, select");
        for (const item of inputItem) {
            item.addEventListener("input", function() {
                this.closest("form").dataset.update = "true"
            })
        }
        for (const item of form) {
            const html = item.outerHTML;
            const resetButton = item.querySelector('.header [data-action="reset"]');
            if (!resetButton) {
                continue
            }
            resetButton.addEventListener("click", resetButtonListener);
        
            function resetButtonListener() {
                const newForm = document.createRange().createContextualFragment(html);
                for (const expand of newForm.querySelectorAll("details")) {
                    addExpandEventListener(expand)
                }
                item.replaceWith(newForm)
            }
        }
    }
}

const navigationGroup = document.querySelectorAll(".navigation-group");
for (const item of navigationGroup) {
    item.addEventListener("click", toggleNavigationGroup)
    
    function toggleNavigationGroup() {
        if (event.target.classList.contains("navigation-back-toggle")) {
            return
        }
        for (const item of navigationGroup) {
            if (item !== this) {
                item.classList.remove("visible")
            } else {
                item.classList.toggle("visible")
            }
        }
        this.parentNode.classList.add("visible")
    }
}

const navigationMain = document.querySelector("#navigation-main");
if (toggleNavigationMain) {
    toggleNavigationMain.addEventListener("click", function() {
        displayNavigationItem(navigationMain)
    })
}

if (toggleSearchMain) {
    toggleSearchMain.addEventListener("click", function() {
        displayNavigationItem(searchMain)
    })
}

function displayNavigationItem(item) {
    const headerContentItem = document.querySelectorAll("#header-content > *");
    for (const element of headerContentItem) {
        if (element !== item) {
            element.classList.remove("visible")
        } else {
            element.classList.toggle("visible")
        }
    }
}