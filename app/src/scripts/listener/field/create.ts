import type { Context, FieldInsert, ListenerTarget } from "@src/types/index.js";
import type { FileInfoOptions } from "prettier";

export default async function (target: ListenerTarget[], options: Record<string,any>, utility: Context) {
    const { client, session, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const fieldData: FieldInsert = {
            resource: getValueFromTarget("resource", target, "string"),
            type: getValueFromTarget("type", target, "string"),
            code: getValueFromTarget("code", target, "string"),
            name: getValueFromTarget("name", target, "string"),
            created_by
        };
        await hook["field/create"](fieldData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Field {name} created successfully.", { name: fieldData.name })
        );
        client.execute("toggleOverlay", "#overlay-field-create", false);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while creating the field: {error}", { error })
        );
        client.execute("toggleOverlay", "#overlay-field-create", false);
        throw error;
    }
}
