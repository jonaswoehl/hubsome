import type { Context, ListenerTarget } from "@src/types/index.js";

import hook from "@src/scripts/hook/index.js";

export default async function (target: ListenerTarget, options: Record<string, any>, utility: Context) {
    const { client } = utility;
    try {
        await hook["linkage/refresh"]();
        await client.refresh();
    } catch (error) { }
}
