// the rows of the permissions follow the components chosen - the multi select writes them into its hidden input
// without an event, so it is its list that is observed
(function() {
    function update() {
        const input = document.querySelector<HTMLInputElement>("input[type=hidden][name=component]");
        const chosen = (input?.value ?? "").split(",");
        for (const row of document.querySelectorAll<HTMLElement>("#role-permission [data-component]")) {
            row.hidden = !chosen.includes(row.dataset.component!);
        }
        const empty = !document.querySelector("#role-permission [data-component]:not([hidden])");
        for (const [selector, hidden] of [[".permission-all", empty], [".permission-empty", !empty]] as const) {
            document.querySelector(`#role-permission ${selector}`)?.toggleAttribute("hidden", hidden);
        }
        updateAll();
        updateAdministrator();
    }

    // the permissions do not restrict an administrator - inert instead of disabled, so they are saved as they are
    function updateAdministrator() {
        const administrator = document.querySelector<HTMLInputElement>("input[name=administrator]")?.checked === true;
        document.querySelector("#role-permission .table-scroll")?.toggleAttribute("inert", administrator);
        document.querySelector("#role-permission .permission-administrator")?.toggleAttribute("hidden", !administrator);
    }

    function getColumn(action: string): HTMLInputElement[] {
        return [...document.querySelectorAll<HTMLInputElement>(`#role-permission [data-component]:not([hidden]) input[name$=":${action}"]`)];
    }

    // the toggle of a column: on if all of it is, in between if only a part is
    function updateAll() {
        for (const toggle of document.querySelectorAll<HTMLInputElement>("#role-permission [data-permission-all]")) {
            const column = getColumn(toggle.dataset.permissionAll!);
            const count = column.filter(item => item.checked).length;
            toggle.checked = count > 0 && count === column.length;
            toggle.indeterminate = count > 0 && count < column.length;
        }
    }

    document.addEventListener("change", function(event) {
        if (!(event.target instanceof HTMLElement)) {
            return;
        }
        if (event.target.matches("input[name=administrator]")) {
            updateAdministrator();
            return;
        }
        if (!event.target.closest("#role-permission")) {
            return;
        }
        const action = event.target.dataset.permissionAll;
        if (action && event.target instanceof HTMLInputElement) {
            for (const item of getColumn(action)) {
                item.checked = event.target.checked;
            }
        }
        updateAll();
    });

    function initialize() {
        const result = document.querySelector("input[type=hidden][name=component]")?.closest(".multi-select")?.querySelector<HTMLElement>(".results");
        if (result && !result.dataset.permissionObserved) {
            result.dataset.permissionObserved = "true";
            new MutationObserver(update).observe(result, { childList: true });
        }
        update();
    }

    initialize();
    window.addEventListener("load", function() {
        window.hubsome?.on("render", initialize);
    });
})();
