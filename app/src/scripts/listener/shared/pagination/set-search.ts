import type { Context, ListenerTarget } from "@src/types/index.js";

type ListenerOptions = {
    /** the element that is re-rendered, so the search input keeps its focus while typing */
    refresh?: string;
}

/**
 * sets the search term of the resource list (query parameter "search")
 * the search runs before the pagination, so the matches are paginated - see partial resource-list
 */
export default async function (target: ListenerTarget, options: ListenerOptions, utility: Context) {
    const { client } = utility;
    try {
        // the current page may not exist anymore in the result
        client.deleteParam("page");
        const term = typeof target.value === "string" ? target.value.trim() : "";
        if (term) {
            client.setParam("search", term);
        } else {
            client.deleteParam("search");
        }
        await client.refresh(options.refresh);
    } catch (error) { }
}
