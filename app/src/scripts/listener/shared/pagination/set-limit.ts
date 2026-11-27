import type { Context, ListenerTarget } from "@src/types/index.js";

export default async function (target: ListenerTarget, options: Record<string, any>, utility: Context) {
    const { client } = utility;
    try {
        // the current page may not exist anymore with the new limit
        client.deleteParam("page");
        client.setParam("limit", target.value);
        await client.refresh();
    } catch (error) { }
}
