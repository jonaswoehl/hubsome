import getForResource from "./get-for-resource.js";
import fileSharedDelete from "../shared/delete.js";
import { promises as fs } from "fs";
import {
    createMediaPathRelative,
    makePathAbsolute
} from "../../../file/utility.js";

/**
 *
 * @param {import("@hubsome/types").ResourceIdentifier} resource
 * @param {import("@hubsome/types").ResourceUUID} resourceUuid
 * @param {import("@hubsome/types").MediaType} [mediaIdentifier]
 * @param {object} [options]
 * @returns
 */
export default async function (
    resource,
    resourceUuid,
    mediaIdentifier,
    options
) {
    try {
        const filesResource = await getForResource(
            resource,
            resourceUuid,
            mediaIdentifier
        );
        if (!filesResource) {
            return null;
        }
        for (const fileUuid of filesResource) {
            await fileSharedDelete(fileUuid, options);
        }
        const pathRelative = createMediaPathRelative(
            resource,
            resourceUuid,
            ""
        );
        const pathAbsolute = makePathAbsolute(pathRelative, "media");
        await fs.rm(pathAbsolute, {
            recursive: true
        });
        return true;
    } catch (error) {
        throw error;
    }
}
