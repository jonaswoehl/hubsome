import type { Context, ListenerTarget } from "@src/types/index.js";

type ListenerOptions = {
    /** the filter query of the quick filter, without it the quick filter is reset */
    view?: string | null;
}

/**
 * sets the quick filter of the resource list, see the partial resource-list/quickfilter
 * it is stored separately from the free filter so both can be combined
 */
export default async function (target: ListenerTarget, options: ListenerOptions, utility: Context) {
    const { client } = utility;
    try {
        // the current page may not exist anymore in the filtered list
        client.deleteParam("page");
        if (options.view) {
            client.setParam("view", options.view);
        } else {
            client.deleteParam("view");
        }
        await client.refresh();
    } catch (error) { }
}
