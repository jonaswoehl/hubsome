import type { Context, ListenerTarget, ResourceUUID, ScriptPosition, ScriptType, ScriptUpdate } from "@src/types/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const { uuid } = options;
        const scriptData: ScriptUpdate = {
            uuid,
            name: getValueFromTarget("name", target, "string"),
            code: getValueFromTarget("code", target, "string"),
            description: getValueFromTarget("description", target, "string"),
            type: getValueFromTarget<ScriptType | null>("type", target, "string"),
            source: getValueFromTarget("source", target, "string"),
            async: getValueFromTarget("async", target, "boolean"),
            defer: getValueFromTarget("defer", target, "boolean"),
            js: getValueFromTarget("js", target, "string"),
            html: getValueFromTarget("html", target, "string"),
            position: getValueFromTarget<ScriptPosition | null>("position", target, "string"),
            active: getValueFromTarget("active", target, "boolean"),
            page: getValueFromTarget<string | null>("page", target, "string")?.split(",") ?? null,
            cookie: getValueFromTarget<string | null>("cookie", target, "string")?.split(",") ?? null,
            updated_by
        };
        await hook["script/update"](scriptData);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Script {name} updated successfully.", { name: scriptData.name })
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while editing the script: {error}", { error })
        );
        throw error;
    }
}
