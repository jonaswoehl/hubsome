import type { Context, ListenerTarget } from "@src/types/index.js";

type ListenerOptions = {
    key: string;
    query?: string;
    query_selector?: string;
    value?: string;
    refresh?: boolean;
}

export default async function (target: ListenerTarget, options: ListenerOptions, utility: Context) {
    const { client, setTempValue } = utility;
    setTempValue(options.key, options.value ?? target.value);
    if (options.query && options.value) {
        client.setParam(options.key, options.value);
    }
    if ("refresh" in options === false || options.refresh) {
        await client.refresh(options.query_selector ?? null);
    }
    return true;
}
