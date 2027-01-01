// all listeners are delegated and look the list up at the time of the event: a refresh (client.refresh) replaces
// the list in main, a reference taken at load would point to the old one. the buttons to create (header and empty
// state) open their overlay by data-overlay, import, export and delete by popovertarget
(function() {
    const checkboxSelector = ".item input[type=checkbox][name=select]";

    // writes the uuids of all checked items into the hidden export input and updates the counter - without a
    // selection the export says that all items are exported
    function updateListSelect() {
        const resourceList = document.querySelector(".resource-list");
        const selectedItems = resourceList ? resourceList.querySelectorAll<HTMLElement>(".item:has(input[type=checkbox][name=select]:checked)") : [];
        const inputListSelect = document.querySelector<HTMLInputElement>("input[name=resource-list-select]");
        const exportAmount = document.querySelector("#export-amount");
        const exportSummaryNone = document.querySelector<HTMLElement>(".overlay-export .export-summary-none");
        const exportSummarySelected = document.querySelector<HTMLElement>(".overlay-export .export-summary-selected");
        if (inputListSelect) {
            inputListSelect.value = [...selectedItems].map(function(item) {
                return item.dataset.uuid
            }).join(",");
        }
        if (exportAmount) {
            exportAmount.textContent = String(selectedItems.length);
        }
        if (exportSummaryNone && exportSummarySelected) {
            exportSummaryNone.hidden = selectedItems.length > 0;
            exportSummarySelected.hidden = selectedItems.length === 0;
        }
    }

    // ctrl/cmd + a enables the select mode and checks all items, inside input fields the native text selection is kept
    document.addEventListener("keydown", function(event) {
        if (!(event.target instanceof Element) || event.target.closest("input, textarea, select, [contenteditable]:not([contenteditable=false])")) {
            return;
        }
        const resourceList = document.querySelector(".resource-list");
        if (resourceList && (event.metaKey || event.ctrlKey) && event.key === "a") {
            event.preventDefault();
            resourceList.classList.add("select");
            for (const checkbox of resourceList.querySelectorAll<HTMLInputElement>(checkboxSelector)) {
                checkbox.checked = true;
            }
            updateListSelect();
        }
    });

    document.addEventListener("click", function(event) {
        if (!(event.target instanceof Element)) {
            return;
        }
        const invert = event.target.closest(".overlay-export button[data-action=invert]");
        if (invert) {
            for (const checkbox of invert.closest(".overlay-export")!.querySelectorAll<HTMLInputElement>(".properties input[type=checkbox]")) {
                checkbox.checked = !checkbox.checked;
            }
            return;
        }
        // in select mode a click on the item toggles its checkbox instead of opening the item
        const item = event.target.closest(".resource-list.select .item");
        if (!item) {
            return;
        }
        // a click on the checkbox itself is handled natively, a button or another link of the row does its own thing,
        // and the confirmation to delete (a popover within the row) is no click on the row
        if (event.target.matches(checkboxSelector) || event.target.closest("button, input, select, a:not(.item-link), [popover]")) {
            return;
        }
        event.preventDefault();
        const checkbox = item.querySelector<HTMLInputElement>(checkboxSelector);
        if (checkbox) {
            checkbox.checked = !checkbox.checked;
            updateListSelect();
        }
    });

    document.addEventListener("change", function(event) {
        if (event.target instanceof Element && event.target.matches(".resource-list " + checkboxSelector)) {
            updateListSelect();
        }
    });

    // a refresh renders the list without a selection, so the counter of the export starts over
    function registerRefresh() {
        window.hubsome?.on("refresh", updateListSelect);
    }
    if (window.hubsome) {
        registerRefresh();
    } else {
        document.addEventListener("DOMContentLoaded", registerRefresh, { once: true });
    }

    updateListSelect();
})();
