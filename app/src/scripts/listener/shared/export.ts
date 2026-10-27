import type { Context, ListenerTarget, ResourceExportOptions, ResourceIdentifier } from "@src/types/index.js";

type ListenerOptions = {
    resource_alias?: ResourceIdentifier;
    resource: ResourceIdentifier;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const properties: {
            id: string;
            name: string;
        }[] = [];
        const exportOptions: ResourceExportOptions = {
            format: getValueFromTarget("format", target, "string"),
            text_format: getValueFromTarget("text_format", target, "string"),
            data_format: getValueFromTarget("raw", target, "boolean") ? "raw" : "default"
        };
        const uuidRequested = getValueFromTarget<string>("resource-list-select", target, "string").split(",");
        const regexField = /^field_/gm;
        for (const item of target) {
            if (!item.value) {
                continue
            }
            if (!item.attributes.name) {
                continue
            }
            if (!regexField.test(item.attributes.name)) {
                continue
            }
            const fieldName = item.attributes.name.replace(
                regexField,
                ""
            );
            properties.push({
                id: fieldName,
                name: fieldName
            });
        }
        const buffer = await hook["export/resource/create"](
            uuidRequested,
            options.resource_alias ?? options.resource,
            properties,
            exportOptions
        );
        client.execute("toggleLoadingOverlay", false);
        client.download(buffer, `export.${exportOptions.format}`);
    } catch (error) {
        console.log(error);
        client.execute("toggleLoadingOverlay", false);
        client.execute("toggleProgressOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error during the export: {error}", { error })
        );
    }
}
