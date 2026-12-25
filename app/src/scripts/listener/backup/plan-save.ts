import type { Context, ListenerTarget, SettingCoreBackup } from "@src/types/index.js";

import { getTargetValues, runWithStatus } from "../shared.js";

/**
 * the plan of the backups: when, how many stay, what goes along and who is told
 */
export default async function (target: ListenerTarget[], options: Record<string, never>, utility: Context) {
    const { hook, session, locale } = utility;
    const value = getTargetValues(target);
    await runWithStatus(utility, async function () {
        await hook["setting/core/update-backup"]({
            active: value.active === true,
            schedule: {
                interval: value.interval as SettingCoreBackup["schedule"]["interval"],
                time: String(value.time ?? ""),
                weekday: Number(value.weekday),
                day: Number(value.day)
            },
            keep: Number(value.keep),
            content: value.content === true,
            // the uuids of the users, as the multi select keeps them - none chosen is null
            notify: typeof value.notify === "string" && value.notify ? value.notify.split(",").filter(Boolean) : null,
            // left empty, the stored one stays
            ...(value.password_remove === true ? { password: "" } : typeof value.password === "string" && value.password ? { password: value.password } : {})
        }, session.getIssuer().uuid);
        return locale.translate("The plan of the backups was saved.");
    }, "Error while saving the plan: {error}");
}
