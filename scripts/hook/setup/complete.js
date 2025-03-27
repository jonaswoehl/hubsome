import { getAvailable } from "../../database/setting/core/language.js";
import { get } from "../../database/user/all.js";
import { getDefault } from "../../database/mailbox/data.js";
import { getRoot } from "../../database/setting/core/link.js";
import { updateSetupComplete } from "../../database/setting/core/status.js";
const database = {
    mailbox: {
        data: {
            getDefault
        }
    },
    user: {
        all: {
            get
        }
    },
    setting: {
        core: {
            language: {
                getAvailable
            },
            link: {
                getRoot
            },
            status: {
                updateSetupComplete
            }
        }
    }
};

import { initializeResource } from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
};

/**
 * checks if all required app setup steps are completed
 * @returns {Promise<boolean>} wether or not the whole setup process is completed
 */
export default async function () {
    try {
        const userExists = await database.user.all.get();
        if (!userExists) {
            throw "no user defined";
        }
        const mailboxDefaultExists = await database.mailbox.data.getDefault();
        if (!mailboxDefaultExists) {
            throw "no default mailbox defined";
        }
        const languageDefaultExists =
            await database.setting.core.language.getAvailable();
        if (!languageDefaultExists) {
            throw "no default language defined";
        }
        const linkRootDataExists = await database.setting.core.link.getRoot();
        if (!linkRootDataExists.name || !linkRootDataExists.url) {
            throw "invalid root data";
        }
        await database.setting.core.status.updateSetupComplete(true);
        await initializeResource("setting");
        await core.cache.session.rebuild();
        return true;
    } catch (error) {
        await database.setting.core.status.updateSetupComplete(false);
        await initializeResource("setting");
        await core.cache.session.rebuild();
        throw error;
    }
}
