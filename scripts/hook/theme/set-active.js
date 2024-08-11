import { setActive } from "../../database/theme/data.js";
import { setActive as setAllActive } from "../../database/theme/all.js";
import { initializeDatabaseTheme } from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
import { initializeFrontend } from "../../core/engine/index.js";

import { initializeConfig, initializeExtensionConfig, initializeExtensionToDatabase } from "../../theme/active.js";

const theme = {
    active: {
        initializeConfig,
        initializeExtensionConfig,
        initializeExtensionToDatabase
    }
}

import { initialize } from "../../core/cache/theme.js";
const core = {
    cache: {
        core: {
            initializeDatabaseTheme
        },
        session: {
            rebuild
        },
        theme: {
            initialize
        }
    },
    engine: {
        initializeFrontend
    }
}

const database = {
    theme: {
        all: {
            setActive: setAllActive
        },
        data: {
            setActive
        }
    }
}

export default async function (themeUuid) {
    try {
        await database.theme.all.setActive(false);
        await database.theme.data.setActive(themeUuid, true);
        await core.cache.core.initializeDatabaseTheme();
        await theme.active.initializeConfig();
        await theme.active.initializeExtensionConfig();
        await theme.active.initializeExtensionToDatabase();
        await core.cache.theme.initialize();
        core.engine.initializeFrontend();
        await core.cache.session.rebuild();
        return true
    } catch(error) {
        throw error
    }
}