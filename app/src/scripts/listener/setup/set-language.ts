import type { Context, ListenerTarget } from "@src/types/index.js";

export default async function (target: ListenerTarget[], options: Record<string,any>, utility: Context) {
    const { client, hook, getValueFromTarget } = utility;
    try {
        const countryUuid = getValueFromTarget<string>("country_uuid", target, "string");
        await hook["setting/core/update-language"]({
            available: [countryUuid],
            method: "parameter"
        });
        try {
            await hook["setup/complete"]();
        } catch (error) {}
        await client.refresh();
    } catch (error) {}
}
