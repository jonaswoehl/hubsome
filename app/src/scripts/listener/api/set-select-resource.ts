import type { Context, ListenerTarget } from "@src/types/index.js";

export default async function (target: ListenerTarget, options: Record<string, any>, utility: Context) {
    const { client, setTempValue } = utility;
    client.execute("toggleLoadingOverlay", true);
    if (!target.value) {
        throw "can not find target value"
    }
    if (typeof target.value !== "string") {
        throw `target value must be of type "string" but is "${typeof target.value}"`
    }
    if (!["business", "member"].includes(target.value)) {
        throw "invalid resource selected";
    }
    setTempValue("api_select_resource", target.value);
    await client.refresh("#api-personalization select[name=resource_uuid]");
    client.execute("toggleLoadingOverlay", false);
}
