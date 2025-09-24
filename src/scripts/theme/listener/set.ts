import type { Context, ListenerTarget, SessionCache } from "@types";

export default async function (
    target: ListenerTarget,
    options: Record<string, any>,
    context: SessionCache,
    utility: Context
): Promise<void> {
    const { client, setTempValue } = utility;
    setTempValue(options.key, options.value ?? target.value);
    if (options.query) {
        client.setParam(options.key, options.value ?? target.value);
    }
    await client.refresh(options.query_selector ?? null);
}
