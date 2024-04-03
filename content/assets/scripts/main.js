const blurElements = [
    document.querySelector("body > header"),
    document.querySelector("body > main")
]

const navigationMain = document.querySelector("#navigation-main");
const navigationMainGroup = navigationMain.querySelectorAll(".group");
const navigationMainBackToggle = navigationMain.querySelector(".toggle-back");
for (const item of navigationMainGroup) {
    item.addEventListener("click", function() {
        navigationMain.style.transform = "translateX(-100%)";
        for (const groupItem of navigationMainGroup) {
            groupItem.classList.remove("open")
            if (item === groupItem) {
                item.classList.add("open")
            }
        }
    })
}

navigationMainBackToggle.addEventListener("click", function() {
    navigationMain.style.transform = "translateX(0)";
    for (const item of navigationMainGroup) {
        item.classList.remove("open")
    }
})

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

initializeContentSlider();

function initializeContentSlider(parent) {
    if (!parent) {
        parent = document
    }
    const contentSlider = parent.querySelectorAll(".content-slider");
    for (const item of contentSlider) {
        const navigation = item.querySelector(":scope > nav");
        const navigationItem = navigation.querySelectorAll(":scope > *");
        [...navigationItem].at(0).classList.add("active")
        const content = item.querySelector(":scope > div");
        const indicator = document.createElement("div");
        indicator.classList.add("indicator");
        navigation.appendChild(indicator);
        let iteration = 0;
        for (const item2 of navigationItem) {
            item2.addEventListener("click", function() {
                content.style.transform = `translateX(-${this * 100}%)`;
                indicator.style.width = `${item2.offsetWidth}px`;
                indicator.style.left = `${item2.offsetLeft}px`;
                for (const item of navigationItem) {
                    item.classList.remove("active");
                    if (item === item2) {
                        item.classList.add("active")
                    }
                }
            }.bind(iteration));
            iteration++;
        }
    }
}

const siteHeader = document.querySelector("body > header");
const headerToggle = siteHeader.querySelector("#header-toggle");
headerToggle.addEventListener("click", function() {
    siteHeader.classList.toggle("open")
});
const siteMain = document.querySelector("body > main");
const mainAside = siteMain.querySelector(":scope > form > aside");
const mainAsideToggle = siteMain.querySelector("#aside-toggle");
mainAsideToggle.addEventListener("click", function() {
    mainAside.classList.toggle("open")
})

const overlaySessionUser = document.querySelector("#overlay-session-user");
const toggleSessionUser = document.querySelector("#toggle-session-user");
toggleSessionUser.addEventListener("click", function() {
    toggleOverlay(overlaySessionUser)
})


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

const overlayClipboard = document.querySelector("#overlay-clipboard");
const clipboardValue = overlayClipboard.querySelector(".value");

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

function toggleLoadingOverlay(visible) {
    const loadingOverlay = document.querySelector("#overlay-loading");
    toggleOverlay(loadingOverlay, visible)
}

// site main search
const searchMain = document.querySelector("#search-main");
const toggleSearchMain = document.querySelector("#toggle-search-main");
document.addEventListener("keydown", function (event) {
    if ((event.metaKey || event.ctrlKey) && event.key === "f") {
        // prevent the default behaviour which would be the file save dialog
        event.preventDefault();
        toggleSearchMain.click();
    }
});

const toggleResourceCreate = document.querySelector(".toggle-resource-create");
if (toggleResourceCreate) {
    document.addEventListener("keydown", function(event) {
        if ((event.metaKey || event.ctrlKey) && event.key === "n") {
            // prevent the default behaviour which would be the file save dialog
            event.preventDefault();
            toggleResourceCreate.click();
        }
    })
}

const toggleResourceUpdate = document.querySelector(".toggle-resource-update");
if (toggleResourceUpdate) {
    document.addEventListener("keydown", function(event) {
        if ((event.metaKey || event.ctrlKey) && event.key === "s") {
            // prevent the default behaviour which would be the file save dialog
            event.preventDefault();
            toggleResourceUpdate.click();
        }
    })
}

toggleSearchMain.addEventListener("click", function() {
    toggleOverlay(searchMain, true);
    setTimeout(function() {
        const input = searchMain.querySelector("input[name=query]");
        input.focus();
        input.select();
    }, 100)
})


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



const progressOverlay = document.querySelector("#overlay-progress");
function toggleProgressOverlay(visible) {
    toggleOverlay(progressOverlay, visible);
}

function updateProgress(progress) {
    const progressBar = progressOverlay.querySelector("progress");
    progressBar.value = progress;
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
        for (const input of item.querySelectorAll("input, select")) {
            clone.querySelector(`${input.tagName.toLowerCase()}[name=${input.getAttribute("name")}]`).value = input.value;
            // input.value = "";
        }
        item.parentNode.insertBefore(clone, item);
    })
}

socket.on("_core/client/refresh", function() {
    console.log(arguments)
})