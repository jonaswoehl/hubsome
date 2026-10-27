import type { BusinessInsert, Context, ListenerTarget } from "@src/types/index.js";

export default async function (target: ListenerTarget[], options: Record<string,any>, utility: Context) {
    const { client, session, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const businessData: BusinessInsert = {
            name: getValueFromTarget("name", target, "string"),
            created_by
        };
        await hook["business/create"](businessData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Business {name} created successfully.", { name: businessData.name })
        );
        client.execute("toggleOverlay", "#overlay-business-create", false);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while creating the business: {error}", { error })
        );
        throw error;
    }
}
