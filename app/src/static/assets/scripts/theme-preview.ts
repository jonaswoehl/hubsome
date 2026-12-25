/**
 * the preview of the options of the theme (setting/theme): the website in an iframe next to the form (see
 * site-preview). every change is kept on the server for this session by the listener setting/theme/preview-config,
 * which then calls `window.updateThemePreview` - the page is loaded again with the parameter that asks for these
 * values. nothing is saved
 */
import { createSitePreview } from "./site-preview.js";

export function initializeThemePreview() {
    const preview = createSitePreview({
        selector: "iframe[data-theme-preview]",
        queryName: "@hubsome-theme-preview"
    });
    window.updateThemePreview = () => preview.update();
    // discarding the changes fires no `input` - the listener is told once the fields have their values back. the event
    // does not bubble, so the form does not count as changed again
    document.addEventListener("reset", event => {
        const option = (event.target as Element).querySelector("[data-theme-option-list]");
        if (option) {
            window.setTimeout(() => option.dispatchEvent(new Event("input")));
        }
    });
}
