import type { Context, ListenerTarget } from "@src/types/index.js";

import { registerThemes } from "@src/scripts/theme/initialize.js";

/**
 * registers every theme of the content/themes directory that is not registered yet - like `npm run theme:initialize`
 */
export default async function (target: ListenerTarget, options: Record<string, any>, utility: Context) {
    const { client, session, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: createdBy } = session.getIssuer();
        const { registered } = await registerThemes({ created_by: createdBy });
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            registered.length
                ? locale.translate("Themes initialized: {names}", { names: registered.join(", ") })
                : locale.translate("Every theme of the folder is initialized already.")
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while initializing the themes: {error}", { error })
        );
    }
}
