// delegated, as the form with the resources only comes once a backup was read
document.addEventListener("click", function(event) {
    if (!(event.target instanceof Element)) {
        return;
    }
    if (event.target.closest("#toggle-backup-restore")) {
        window.toggleOverlay("#overlay-backup-restore", true);
        return;
    }
    if (event.target.closest("#backup-select-all-resources")) {
        for (const item of document.querySelectorAll<HTMLInputElement>("#backup-restore input[type=checkbox]")) {
            item.click();
        }
    }
});
