import express from "express";

import { setActive } from "../../database/theme/data.js";
import { setActive as setAllActive } from "../../database/theme/all.js";
import { initializeResource } from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
import { initializeFrontend } from "../../core/engine/index.js";

import {
    initializeConfig,
    initializeExtensionConfig,
    initializeExtensionToDatabase
} from "../../theme/active.js";

const theme = {
    active: {
        initializeConfig,
        initializeExtensionConfig,
        initializeExtensionToDatabase
    }
};

import { initialize, get } from "../../core/cache/theme.js";
const core = {
    cache: {
        session: {
            rebuild
        },
        theme: {
            initialize,
            get
        }
    },
    engine: {
        initializeFrontend
    }
};

const database = {
    theme: {
        all: {
            setActive: setAllActive
        },
        data: {
            setActive
        }
    }
};

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} themeUuid
 * @returns {Promise<void>}
 */
export default async function (themeUuid) {
    try {
        await database.theme.all.setActive(false);
        await database.theme.data.setActive(themeUuid, true);
        await initializeResource("theme");
        await theme.active.initializeConfig();
        await theme.active.initializeExtensionConfig();
        await theme.active.initializeExtensionToDatabase();
        await core.cache.theme.initialize();
        core.engine.initializeFrontend();
        await core.cache.session.rebuild();
        const { app } = await import("../../../index.js");
        app.use("/assets", express.static(`content/themes/${core.cache.theme.get("data").name}`));
    } catch (error) {
        throw error;
    }
}
