// the toggle above the purposes and the one above the capabilities switch all of their list
(function() {
    function getItem(list: Element): HTMLInputElement[] {
        return [...list.querySelectorAll<HTMLInputElement>("input[name]")];
    }

    // on if all of the list are, in between if only a part is
    function updateAll() {
        for (const toggle of document.querySelectorAll<HTMLInputElement>(".ai-toggle-all")) {
            const item = getItem(toggle.parentElement!);
            const count = item.filter(({ checked }) => checked).length;
            toggle.checked = count > 0 && count === item.length;
            toggle.indeterminate = count > 0 && count < item.length;
        }
    }

    document.addEventListener("change", function(event) {
        if (!(event.target instanceof HTMLInputElement)) {
            return;
        }
        if (event.target.matches(".ai-toggle-all")) {
            for (const item of getItem(event.target.parentElement!)) {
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
