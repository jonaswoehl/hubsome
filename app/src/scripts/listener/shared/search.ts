import type { Context, ListenerTarget } from "@src/types/index.js";

import { isBackendPageAllowed } from "@src/scripts/session/backend-access.js";

/** the icon of the results of a resource in the overlay of the main search - a resource without one (e.g. a shared one) has motion-mode, like in the sidebar */
const searchIcon: Record<string, string> = {
    page: "web",
    post: "article",
    article: "inventory-2",
    cart: "inventory-2",
    order: "credit-card",
    payment: "credit-card",
    payment_method: "credit-card",
    promotion: "campaign",
    voucher: "campaign",
    subscription: "update",
    business: "groups-2",
    member: "group",
    membership: "passkey",
    user: "how-to-reg",
    role: "admin-panel-settings",
    tag: "tag",
    api: "api",
    webhook: "webhook",
    navigation: "map",
    locale: "translate",
    cookie: "cookie",
    country: "public",
    policy: "shield",
    tax_rate: "calculate",
    unit: "straighten",
    template: "code-blocks",
    script: "code-blocks",
    field: "variable",
    collection: "library-books",
    mailbox: "outgoing-mail",
    backup: "archive",
    file: "folder-open"
};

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
                icon: searchIcon[resource] ?? "motion-mode",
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
