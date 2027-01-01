(function () {
    const list = document.querySelector(".policy-list");
    if (!list) {
        return;
    }
    const placeholder = list.querySelector<HTMLElement>(".policy-item.placeholder");
    const filterOf = (row: Element) => row.querySelector<HTMLSelectElement>('select[name^="filter_"]')!;

    // a policy holds one list of entries per resource (see hook policy/update) - so every resource has one row:
    // the resources of the other rows can not be chosen, the row of a new rule takes a free one and is hidden
    // once every resource has its row
    function syncResources() {
        const rows = [...list!.querySelectorAll(".policy-item")];
        const used = new Set(rows.filter((row) => row !== placeholder).map((row) => filterOf(row).value));
        for (const row of rows) {
            const select = filterOf(row);
            for (const option of select.options) {
                option.disabled = option.value !== select.value && used.has(option.value);
            }
        }
        if (!placeholder) {
            return;
        }
        const select = filterOf(placeholder);
        const free = [...select.options].find((option) => !used.has(option.value));
        placeholder.hidden = !free;
        if (free && used.has(select.value)) {
            select.value = free.value;
            select.dispatchEvent(new Event("change", { bubbles: true }));
        }
    }

    // another resource of a row: its selection belongs to the old one - the multi select is replaced by an empty
    // one with the entries of the new resource
    list.addEventListener("change", function (event) {
        const select = event.target instanceof Element ? event.target.closest<HTMLSelectElement>('select[name^="filter_"]') : null;
        const row = select?.closest(".policy-item");
        const template = select ? document.querySelector<HTMLTemplateElement>(`template[data-policy-option="${select.value}"]`) : null;
        const multiSelect = row?.querySelector(".multi-select");
        if (!select || !template || !multiSelect) {
            return;
        }
        const replacement = template.content.firstElementChild!.cloneNode(true) as HTMLDivElement;
        replacement.querySelector<HTMLInputElement>('input[type="hidden"]')!.name = `resource_${select.name.slice("filter_".length)}`;
        multiSelect.replaceWith(replacement);
        window.initializeMultiSelect?.(replacement);
        if (row !== placeholder) {
            select.closest("form")?.setAttribute("data-update", "true");
        }
        syncResources();
    });

    // a new row is a copy of the placeholder, with its names - they are made unique,
    // as the rows are told apart by the end of their names (listener policy/update). a row added or deleted
    // frees or takes a resource
    let count = 0;
    new MutationObserver(function (mutations) {
        for (const mutation of mutations) {
            for (const node of mutation.addedNodes) {
                if (!(node instanceof HTMLElement) || !node.matches(".policy-item:not(.placeholder)") || node.dataset.uuid !== "placeholder") {
                    continue;
                }
                // the switch of the placeholder is reset for the next row, like its entries
                const inverse = placeholder?.querySelector<HTMLInputElement>('input[name="inverse_placeholder"]');
                if (inverse) {
                    inverse.checked = false;
                }
                const key = `new${++count}`;
                node.dataset.uuid = key;
                for (const field of node.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[name$="_placeholder"]')) {
                    field.name = field.name.replace(/_placeholder$/, `_${key}`);
                }
            }
        }
        syncResources();
    }).observe(list, { childList: true });

    // after the script of the backend, which makes the multi selects usable (window.initializeMultiSelect)
    window.addEventListener("load", syncResources);
})();
