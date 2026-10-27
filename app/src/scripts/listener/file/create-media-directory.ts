import { refreshBrowser, tracePath } from "./navigate-browser.js";
import path from "path";
import { createMediaPathRelative } from "../../file/utility.js";
import type { Context, DirectoryMedia, File, FileMedia, ListenerTarget, ResourceIdentifier, ResourceUUID } from "@src/types/index.js";

type ListenerOptions = {
    resource: ResourceIdentifier;
    uuid: ResourceUUID;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utitlity: Context) {
    const { client, setTempValue, getValue, session, hook, getValueFromTarget, locale } = utitlity;
    try {
        client.execute("toggleLoadingOverlay", true);
        client.execute("toggleProgressOverlay", true);
        const connection = getValue("connection");
        const { uuid: created_by } = session.getIssuer();
        const fileData: DirectoryMedia = {
            name: getValueFromTarget("name", target, "string"),
            path: connection.request.query.path,
            resource: options.resource,
            resource_uuid: options.uuid,
            created_by
        };
        const directoryData =
            await hook["file/media/create-directory"](fileData);
        await refreshBrowser(
            client,
            setTempValue,
            ".file-browser",
            tracePath(directoryData),
            path
                .join(directoryData.path, directoryData.name)
                .replace(
                    createMediaPathRelative(
                        options.resource,
                        options.uuid,
                        "custom"
                    ), ""
                )
        );
        client.execute("toggleOverlay", "#overlay-directory-create", false);
        client.execute("toggleLoadingOverlay", false);
        client.execute("toggleProgressOverlay", false);
    } catch (error) {
        client.execute("toggleOverlay", "#overlay-directory-create", false);
        client.execute("toggleLoadingOverlay", false);
        client.execute("toggleProgressOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while creating the folder: {error}", { error })
        );
        throw error;
    }
}
