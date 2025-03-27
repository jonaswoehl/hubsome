import { update } from "../../database/locale/data.js";
const database = {
    locale: {
        data: {
            update
        }
    }
};

import { rebuild } from "../../core/cache/session.js";
import { updateResource, buildLocaleCache } from "../../core/cache/core.js";
import { initialize } from "../../helper/localize.js";
const helper = {
    localize: {
        initialize
    }
};
const core = {
    cache: {
        core: {
            buildLocaleCache
        },
        session: {
            rebuild
        }
    }
};

/**
 *
 * @param {import("@hubsome/types").Locale} localeData
 * @returns {Promise<void>}
 */
export default async function (localeData) {
    try {
        if (Array.isArray(localeData)) {
            for (const item of localeData) {
                await database.locale.data.update(item);
                await updateResource("locale", item.uuid);
            }
        } else {
            await database.locale.data.update(localeData);
            await updateResource("locale", localeData.uuid);
        }
        await core.cache.core.buildLocaleCache();
        await core.cache.session.rebuild();
        await helper.localize.initialize();
    } catch (error) {
        throw error;
    }
}
