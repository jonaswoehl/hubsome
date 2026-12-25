import type { Context, ListenerTarget } from "@src/types/index.js";

import { runWithStatus } from "../shared.js";
import { type RevisionOptions } from "./shared.js";

/**
 * brings a version back - the state before it stays a version as well
 */
export default async function (target: ListenerTarget[], options: RevisionOptions, utility: Context) {
    const { hook, session, locale } = utility;
    await runWithStatus(utility, async function () {
        await hook["revision/restore"](options.uuid, { updated_by: session.getIssuer().uuid });
        return locale.translate("The version was restored.");
    }, "Error while restoring the version: {error}");
}
