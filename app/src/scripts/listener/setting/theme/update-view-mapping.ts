import type { Context, ListenerTarget } from "@src/types/index.js";

type ListenerOptions = {
    type: ViewMapping["type"];
}

type ViewMapping = {
    type: "view" | "layout";
    tag_uuid: string;
    view: string;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, hook, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { type } = options;
        const viewMapping = [];
        let viewMappingData: ViewMapping = {
            type,
            tag_uuid: "",
            view: ""
        };
        for (const item of target) {
            switch (item.attributes.name) {
                case "tag_internal":
                    if (typeof item.value !== "string") {
                        throw "the internal tag must be of type string";
                    }
                    viewMappingData.tag_uuid = item.value;
                    break;
                // the name of a view (or layout) of the active theme - `type` tells which of both
                case "view":
                    if (typeof item.value !== "string" || !item.value) {
                        throw "the view must be a non-empty string";
                    }
                    viewMappingData.view = item.value;
                    break;
                default:
                    continue;
            }
            if (viewMappingData.tag_uuid && viewMappingData.view) {
                viewMapping.push(viewMappingData);
                viewMappingData = {
                    type,
                    tag_uuid: "",
                    view: ""
                };
            }
        }
        await hook["setting/theme/update-view-mapping"](viewMapping, type);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Theme settings for the view mapping updated successfully.")
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while updating the theme settings: {error}", { error })
        );
        throw error;
    }
}
