// the variants can only be chosen for an item that has some
document.addEventListener("input", function(event) {
    if (event.target instanceof HTMLInputElement && event.target.matches("#article-update input[type=checkbox][name=version]")) {
        document.querySelector("#article-select-container")?.classList.toggle("disabled", !event.target.checked);
    }
});
