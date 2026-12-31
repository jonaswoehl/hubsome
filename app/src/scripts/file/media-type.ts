import type { Field } from "@src/types/index.js";

/**
 * the types of the media of an item - `/media/<resource>/<uuid>/<type>/…`. besides these, a type is the code of a field
 * whose values are files
 */

/** the types hubsome knows itself */
export const mediaTypeValid = ["avatar", "cover", "custom", "favicon", "banner"] as const;

/** the media of the website itself (`/media/core/<type>`) - it belongs to no item */
const mediaTypeCore: readonly string[] = ["favicon", "banner"];

/** the types that are stored in a way of their own, so no field of files can have them as its id */
const mediaTypeReserved: readonly string[] = [...mediaTypeCore, "custom"];

/** the types of the fields whose values are files */
export const mediaFieldType: readonly Field["type"][] = ["media", "multi_media", "file"];

export function isMediaTypeCore(type: string | null | undefined): boolean {
    return mediaTypeCore.includes(type ?? "");
}

export function isMediaTypeReserved(type: string | null | undefined): boolean {
    return mediaTypeReserved.includes(type ?? "");
}

/**
 * throws when a field of files has the id of a reserved type - its images would replace the favicon or the banner of the
 * website, or lie among the files of the item
 */
export function assertMediaField(field: Pick<Field, "code" | "type">): void {
    if (mediaFieldType.includes(field.type) && isMediaTypeReserved(field.code)) {
        throw `a field of the type ${field.type} can not have the id ${field.code} - it is reserved for the media of hubsome (${mediaTypeReserved.join(", ")})`;
    }
}
