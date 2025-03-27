/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const properties = [];
        const exportOptions = {
            format: null,
            text_format: null,
            sheet_name: null,
            data_format: null
        };
        const uuidRequested = [];
        const regexField = /^field_/gm;
        for (const item of target) {
            switch (item.attributes.name) {
                case "format":
                case "text_format":
                    exportOptions[item.attributes.name] = item.value;
                    break;
                case "raw":
                    exportOptions.data_format = item.value ? "raw" : "default";
                    break;
                case "resource-list-select":
                    for (const uuid of item.value.split(",")) {
                        uuidRequested.push(uuid);
                    }
                    break;
                default:
                    if (item.value && regexField.test(item.attributes.name)) {
                        const fieldName = item.attributes.name.replace(
                            regexField,
                            ""
                        );
                        properties.push({
                            id: fieldName,
                            name: fieldName
                        });
                    }
                    break;
            }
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
            `Fehler beim Import: ${error}`
        );
    }
}
