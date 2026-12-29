import type { Context, ListenerTarget } from "@src/types/index.js";

import { refreshJobView } from "./shared.js";

/**
 * shows the page of the jobs anew - fired by the page when the status of a job changed
 */
export default async function (target: ListenerTarget[], options: unknown, utility: Context) {
    await refreshJobView(utility);
}
