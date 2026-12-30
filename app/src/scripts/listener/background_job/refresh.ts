import type { Context, ListenerTarget } from "@src/types/index.js";

import { refreshBackgroundJobView } from "./shared.js";

/**
 * shows the page of the background jobs anew - fired by the page when the status of a background job changed
 */
export default async function (target: ListenerTarget[], options: unknown, utility: Context) {
    await refreshBackgroundJobView(utility);
}
