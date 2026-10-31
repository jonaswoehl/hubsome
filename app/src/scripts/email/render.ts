import type { Template } from "@types";

import { applyTemplateCss } from "@src/scripts/email/shared.js";
import core from "@src/scripts/core/index.js";

/**
 * renders an email template of the kind `email` (type `view`) by its code
 */
export default async function (
    code: Template["code"],
    context: Record<string, any>
): Promise<string> {
    const template = core.cache.core
        .get<Template>("template")
        ?.find(function (item) {
            return item.type === "view" && item.kind === "email" && item.code === code;
        });
    if (!template?.html) {
        throw `can not find view template for email ${code}`;
    }
    const rendered = await core.engine.frontend.renderString(template.html, {
        ...context,
        // a mail is rendered on its own - no layout of a page around it, no callbacks to a client
        layout: false,
        prevent_callback: true
    });
    return template.css
        ? await applyTemplateCss(rendered, template.css, template.inline_css)
        : rendered;
}
