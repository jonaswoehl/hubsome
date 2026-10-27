import type { APIInsert, Context, ListenerTarget } from "@src/types/index.js";

export default async function (target: ListenerTarget[], options: Record<string,any>, utility: Context) {
    const { client, session, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const apiData: APIInsert = {
            name: getValueFromTarget("name", target, "string"),
            created_by
        };
        await hook["api/create"](apiData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("API {name} created successfully.", { name: apiData.name })
        );
        client.execute("toggleOverlay", "#overlay-api-create", false);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while creating the API: {error}", { error })
        );
        throw error;
    }
}
