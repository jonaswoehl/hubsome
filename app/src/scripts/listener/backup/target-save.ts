import type { BackupTarget, Context, ListenerTarget, ResourceUUID, Setting } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { targetSecret } from "@src/scripts/backup/storage/index.js";
import { getTargetValues } from "../shared.js";
import { runWithStatus } from "./shared.js";

/**
 * a target of the backups: `option-uuid` changes one, without it a new one of `option-type` is added. a secret that is
 * left empty stays as it is stored, `<secret>_remove` takes it out
 */
export default async function (target: ListenerTarget[], options: { uuid?: ResourceUUID; type: BackupTarget["type"] }, utility: Context) {
    const { hook, session, locale } = utility;
    const { name, active, keep, ...value } = getTargetValues(target);
    await runWithStatus(utility, async function () {
        const { target: all } = core.cache.core.get<Setting>("setting").core.backup;
        const secret = targetSecret[options.type] ?? [];
        const config = Object.fromEntries(Object.entries(value).filter(([key, item]) => !key.endsWith("_remove") && !(secret.includes(key) && !item)));
        // `<secret>_remove` takes a stored one out - an empty text does that in the hook
        for (const key of secret) {
            if (value[`${key}_remove`] === true) {
                config[key] = "";
            }
        }
        const current = all.find(item => item.uuid === options.uuid);
        const entry = { ...(options.uuid ? { uuid: options.uuid } : {}), type: options.type, name, active: active !== false, keep, config: { ...current?.config, ...config } };
        await hook["setting/core/update-backup"]({
            target: current ? all.map(item => (item.uuid === options.uuid ? entry : item)) : [...all, entry]
        }, session.getIssuer().uuid);
        return locale.translate("The target was saved.");
    }, "Error while saving the target: {error}");
}
