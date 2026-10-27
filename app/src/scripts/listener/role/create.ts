import type { Context, ListenerTarget, RoleInsert } from "@src/types/index.js";

export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { client, session, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const roleData: RoleInsert = {
            name: getValueFromTarget("name", target, "string"),
            code: getValueFromTarget("code", target, "string"),
            created_by
        };
        await hook["role/create"](roleData);
        await client.refresh(".resource-list");
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Role {name} created successfully.", { name: roleData.name })
        );
        client.execute("toggleOverlay", "#overlay-post-create", false);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while creating the role: {error}", { error })
        );
        throw error;
    }
}
