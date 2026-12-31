import type { Field, File, ResourceIdentifier, ResourceUUID, Resource } from "@src/types/index.js";

import fs from "node:fs/promises";
import http from "node:http";
import https from "node:https";
import path from "node:path";
import sharp from "sharp";

import * as config from "@src/config.js";
import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import { cacheMedia } from "@src/scripts/core/cache/media.js";
import { isMediaTypeReserved } from "@src/scripts/file/media-type.js";
import { createMediaPathRelative, createPathRelative, getMediaSizeName, makePathAbsolute, parseMediaName, parseMediaPath } from "@src/scripts/file/utility.js";
import { recordEvent } from "@src/scripts/hook/event/shared.js";
import { getItemMedia } from "@src/scripts/member-access/item.js";
import { getAssetRoot } from "@src/scripts/shared/asset-version.js";
import { parsePublicUrl, publicLookup } from "@src/scripts/shared/network.js";
import { StatusError } from "@src/scripts/shared/status.js";

/**
 * the images of an item - its cover, its avatar, its media fields - as the tools of an ai list, set and delete them: the
 * mcp server and the assistant of the backend alike
 */

/** the formats an image is taken in, as sharp names them, with their extension */
const extensionByFormat: Record<string, string> = { 
    jpeg: "jpg", 
    png: "png", 
    webp: "webp", 
    gif: "gif", 
    svg: "svg", 
    heif: "avif" 
};

/** the files of a theme that are listed as images */
const assetExtension = [...Object.values(extensionByFormat), "jpeg"].map(item => `.${item}`);

/** whether the caller may read the item an image is copied from */
export type ImageReadable = (resource: ResourceIdentifier, uuid: ResourceUUID) => boolean | Promise<boolean>;

export type ImageType = {
    /** `cover`, `avatar` or the code of a media field */
    type: string;
    /** a `multi_media` field - an image is added to it, not replaced */
    multiple: boolean;
};

/** how the parameter `source` is explained to a model */
export const imageSourceDescription = "the image: a path on this website (/media/… or /assets/…, e.g. the src of an image card), a public https url, or a data uri (data:image/png;base64,…). list_media names the paths there are";

/** how the parameter `type` is explained to a model */
export const imageTypeDescription = "cover for a page or a post, avatar for an item of a custom resource, or the code of a field of the type media or multi_media";

/**
 * the images an item of a resource can have - the cover of a page or a post, the avatar of a custom resource and the
 * media fields, but for those excluded from the api
 */
export function getImageType(resource: ResourceIdentifier): ImageType[] {
    const field = (core.cache.core.get<Field>("field") ?? [])
        .filter(item => item.resource === resource && !item.api_exclude && ["media", "multi_media"].includes(item.type) && !isMediaTypeReserved(item.code))
        .map(item => ({ type: item.code, multiple: item.type === "multi_media" }));
    const own = ["page", "post"].includes(resource)
        ? "cover"
        : (core.cache.core.get<Resource>("resource") ?? []).some(item => item.code === resource) ? "avatar" : null;
    return [...(own ? [{ type: own, multiple: false }] : []), ...field.filter(item => item.type !== own)];
}

/**
 * the codes of the fields of a resource that are excluded from the api
 */
function getFieldExcluded(resource: ResourceIdentifier): string[] {
    return (core.cache.core.get<Field>("field") ?? [])
        .filter(item => item.resource === resource && item.api_exclude)
        .map(item => item.code);
}

/**
 * the images of an item by their type, each with its name and urls - without those of fields excluded from the api
 */
export function getItemImage(resource: ResourceIdentifier, uuid: ResourceUUID): ReturnType<typeof getItemMedia> | null {
    const excluded = getFieldExcluded(resource);
    const entry = Object.entries(getItemMedia(resource, uuid)).filter(([type]) => !excluded.includes(type));
    return entry.length > 0 ? Object.fromEntries(entry) : null;
}

/** the images of an item by their type, each with the path it is served at - which `source` takes as well */
type ImagePath = Record<string, { name: string; path: string }[]>;

export type ImageListFilter = {
    resource?: ResourceIdentifier | undefined;
    uuid?: ResourceUUID | undefined;
    type?: string | undefined;
};

