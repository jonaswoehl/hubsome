import type { Context, ListenerTarget } from "@src/types/index.js";

type ListenerOptions = {
    /** the 1-based page to show, without it the value of the target is used */
    page?: number | string;
}

export default async function (target: ListenerTarget, options: ListenerOptions, utility: Context) {
    const { client } = utility;
    try {
        client.setParam("page", options.page ?? target.value);
        await client.refresh();
    } catch (error) { }
}
