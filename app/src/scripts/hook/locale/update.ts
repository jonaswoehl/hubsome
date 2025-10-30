import type { LocaleUpdateData } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

import { initialize } from "../../helper/localize.js";
const helper = {
    localize: {
        initialize
    }
};

export default async function (localeData: LocaleUpdateData | LocaleUpdateData[]): Promise<void> {
    if (Array.isArray(localeData)) {
        for (const item of localeData) {
            await database.locale.data.update(item);
            await core.cache.core.updateResource("locale", item.uuid);
        }
    } else {
        await database.locale.data.update(localeData);
        await core.cache.core.updateResource("locale", localeData.uuid);
    }
    await core.cache.core.buildLocaleCache();
    await core.cache.session.rebuild();
    await helper.localize.initialize();
}
