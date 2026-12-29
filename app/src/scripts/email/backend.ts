import type { BackendLocale } from "@src/scripts/locale/backend.js";

import fs from "fs";
import path from "path";

import * as config from "@src/config.js";
import core from "@src/scripts/core/index.js";
import { withBackendMailLocale } from "@src/scripts/email/shared.js";

/**
 * the html of a mail to a user of the backend, in their language. a theme may bring a view of its own
 * (`views/email/<name>.hbs`), which is put into its layout `email` - else it is the view of hubsome. both are rendered
 * by the engine of the backend, so the terms of the backend are translated and the partials of the theme are missing.
 * a view of the theme that fails is replaced by the one of hubsome: nobody may be locked out of the backend by it
 */
export async function renderBackendMail(
    name: "signin" | "password-reset",
    context: Record<string, any>,
    locale: BackendLocale
): Promise<string> {
    const contextLocale = withBackendMailLocale(context, locale);
    const theme = core.cache.theme.get("data");
    const view = theme ? path.join(theme.file.path_absolute, "views/email", `${name}.hbs`) : null;
    if (theme && view && fs.existsSync(view)) {
        try {
            return await core.engine.backend.renderViewFromFile(view, {
                ...contextLocale,
                layout: core.cache.theme.get("layout")?.includes("email")
                    ? path.join(theme.file.path_absolute, "views/layouts/email")
                    : false
            });
        } catch (error) {
            console.warn(`can not render the mail ${name} of the theme, the one of hubsome is sent: ${error}`);
        }
    }
    return await core.engine.backend.renderViewFromFile(path.join(config.app.root, "views/email", `${name}.hbs`), contextLocale);
}
