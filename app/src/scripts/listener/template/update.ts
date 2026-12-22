import type { Context, ListenerTarget, ResourceUUID, TemplateUpdate } from "@src/types/index.js";

import { toStatus } from "@src/scripts/shared/status.js";

type ListenerOptions = {
    uuid: ResourceUUID;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const { uuid } = options;
        if (!uuid) {
            throw "missing tax_rate uuid";
        }
        const templateData: TemplateUpdate = {
            uuid,
            type: getValueFromTarget("type", target, "string"),
            kind: getValueFromTarget("kind", target, "string"),
            name: getValueFromTarget("name", target, "string"),
            code: getValueFromTarget("code", target, "string"),
            content: JSON.parse(getValueFromTarget("content", target, "string")),
            inline_css: getValueFromTarget("inline_css", target, "boolean"),
            updated_by
        };
        await hook["template/update"](templateData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Template {name} updated successfully.", { name: templateData.name })
        );
        client.execute("toggleOverlay", "#overlay-template-create", false);
    } catch (error) {
        console.log(error);
        client.execute("toggleLoadingOverlay", false);
        const status = toStatus(error);
        const message = status.reason === "template_default_locked"
            ? locale.translate("hubsome uses this template - its ID, type and kind can not be changed.")
            : error instanceof Error ? error.message : status.message;
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while updating the template: {error}", { error: message })
        );
    }
}
