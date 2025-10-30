import type { Context, File, FileUpdate, ListenerTarget } from "@src/types/index.js";

type ListenerOptions = {
    file: File;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, hook, getValueFromTarget } = utility;
    try {
        let isTransfer = false;
        client.execute("toggleLoadingOverlay", true);
        client.execute("toggleProgressOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const fileData: FileUpdate = {
            uuid: options.file.uuid,
            name: getValueFromTarget<string | null>("name", target, "string") ?? options.file.name,
            tag: (() => {
                let internal: string[] | null = null;
                let external: string[] | null = null;
                try {
                    internal = getValueFromTarget<string | null>("tag_internal", target, "string")?.split(",") ?? null
                } catch(error) {}
                try {
                    external = getValueFromTarget<string | null>("tag_external", target, "string")?.split(",") ?? null
                } catch(error) {}
                if (!internal && !external) {
                    return null
                }
                return [...(internal ?? []), ...(external ?? [])]
            })(),
            policy: getValueFromTarget<string | null>("policy", target, "string")?.split(",") ?? null,
            updated_by
        }
        client.socket?.receive(
            "file",
            async (meta, buffer, data) => {
                isTransfer = true;
                client.execute("updateProgress", meta.progress);
                if (meta.status !== "done") {
                    return;
                }
                const nameComponent = data.name.split(".");
                await hook["file/shared/replace"](buffer, {
                    uuid: fileData.uuid,
                    name: fileData.name,
                    kind: options.file.kind,
                    path: options.file.path,
                    updated_by,
                    extension: nameComponent.at(-1)
                });
                refreshClient();
            },
            { output: "stream" }
        );
        await hook["file/shared/update"](fileData);
        if (!isTransfer) {
            refreshClient();
        }
        async function refreshClient() {
            await client.refresh();
            client.execute("toggleOverlay", "#overlay-file-update", false);
            client.execute("toggleLoadingOverlay", false);
            client.execute("toggleProgressOverlay", false);
        }
    } catch (error) {
        console.trace(error);
        client.execute("toggleOverlay", "#overlay-file-update", false);
        client.execute("toggleLoadingOverlay", false);
        client.execute("toggleProgressOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Aktualisieren der Datei: ${error}`
        );
    }
}
