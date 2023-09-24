import { update } from "../../database/locale/data.js";
const database = {
    locale: {
        data: {
            update
        }
    }
}

import { rebuild } from "../../core/cache/session.js";
import { initializeDatabaseLocale } from "../../core/cache/core.js";
import { initialize } from "../../helper/localize.js";
const helper = {
    localize: {
        initialize
    }
}
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}

export default async function (localeData) {
    try {
        if (Array.isArray(localeData)) {
            for (const item of localeData) {
                await database.locale.data.update(item);
            }
        } else {
            await database.locale.data.update(localeData);
        }
        await initializeDatabaseLocale();
        await core.cache.session.rebuild();
        await helper.localize.initialize();
        return true
    } catch(error) {
        throw error
    }
}