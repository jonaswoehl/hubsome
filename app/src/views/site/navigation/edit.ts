// the title of a section is only editable if the section has subsections - delegated, so it applies to the sections added
// later (placeholder) as well
document.addEventListener("change", (event) => {
    const toggle = event.target;
    if (!(toggle instanceof HTMLInputElement) || !toggle.matches(".section input[type=checkbox][name$=_subdivided]")) {
        return;
    }
    toggle.closest(".section")?.querySelector("input[name$=_title]")?.toggleAttribute("disabled", !toggle.checked);
});
