// the toggles in the head of an area switch a column for all of its resources
(function() {
    function getColumn(toggle: HTMLInputElement): HTMLInputElement[] {
        const column: HTMLInputElement[] = [];
        let row = toggle.closest("tr")?.nextElementSibling;
        while (row && !row.matches(".group")) {
            column.push(...row.querySelectorAll<HTMLInputElement>(`input[type=checkbox][name^="${toggle.dataset.permissionAll}"]`));
            row = row.nextElementSibling;
        }
        return column;
    }

    // on if all of the column is, in between if only a part is - hidden if no resource of the area offers the action
    function updateAll() {
        for (const toggle of document.querySelectorAll<HTMLInputElement>("[data-permission-all]")) {
            const column = getColumn(toggle);
            const count = column.filter(item => item.checked).length;
            toggle.hidden = column.length === 0;
            toggle.checked = count > 0 && count === column.length;
            toggle.indeterminate = count > 0 && count < column.length;
        }
    }

    document.addEventListener("change", function(event) {
        if (!(event.target instanceof HTMLInputElement) || !event.target.closest(".data-table")) {
            return;
        }
        if (event.target.matches("[data-permission-all]")) {
            for (const item of getColumn(event.target)) {
                item.checked = event.target.checked;
            }
        }
        updateAll();
    });

    updateAll();
    window.addEventListener("load", function() {
        window.hubsome?.on("render", updateAll);
    });
})();
