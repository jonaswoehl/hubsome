import type { Context, ListenerTarget } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";

import { readTargetText } from "../shared.js";
import { runSetupStep } from "./shared.js";

/** the language the content is created in - translations are added later */
export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { hook, locale } = utility;
    await runSetupStep("language", utility, async () => {
        const countryUuid = readTargetText(target, "country_uuid");
        if (!countryUuid) {
            throw locale.translate("Choose a language.");
        }
        // a default language is set before the setup - the step only counts once it was saved here. noted before
        // the update of the language, which loads the settings into the cache anew
        await database.setting.core.status.updateSetupConfirmed("language", true);
        await hook["setting/core/update-language"]({
            available: [countryUuid],
            method: "parameter"
        });
    }, (error) => typeof error === "string" ? error : null);
}
