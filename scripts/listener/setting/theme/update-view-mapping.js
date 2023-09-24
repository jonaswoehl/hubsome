import hook from "../../../hook/index.js";

export default async function (target, options, utility) {
    const { client } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { type } = options;
        console.log(target)
        const viewMapping = [];
        let viewMappingData = {
            type
        }
        for (const item of target) {
            switch (item.attributes.name) {
                case "tag_internal":
                    viewMappingData.tag_uuid = item.value;
                    break;
                case "view":
                    viewMappingData.view = item.value;
                    break;
                default:
                    continue
            }
            if (viewMappingData.tag_uuid && viewMappingData.view) {
                viewMapping.push(viewMappingData);
                viewMappingData = {
                    type
                };
            }
        }
        console.log(viewMapping)
        await hook["setting/theme/update-view-mapping"](viewMapping, type)
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute("displayStatusOverlay", "#overlay-status-success", `Theme-Einstellungen für View-mapping erfolgreich aktualisiert.`);
    } catch(error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute("displayStatusOverlay", "#overlay-status-error", `Fehler beim Aktualisierung der Theme-Einstellungen: ${error}`);
        console.log(error)
        throw error
    }
}