/** how the parameters of `list_media` are explained to a model */
export const imageListDescription = {
    tool: "Lists the images of this website by the item they belong to, paged. With resource and uuid those of one item - also the types it has no image of yet, as empty lists. With asset the images of the theme instead. A path is taken as source by set_item_media.",
    uuid: "only the images of this item - needs resource",
    type: "only images of this type, e.g. cover",
    asset: "true for the images of the theme (/assets/…), which belong to no item - the other filters do not apply"
};

/**
 * the items with an image and their images, of the resources and items the caller may read. an item asked for by its
 * uuid is there without an image as well, with an empty list for each type it can have
 */
export async function listItemImage(
    filter: ImageListFilter,
    access: {
        resource: ResourceIdentifier[];
        /** the uuids of the items of a resource the caller reaches */
        getReachable: (resource: ResourceIdentifier) => ResourceUUID[] | Promise<ResourceUUID[]>;
        /** the images without those the caller may not see */
        toReadable?: (resource: ResourceIdentifier, media: ImagePath) => ImagePath | null | undefined;
    }
): Promise<{ resource: ResourceIdentifier; uuid: ResourceUUID; media: ImagePath }[]> {
    const { resource, uuid, type } = filter;
    if (uuid && !resource) {
        throw new StatusError(422, "resource_missing", "a uuid needs the resource of the item");
    }
    if (resource && !access.resource.includes(resource)) {
        throw new StatusError(422, "invalid_resource", `there are no images of ${resource} - only of ${access.resource.join(", ") || "none"}`);
    }
    if (resource && type) {
        findImageType(resource, type);
    }
    const all = getImagePathAll();
    const result: { resource: ResourceIdentifier; uuid: ResourceUUID; media: ImagePath }[] = [];
    for (const code of resource ? [resource] : access.resource) {
        const reachable = await access.getReachable(code);
        if (uuid && !reachable.includes(uuid)) {
            throw new StatusError(404, "not_found", `${code} ${uuid} not found`);
        }
        const excluded = getFieldExcluded(code);
        const empty = uuid ? Object.fromEntries(getImageType(code).map(item => [item.type, []])) : {};
        for (const item of uuid ? [uuid] : reachable) {
            const media: ImagePath = Object.fromEntries(
                Object.entries({ ...empty, ...all.get(`${code}/${item}`) })
                    .filter(([key]) => !excluded.includes(key) && (!type || key === type))
            );
            const readable = access.toReadable ? access.toReadable(code, media) : media;
            if (readable && (uuid || Object.keys(readable).length > 0)) {
                result.push({ resource: code, uuid: item, media: readable });
            }
        }
    }
    return result;
}

/**
 * the images of all items by `<resource>/<uuid>`, read in one pass - the best size there is of each
 */
function getImagePathAll(): Map<string, ImagePath> {
    const sizeAll = getMediaSizeName(core.cache.core.get("setting"));
    const result = new Map<string, ImagePath>();
    for (const [url, file] of cacheMedia) {
        const owner = file.extension === "webp" && file.path ? parseMediaPath(file.path) : null;
        if (!owner) {
            continue;
        }
        const { name, size } = parseMediaName(file.name, sizeAll);
        const key = `${owner.resource}/${owner.uuid}`;
        const media = result.get(key) ?? {};
        const image = media[owner.media_type] ??= [];
        const existing = image.find(item => item.name === name);
        if (!existing) {
            image.push({ name, path: url });
        } else if (!size) {
            existing.path = url;
        }
        result.set(key, media);
    }
    for (const media of result.values()) {
        for (const image of Object.values(media)) {
            image.sort((a, b) => a.name.localeCompare(b.name));
        }
    }
    return result;
}

/**
 * the paths of the images among the assets of the active theme, sorted - without hidden files, which are not served
 */
export async function listAssetImage(): Promise<string[]> {
    const root = path.resolve(getAssetRoot("frontend"));
    // a theme without assets has no such directory
    const entry = await fs.readdir(root, { recursive: true, withFileTypes: true }).catch(() => []);
    return entry
        .filter(item => item.isFile() && assetExtension.includes(path.extname(item.name).toLowerCase()))
        .map(item => path.relative(root, path.join(item.parentPath, item.name)).split(path.sep))
        .filter(segment => !segment.some(item => item.startsWith(".")))
        .map(segment => `/assets/${segment.map(encodeURIComponent).join("/")}`)
        .sort();
}

/**
 * the path of the cover of a page or post for a list - null without one
 */
