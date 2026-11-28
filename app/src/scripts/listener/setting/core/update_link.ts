import type { Context, ListenerTarget, Setting } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import { validate as validateSlug } from "@src/scripts/shared/slug.js";

export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { client, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const linkData = new database.setting.core.link.Init();
        const name = getValueFromTarget<string>("root_name", target, "string");
        if (!name) {
            throw "an instance name must be defined"
        }
        const url = getValueFromTarget<string>("root_url", target, "string");
        if (!url) {
            throw "an instance url must be defined"
        }
        const backendNamepsace = getValueFromTarget<string>("backend_namespace", target, "string");
        if (!backendNamepsace) {
            throw "a backend namespace must be defined"
        }
        const namespaceCurrent = core.cache.core.get<Setting>("setting").core.link.backend.namespace;
        try {
            validateSlug(backendNamepsace, ["@hubsome", namespaceCurrent]);
        } catch (error) {
            throw `invalid backend namespace '${backendNamepsace}': ${error}`;
        }
        linkData.root.name = name;
        linkData.root.url = url;
        linkData.backend.namespace = backendNamepsace;
        await hook["setting/core/update-link"](linkData);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Settings updated successfully.")
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while updating the settings: {error}", { error })
        );
    }
}
