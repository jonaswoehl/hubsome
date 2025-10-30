import type { Context, ListenerTarget, ResourceUUID, TemplateUpdate } from "@src/types/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, hook, getValueFromTarget } = utility;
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
            html: getValueFromTarget("html", target, "string"),
            css: getValueFromTarget("css", target, "string"),
            js: (() => {
                try {
                    return getValueFromTarget("js", target, "string")
                } catch(error) {
                    return null
                }
            })(),
            inline_css: getValueFromTarget("inline_css", target, "boolean"),
            updated_by
        };
        await hook["template/update"](templateData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Vorlage ${templateData.name} erfolgreich erstellt.`
        );
        client.execute("toggleOverlay", "#overlay-template-create", false);
    } catch (error) {
        console.log(error);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Erstellen der Vorlage: ${error}`
        );
    }
}
