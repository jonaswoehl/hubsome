// an example into the json card of the own rules - the editor takes it from its input event, as if it were typed
document.querySelectorAll("[data-member-access-preset]").forEach(function (button) {
    button.addEventListener("click", function () {
        const content = document.querySelector<HTMLTextAreaElement>("#member-access-editor .editor-card[data-type=json] .content");
        if (!content) {
            return;
        }
        content.value = button.getAttribute("data-member-access-preset") ?? "";
        content.dispatchEvent(new Event("input", { bubbles: true }));
        content.scrollIntoView({ block: "center", behavior: "smooth" });
    });
});
