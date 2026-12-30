import type { Context, ListenerTarget } from "@src/types/index.js";

import { runWithStatus } from "../shared.js";

/**
 * runs a schedule job now (hook `schedule_job/run`) - Settings → System information. without `extension` it is one of
 * hubsome
 */
export default async function (target: ListenerTarget[], options: { extension?: string; code: string }, utility: Context) {
    const { client, hook, locale } = utility;
    try {
        await runWithStatus(utility, async function () {
            await hook["schedule_job/run"](options.extension || null, options.code);
            return locale.translate("The schedule job {name} was run.", { name: options.code });
        }, "The schedule job {name} failed: {error}", { refresh: false, errorValue: { name: options.code } });
    } finally {
        client.reload();
    }
}
