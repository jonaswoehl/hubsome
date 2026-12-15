import type { Context, ListenerTarget, SearchMainResult } from "@src/types/index.js";

import { getResourceIcon } from "@src/scripts/helper/resource-icon.js";
import { getResourceTerm } from "@src/scripts/locale/backend.js";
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
        // with the session, the search leaves out the entries of the pages the user may not open
        const result = await hook["search/backend"](searchTarget.value, { session_id: utility.session.id });
        const issuer = utility.session.getIssuer().uuid;
        const groupEntry: SearchMainResult["group"] = [];
        const groupResource: SearchMainResult["group"] = [];
        for (const [resource, list] of Object.entries(result ?? {})) {
            const entry = list.filter(item => item?._entry === true);
            const item = list.filter(item => item?._entry !== true);
            if (entry.length > 0) {
                const icon = entry.find(value => typeof value.icon === "string")?.icon ?? getResourceIcon(resource);
                groupEntry.push({
                    resource: `entry-${resource}`,
                    entry: true,
                    label: entry.find(value => typeof value.group_label === "string")?.group_label
                        ?? getResourceTerm(resource, utility.locale.getCurrent())
                        ?? resource,
                    icon,
                    count: entry.length,
                    // an entry without an icon of its own shows the one of its group
                    item: entry.map(value => typeof value.icon === "string" ? value : { ...value, icon })
                });
            }
            // only the resources the role of the user may open
            if (item.length > 0 && isBackendPageAllowed(issuer, resource)) {
                groupResource.push({ resource, icon: getResourceIcon(resource), count: item.length, item });
            }
        }
        // the pages of the backend and the other entries first - typing a name of a page mostly means to go there
        const group = [...groupEntry, ...groupResource];
        const searchMainResult: SearchMainResult = {
            count: group.reduce((count, item) => count + item.count, 0),
            group
        };
        setTempValue("search_main_result", searchMainResult);
        await client.refresh("#search-main-result");
    } catch (error) { }
}
