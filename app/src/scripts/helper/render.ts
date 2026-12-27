import type { HelperScope } from "@types";
import type { HelperOptions } from "@types";

export const scope: HelperScope = "shared";

export default function (
    this: any,
    html: string,
    options: HelperOptions
): string {
    if (!html) {
        return "";
    }
    const template = options.data.engine.instance.compileTemplate(html);
    const renderOptions = options.data.engine.instance.getRenderOptions(
        null,
        "string"
    );
    renderOptions.data.context = this;
    // a part of the page it is called in - which gets the css of the partials it shows
    renderOptions.data.engine = options.data.engine;
    const rendered = options.data.engine.instance.renderTemplate(
        template,
        options.hash.context
            ? options.hash.merge_context
                ? { ...options.data.root, ...options.hash.context }
                : options.hash.context
            : options.data.root,
        renderOptions
    );
    return rendered;
}
