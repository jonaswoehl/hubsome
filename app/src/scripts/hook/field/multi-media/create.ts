import type { EventOption, MultiMediaItem, ResourceIdentifier, ResourceUUID } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import { assertMediaField } from "@src/scripts/file/media-type.js";

import { createMultiMediaName, getMultiMediaField } from "./shared.js";

/**
 * adds an image to a `multi_media` field of a resource item - resized into the versions of the
 * `core.image` setting, next to the images the field already has
 */
export default async function (
    buffer: Buffer,
    mediaData: {
        resource: ResourceIdentifier;
        resource_uuid: ResourceUUID;
        /** the code of the field */
        code: string;
        /** of the uploaded file, without the dot */
        extension: string;
        created_by: ResourceUUID;
    },
    options?: {
        rebuild_cache?: boolean;
        /** recorded as `media/create` of the resource item */
        event?: EventOption;
    }
): Promise<MultiMediaItem["name"]> {
    const { resource, resource_uuid, code, extension, created_by } = mediaData;
    assertMediaField(getMultiMediaField(resource, code));
    const exists = core.cache.core.get<{ uuid: ResourceUUID }>(resource)?.some(function (item) {
        return item.uuid === resource_uuid;
    });
    if (!exists) {
        throw `${resource} with uuid ${resource_uuid} not found`;
    }
    const name = createMultiMediaName();
    await hook["file/media/create-file"](
        buffer,
        {
            type: code,
            name,
            resource,
            uuid: resource_uuid,
            extension,
            resize: true,
            created_by
        },
        {
            skip_type_check: true,
            ...(options?.rebuild_cache !== undefined ? { rebuild_cache: options.rebuild_cache } : {}),
            event: options?.event ?? false
        }
    );
    return name;
}
