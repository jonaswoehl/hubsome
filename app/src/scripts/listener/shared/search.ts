import type { Context, ListenerTarget } from "@src/types/index.js";

import { getResourceIcon } from "@src/scripts/helper/resource-icon.js";
import { isBackendPageAllowed } from "@src/scripts/session/backend-access.js";

export type SearchMainResult = {
    count: number;
    group: {
        resource: string;
        icon: string;
        count: number;
        item: Record<string, any>[];
    }[];
};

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
        const group = Object.entries(result ?? {})
            .filter(([resource, item]) => item.length > 0 && isBackendPageAllowed(issuer, resource))
            .map(([resource, item]) => ({
                resource,
                icon: getResourceIcon(resource),
                count: item.length,
                item
            }));
        const searchMainResult: SearchMainResult = {
            count: group.reduce((count, item) => count + item.count, 0),
            group
        };
        setTempValue("search_main_result", searchMainResult);
        await client.refresh("#search-main-result");
    } catch (error) { }
}
