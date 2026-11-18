import type { Context, FieldUpdate, ListenerTarget, ResourceUUID } from "@src/types/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const { uuid } = options;
        const fieldData: FieldUpdate = {
            uuid,
            resource: getValueFromTarget("resource", target, "string"),
            code: getValueFromTarget("code", target, "string"),
            name: getValueFromTarget("name", target, "string"),
            prefix: getValueFromTarget("prefix", target, "string"),
            suffix: getValueFromTarget("suffix", target, "string"),
            type: getValueFromTarget("type", target, "string"),
            source_resource: getValueFromTarget<string>("source_resource", target, "string") || null,
            source_option: null,
            localize: getValueFromTarget("localize", target, "boolean"),
            unique: getValueFromTarget("unique", target, "boolean"),
            required: getValueFromTarget("required", target, "boolean"),
            description: getValueFromTarget("description", target, "string"),
            position: (() => {
                const value = getValueFromTarget("position", target);
                return value === null || value === undefined || value === "" ? null : Number(value)
            })(),
            updated_by
        };

        for (const item of target) {
            switch (item.attributes.name) {
                case "source_option":
                    if (!item.value) {
                        break;
                    }
                    if (typeof item.value !== "string") {
                        throw `item value must be of type string, but is of type ${typeof item.value}`
                    }
                    fieldData.source_option =
                        item.value.split(",");
                    break;
            }
        }
        await hook["field/update"](fieldData);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Field {name} updated successfully.", { name: fieldData.name })
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while updating the field: {error}", { error })
        );
        throw error;
    }
}
