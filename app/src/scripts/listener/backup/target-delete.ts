import type { Context, ListenerTarget, ResourceUUID, Setting } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { runWithStatus } from "../shared.js";

/**
 * takes a target out of the plan - the backups that are there stay
 */
export default async function (target: ListenerTarget[], options: { uuid: ResourceUUID }, utility: Context) {
    const { hook, session, locale } = utility;
    await runWithStatus(utility, async function () {
        await hook["setting/core/update-backup"]({
            target: core.cache.core.get<Setting>("setting").core.backup.target?.filter(item => item.uuid !== options.uuid) ?? null
        }, session.getIssuer().uuid);
        return locale.translate("The target was removed. The backups there stay.");
    }, "Error while removing the target: {error}");
}
