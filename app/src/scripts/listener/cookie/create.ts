import type { Context, CookieInsert, ListenerTarget } from "@src/types/index.js";

export default async function (target: ListenerTarget[], options: Record<string,any>, utility: Context) {
    const { client, session, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const cookieData: CookieInsert = {
            code: getValueFromTarget("code", target, "string"),
            name: getValueFromTarget("name", target, "string"),
            type: getValueFromTarget("type", target, "string"),
            created_by
        };
        await hook["cookie/create"](cookieData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Cookie {name} created successfully.", { name: cookieData.name })
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while creating the cookie: {error}.", { error })
        );
    }
}