export function getCoverPath(resource: "page" | "post", uuid: ResourceUUID): string | null {
    const url = `/media${createMediaPathRelative(resource, uuid, "cover")}/cover.webp`;
    return cacheMedia.has(url) ? url : null;
}

/**
 * sets an image of an item: the one there is is replaced, a `multi_media` field gets one more
 */
export async function setItemImage(
    image: { resource: ResourceIdentifier; uuid: ResourceUUID; type: string; source: string; created_by: ResourceUUID },
    isReadable: ImageReadable
): Promise<ReturnType<typeof getItemMedia> | null> {
    const { resource, uuid, type, source, created_by } = image;
    const { multiple } = findImageType(resource, type);
    const { buffer, extension } = await readImage(source, isReadable);
    if (multiple) {
        await hook["field/multi-media/create"](buffer, { resource, resource_uuid: uuid, code: type, extension, created_by }, { event: { created_by } });
    } else {
        await hook["file/media/create-file"](buffer, { resource, uuid, type, extension, resize: true, created_by }, { skip_type_check: true });
    }
    return getItemImage(resource, uuid);
}

/**
 * deletes an image of an item with all its sizes - of a `multi_media` field the one of the name
 */
export async function deleteItemImage(
    image: { resource: ResourceIdentifier; uuid: ResourceUUID; type: string; name?: string | undefined; deleted_by: ResourceUUID }
): Promise<ReturnType<typeof getItemMedia> | null> {
    const { resource, uuid, type, name, deleted_by } = image;
    const { multiple } = findImageType(resource, type);
    const existing = getItemMedia(resource, uuid)[type] ?? [];
    if (multiple && !name) {
        throw new StatusError(422, "name_missing", `${type} holds several images - give the name of the one to remove: ${existing.map(item => item.name).join(", ") || "it has none"}`);
    }
    if (existing.length === 0 || (multiple && !existing.some(item => item.name === name))) {
        throw new StatusError(404, "not_found", `${resource} ${uuid} has no image ${multiple ? `${name} in ${type}` : type}`);
    }
    if (multiple) {
        await hook["field/multi-media/delete"](resource, uuid, type, name as string);
        await recordEvent({ 
            resource, 
            resource_uuid: uuid, 
            event: "media/delete", 
            created_by: deleted_by, 
            data: { 
                type 
            } 
        });
    } else {
        await hook["file/media/delete-for-resource"](resource, uuid, type, { event: { created_by: deleted_by } });
    }
    return getItemImage(resource, uuid);
}

/**
 * 
 */
function findImageType(resource: ResourceIdentifier, type: string): ImageType {
    const all = getImageType(resource);
    const found = all.find(item => item.type === type);
    if (!found) {
        throw new StatusError(422, "invalid_type", `${resource} has no image of the type ${type} - it has ${all.map(item => item.type).join(", ") || "none"}`);
    }
    return found;
}

/**
 * the image a source names, with the extension of what it really is - whatever its name or its server says
 */
export async function readImage(source: string, isReadable: ImageReadable): Promise<{ buffer: Buffer; extension: string }> {
    const buffer = await readSource(source.trim(), isReadable);
    if (buffer.length > config.file.media.import.size_limit) {
        throw new StatusError(413, "image_too_large", `the image is larger than ${config.file.media.import.size_limit / 1_000_000} MB`);
    }
    // an image of an iPhone (heic) is a heif as well, but can not be read - only an avif can
    const format = await sharp(buffer).metadata().then(item => (item.format === "heif" && item.compression !== "av1" ? null : item.format), () => null);
    const extension = format ? extensionByFormat[format] : undefined;
    if (!extension) {
        throw new StatusError(422, "invalid_image", `the source is no image - it takes ${Object.values(extensionByFormat).join(", ")}`);
    }
    return { buffer, extension };
}

/**
 * 
 */
async function readSource(source: string, isReadable: ImageReadable): Promise<Buffer> {
    if (/^data:/i.test(source)) {
        const data = source.match(/^data:image\/[\w.+-]+;base64,/i);
        if (!data) {
            throw new StatusError(422, "invalid_source", "a data uri has to hold an image as base64 (data:image/png;base64,…)");
        }
        return Buffer.from(source.slice(data[0].length), "base64");
    }
    const pathLocal = toPathLocal(source);
    if (pathLocal === null) {
        return await download(source);
    }
    const file = pathLocal.startsWith("/assets/")
        ? getAssetFile(pathLocal.slice("/assets/".length))
        : await getMediaFile(pathLocal, isReadable);
    const stat = file ? await fs.stat(file).catch(() => null) : null;
    if (!file || !stat?.isFile()) {
        throw new StatusError(404, "image_not_found", `there is no image ${pathLocal} on this website`);
    }
    if (stat.size > config.file.media.import.size_limit) {
        throw new StatusError(413, "image_too_large", `the image is larger than ${config.file.media.import.size_limit / 1_000_000} MB`);
    }
    return await fs.readFile(file);
}

