import type { Context, ListenerTarget, NavigationInsert } from "@src/types/index.js";

import { completeCreate } from "@src/scripts/listener/shared.js";

export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { client, session, hook, getValueFromTarget } = utility;
    try {
        const { uuid: created_by } = session.getIssuer();
        const navigationData: NavigationInsert = {
            type: "frontend",
            code: getValueFromTarget("code", target, "string"),
            name: getValueFromTarget("name", target, "string"),
            created_by
        };
        await hook["navigation/create"](navigationData);
        await completeCreate(client, "navigation");
    } catch (error) { }
}
