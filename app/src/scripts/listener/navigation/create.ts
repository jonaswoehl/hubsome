import type { Context, ListenerTarget, NavigationInsert } from "@src/types/index.js";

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
        await client.refresh();
    } catch (error) { }
}
