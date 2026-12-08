import type { Setting, SettingThemeConsent } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

/**
 * the settings of the cookie banner hubsome generates - the values given replace those stored, the others are kept. the
 * banner of the next page follows them, see `theme/consent`
 */
export default async function (data: Partial<SettingThemeConsent>): Promise<SettingThemeConsent> {
    const current = await database.setting.theme.consent.get();
    const updated: SettingThemeConsent = {
        ...current,
        // checked by the update
        ...(data.banner !== undefined ? { banner: data.banner } : {}),
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.privacy_url !== undefined ? { privacy_url: data.privacy_url } : {})
    };
    await database.setting.theme.consent.update(updated);
    await core.cache.core.initializeResource("setting");
    await core.cache.session.rebuild();
    return core.cache.core.get<Setting>("setting").theme.consent;
}
