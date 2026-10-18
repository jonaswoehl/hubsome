import type { Context, CoreStatusSystem, ListenerTarget } from "@src/types/index.js";

import hook from "@src/scripts/hook/index.js";

const history: (
    CoreStatusSystem & {
        requested_at: Date
    }
)[] = [];

type ListenerOptions = {
    length: number;
}

export default async function (target: ListenerTarget, options: ListenerOptions, utility: Context) {
    const { client, setTempValue } = utility;
    const { length } = options;
    const result = await hook["api/route/status/system"]();
    if (history.length > length) {
        history.length = length;
    }
    if (history.length === length) {
        history.shift()
    }
    history.push({
        ...result,
        requested_at: new Date()
    })
    setTempValue("resource_usage", history);
    await client.refresh("#resource-usage-chart .data, #resource-usage-kpi .data");
}