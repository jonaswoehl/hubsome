import type { Context, ListenerTarget } from "@src/types/index.js";

import { getResourceAll as getMemberResourceAll } from "@src/scripts/session/member-template.js";

export default async function (target: ListenerTarget, options: Record<string, any>, utility: Context) {
    const { client, setTempValue } = utility;
    client.execute("toggleLoadingOverlay", true);
    if (target.value !== null && typeof target.value !== "string") {
        throw `target value must be of type "string" but is "${typeof target.value}"`
    }
    // none - the key acts for nobody
    if (target.value && !getMemberResourceAll().includes(target.value)) {
        throw "invalid resource selected";
    }
    setTempValue("api_select_resource", target.value || null);
    await client.refresh("#api-personalization select[name=resource_uuid]");
    client.execute("toggleLoadingOverlay", false);
}
