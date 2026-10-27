import type { Context, ListenerTarget, UUID } from "@src/types/index.js";

type ListenerOptions = {
    action: "create" | undefined;
    import_uuid: UUID;
}

export default async function (target: ListenerTarget, options: ListenerOptions, utility: Context) {
    const { client, hook, session, setTempValue, clearTempValue, locale } = utility;
    try {
        const { uuid: created_by } = session.getIssuer();
        const { action, import_uuid } = options;
        const tempValueNamespace = "resource_import_validate";
        switch (action) {
            case "create":
                client.execute("toggleLoadingOverlay", true);
                await hook["import/resource/create"](import_uuid, created_by);
                clearTempValue(tempValueNamespace);
                await client.refresh();
                client.execute("toggleLoadingOverlay", false);
                break;
            default:
                client.socket?.receive(
                    "import/article",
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
                        ](buffer, "article");
                        setTempValue(tempValueNamespace, importDataset);
                        await client.refresh("#overlay-article-import");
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