/**
 * the path of a source on this website, decoded and without its query - null for the address of another one
 */
function toPathLocal(source: string): string | null {
    const root = core.cache.core.get("setting")?.core?.link?.root?.url;
    const base = root && URL.canParse(root) ? new URL(root) : null;
    // `//host/…` is the address of another website as well
    if (!source.startsWith("/") || source.startsWith("//")) {
        if (!base || !URL.canParse(source) || new URL(source).host !== base.host) {
            return null;
        }
    }
    try {
        return path.posix.normalize(decodeURIComponent(new URL(source, "http://localhost").pathname));
    } catch {
        throw new StatusError(422, "invalid_source", "the path of the image is invalid");
    }
}

/**
 * a file of the assets of the active theme - what `/assets` serves, so no hidden files. null outside of them
 */
function getAssetFile(subpath: string): string | null {
    const root = path.resolve(getAssetRoot("frontend"));
    const file = path.resolve(root, subpath);
    return file.startsWith(root + path.sep) && !subpath.split("/").some(item => item.startsWith(".")) ? file : null;
}

/**
 * a media file by its path, in the best quality there is: the original of a size. null if there is none, or it belongs
 * to an item the caller may not read
 */
async function getMediaFile(pathMedia: string, isReadable: ImageReadable): Promise<string | null> {
    const file = cacheMedia.get(pathMedia);
    if (!file) {
        return null;
    }
    // the favicon and the banner of the website belong to no item
    const owner = parseMediaPath(file.path);
    if (owner && !(await isReadable(owner.resource, owner.uuid))) {
        return null;
    }
    const { name } = parseMediaName(file.name, getMediaSizeName(core.cache.core.get("setting")));
    const original: File | undefined = cacheMedia.get(`/media${file.path}/${name}.png`);
    return makePathAbsolute(createPathRelative(original?.config?.original ? original : file), "media");
}

/**
 * downloads an image from a public address - every connection resolves its host itself and is refused unless it is
 * public, redirects included
 */
async function download(source: string): Promise<Buffer> {
    const signal = AbortSignal.timeout(config.file.media.import.download_timeout_ms);
    let address = source;
    for (let count = 0; count <= config.file.media.import.redirect_limit; count++) {
        const result = await request(parsePublicUrl(address), signal);
        if (Buffer.isBuffer(result)) {
            return result;
        }
        address = result.location;
    }
    throw new StatusError(422, "download_failed", "the image could not be downloaded: too many redirects");
}

/**
 * 
 */
function request(url: URL, signal: AbortSignal): Promise<Buffer | { location: string }> {
    return new Promise(function (resolve, reject) {
        const fail = (reason: string) => reject(new StatusError(422, "download_failed", `the image could not be downloaded: ${reason}`));
        const onError = (error: Error) => fail(signal.aborted ? "it took too long" : error.message);
        const client = url.protocol === "https:" ? https : http;
        client.get(url, { lookup: publicLookup, signal, headers: { accept: "image/*", "user-agent": "hubsome" } }, function (response) {
            const status = response.statusCode ?? 0;
            const { location } = response.headers;
            if (status >= 300 && status < 400 && location) {
                response.destroy();
                if (!URL.canParse(location, url.href)) {
                    return fail("invalid redirect");
                }
                return resolve({ location: new URL(location, url).href });
            }
            if (status !== 200) {
                response.destroy();
                return fail(`status ${status}`);
            }
            const chunk: Buffer[] = [];
            let size = 0;
            response.on("error", onError);
            response.on("data", function (data: Buffer) {
                size += data.length;
                if (size > config.file.media.import.size_limit) {
                    fail(`it is larger than ${config.file.media.import.size_limit / 1_000_000} MB`);
                    response.destroy();
                    return;
                }
                chunk.push(data);
            });
            response.on("end", () => resolve(Buffer.concat(chunk)));
        }).on("error", onError);
    });
}
