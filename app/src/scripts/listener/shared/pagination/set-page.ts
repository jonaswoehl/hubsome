import type { Context, ListenerTarget } from "@src/types/index.js";

export default async function (target: ListenerTarget, options: Record<string, any>, utility: Context) {
    const { client } = utility;
    try {
        client.setParam("page", target.value);
        await client.refresh();
    } catch (error) { }
}
