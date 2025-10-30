import type { Context, ListenerTarget } from "@src/types/index.js";

export default async function (target: ListenerTarget, options: Record<string, any>, utility: Context) {
    const { client, hook } = utility;
    try {
        await hook["linkage/refresh"]();
        await client.refresh();
    } catch (error) { }
}
