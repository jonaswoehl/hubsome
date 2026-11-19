import type { Setting, SettingThemeView } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

/**
 * checks if all required app setup steps are completed - and marks the setup complete once they are.
 *
 * a completed setup stays completed: an error later on (the database, a second default mailbox, a user removed)
 * must not open it again, as an open setup lets every visitor create a user
 */
export default async function (): Promise<boolean> {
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
    await core.cache.core.initializeResource("setting");
    await core.cache.session.rebuild();
    return true;
}
