import type { Context, ListenerTarget } from "@src/types/index.js";

export default async function (target: ListenerTarget, options: Record<string, any>, utility: Context) {
    const { client, clearTempValue } = utility;
    try {
        clearTempValue("signin_state");
        await client.refresh();
    } catch (error) { }
}
