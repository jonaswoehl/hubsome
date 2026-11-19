import type { Context, ListenerTarget } from "@src/types/index.js";

import { isBackendPageAllowed } from "@src/scripts/session/backend-access.js";

export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { hook } = utility;
    try {
        const [searchTarget] = target;
        if (!searchTarget) {
            throw "can not find target"
        }
        const { client, setTempValue } = utility;
        if (!searchTarget.value) {
            setTempValue("search_main_result", null);
            await client.refresh("#search-main-result");
            return;
        }
        if (typeof searchTarget.value !== "string") {
            throw "search query input must be of type string"
        }
        const result = await hook["search/backend"](searchTarget.value);
        // only the resources the role of the user may open - see scripts/session/backend-access.ts
        const issuer = utility.session.getIssuer().uuid;
        const resultAllowed = Object.fromEntries(
            Object.entries(result ?? {}).filter(([resource]) => isBackendPageAllowed(issuer, resource))
        );
        setTempValue("search_main_result", resultAllowed);
        await client.refresh("#search-main-result");
        client.execute("showSearchMainResult");
    } catch (error) { }
}
