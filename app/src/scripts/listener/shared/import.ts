import type { Context, ListenerTarget, ResourceIdentifier, UUID } from "@src/types/index.js";

import { importQueue } from "@src/scripts/hook/import/resource/validate.js";

type ListenerOptions = {
    action: "create";
    import_uuid: UUID;
    resource: ResourceIdentifier;
}

export default async function (target: ListenerTarget, options: ListenerOptions, utility: Context) {
    const { client, hook, session, setTempValue, clearTempValue, locale } = utility;
    try {
        const { uuid: created_by } = session.getIssuer();
        const { action, import_uuid, resource } = options ?? {};
        const tempValueNamespace = "resource_import_validate";
        switch (action) {
            case "create":
                // the list is shown anew once the background job is done, see the partial resource-list
                await hook["background_job/start"](null, "import", { resource, import_uuid }, { created_by });
                importQueue.delete(import_uuid);
                clearTempValue(tempValueNamespace);
                await client.refresh();
                break;
            default:
                client.socket?.receive(
                    `import/${resource}`,
                    async function (meta, buffer, data) {
                        if (meta.progress === 1) {
                            client.execute("toggleLoadingOverlay", true);
                            client.execute("toggleProgressOverlay", true);
                        }
                        client.execute("updateProgress", meta.progress);
                        if (meta.status !== "done") {
                            return;
                        }
                        const importDataset = await hook[
                            "import/resource/validate"
                        ](buffer, resource);
                        setTempValue(tempValueNamespace, importDataset);
                        await client.refresh(`#overlay-${resource}-import`);
                        client.execute("toggleLoadingOverlay", false);
                        client.execute("toggleProgressOverlay", false);
                    }
                );
                break;
        }
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute("toggleProgressOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error during the import: {error}", { error })
        );
    }
}
