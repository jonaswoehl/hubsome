import type { Context, ListenerTarget, TemplateInsert } from "@src/types/index.js";

export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { client, session, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const templateData: TemplateInsert = {
            code: getValueFromTarget<string>("code", target, "string"),
            name: getValueFromTarget<string>("name", target, "string"),
            type: getValueFromTarget("type", target, "string"),
            kind: getValueFromTarget<TemplateInsert["kind"]>("kind", target, "string"),
            created_by
        };
        await hook["template/create"](templateData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Template {name} created successfully.", { name: templateData.name })
        );
        client.execute("toggleOverlay", "#overlay-template-create", false);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while creating the template: {error}", { error })
        );
        throw error;
    }
}
