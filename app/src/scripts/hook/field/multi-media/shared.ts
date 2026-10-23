import type { Field, ResourceIdentifier } from "@src/types/index.js";

import { get } from "@src/scripts/core/cache/core.js";

/**
 * the name of an image of a `multi_media` field - the time of the upload first, so the names order the
 * images, then a random part, so two uploads of the same millisecond do not collide. no underscore, as
 * that separates the name of a resized version from its size
 */
export const multiMediaNamePattern = /^\d{13}-[0-9a-f]{8}$/;

export function createMultiMediaName(): string {
    return `${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
}

/**
 * the `multi_media` field of a resource by its code
 */
export function getMultiMediaField(resource: ResourceIdentifier, code: string): Field {
    const field = get<Field>("field")?.find(function (item) {
        return item.resource === resource && item.code === code;
    });
    if (!field) {
        throw `field ${code} of resource ${resource} not found`;
    }
    if (field.type !== "multi_media") {
        throw `field ${code} of resource ${resource} is no multi_media field`;
    }
    return field;
}
