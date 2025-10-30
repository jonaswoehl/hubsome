import type { Context, ListenerTarget } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";

export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { client, hook, getValueFromTarget } = utility;
    try {
        const linkData = new database.setting.core.link.Init();
        linkData.root.url = `https://${getValueFromTarget<string>("url", target, "string")}`;
        linkData.root.name = getValueFromTarget("name", target, "string");
        await hook["setting/core/update-link"](linkData);
        try {
            await hook["setup/complete"]();
        } catch (error) { }
        await client.refresh();
    } catch (error) { }
}
