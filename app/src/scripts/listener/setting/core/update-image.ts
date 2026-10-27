import type { Context, ListenerTarget, SettingCoreImage } from "@src/types/index.js";

export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { client, session, hook, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const sizeData: SettingCoreImage["size"] = [];
        let sizeItem: SettingCoreImage["size"][number] | null = null;
        for (const item of target) {
            switch (item.attributes.name) {
                case "name":
                    if (typeof item.value !== "string") {
                        throw "";
                    }
                    sizeItem = {
                        name: item.value,
                        width: null,
                        height: null
                    };
                    break;
                case "height":
                    if (!sizeItem) {
                        throw "";
                    }
                    sizeItem.height =
                        typeof item.value === "string" && item.value !== ""
                            ? Number(item.value)
                            : null;
                    break;
                case "width":
                    if (!sizeItem) {
                        throw "";
                    }
                    sizeItem.width =
                        typeof item.value === "string" && item.value !== ""
                            ? Number(item.value)
                            : null;
                    sizeData.push(sizeItem);
                    sizeItem = null;
                    break;
            }
        }
        await hook["setting/core/update-image"](sizeData, updated_by);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Settings updated successfully. Existing media is being regenerated.")
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Error while updating the settings: {error}", { error })
        );
    }
}
