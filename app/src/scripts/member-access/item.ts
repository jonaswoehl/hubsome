import type { Field, MemberAccess } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { cacheMedia } from "@src/scripts/core/cache/media.js";
import { createMediaUrlPath, getMediaSizeName, parseMediaName, parseMediaPath } from "@src/scripts/file/utility.js";
import { recordInternalProperty, recordMetaProperty, recordTimestampProperty } from "@src/scripts/hook/utility/filter-internal-property.js";
import database from "@src/scripts/database/index.js";
import { withoutEditorCardMarkData } from "@src/scripts/editor/card-asset.js";
import { isMemberTemplate } from "@src/scripts/session/member-template.js";
import { hasPublication } from "@src/scripts/shared/visibility.js";

import { getMemberAccess, isCustomResource, isFieldAllowed } from "./rules.js";

/**
 * an item as a member token gets it: flat, with every relation as its uuid (a relation to many as
 * `[{ uuid, data }]`), only the fields the member may read, the media of the item by type - the same shape a member
 * sends back on create and update
 */

/**
 * properties of a cached item that are not data of the item - those no reader gets, and the password and the
 * temporary data of a listener on top. who wrote the item stays: the app and the rules read `created_by`
 */
const propertyInternal: ReadonlySet<string> = new Set([...recordInternalProperty, "password", "_tmp"]);

function getFields(resource: string): Field[] {
    return (core.cache.core.get<Field>("field") ?? []).filter(item => item.resource === resource);
}

function uuidOf(value: unknown): string | null {
    if (typeof value === "string") {
        return value;
    }
    if (value && typeof value === "object" && typeof (value as { uuid?: unknown }).uuid === "string") {
        return (value as { uuid: string }).uuid;
    }
    return null;
}

/** when a media file was written last - a replaced one keeps its record, a new one has its own */
function getFileTime(file: { created_at?: unknown; updated_at?: unknown }): number {
    const time = new Date(String(file.updated_at ?? file.created_at ?? 0)).getTime();
    return Number.isFinite(time) ? time : 0;
}

/**
 * when the media of each item of a resource changed last, by uuid - the change feed counts a new image as a change of
 * its item, which itself stays as it was
 */
export function getMediaTimeByItem(resource: string): Map<string, number> {
    const result = new Map<string, number>();
    for (const file of cacheMedia.values()) {
        const media = file.path ? parseMediaPath(file.path) : null;
        if (media?.resource !== resource) {
            continue;
        }
        result.set(media.uuid, Math.max(result.get(media.uuid) ?? 0, getFileTime(file)));
    }
    return result;
}

/** 
 * the media of an item by type (or field code) - each with the urls of its sizes. the urls carry the time the file was
 * written (`?v=`), so a new image under the same name has a new url and no client keeps showing the old one
 */
export function getItemMedia(resource: string, uuid: string): Record<string, { name: string; url: string | null; size: Record<string, string> }[]> {
    const setting = core.cache.core.get("setting");
    const root = setting?.core?.link?.root?.url ?? "";
    const sizeAll = getMediaSizeName(setting);
    const result: Record<string, Map<string, { name: string; url: string | null; size: Record<string, string> }>> = {};
    for (const file of cacheMedia.values()) {
        if (file.extension !== "webp") {
            continue;
        }
        const media = file.path ? parseMediaPath(file.path) : null;
        if (media?.resource !== resource || media.uuid !== uuid) {
            continue;
        }
        const { name, size } = parseMediaName(file.name, sizeAll);
        if (!name) {
            continue;
        }
        const byName = result[media.media_type] ??= new Map();
        const entry = byName.get(name) ?? { name, url: null, size: {} };
        const url = `${root}${createMediaUrlPath(file)}?v=${getFileTime(file).toString(36)}`;
        if (size) {
            entry.size[size] = url;
        } else {
            entry.url = url;
        }
        byName.set(name, entry);
    }
    return Object.fromEntries(Object.entries(result).map(([type, byName]) => [type, [...byName.values()].sort((a, b) => a.name.localeCompare(b.name))]));
}

/**
 * the item for a member token
 */
export function toMemberItem(resource: string, item: Record<string, unknown>, rule: MemberAccess | null): Record<string, unknown> {
    const fields = new Map(getFields(resource).map(field => [field.code, field]));
    const output: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(withoutEditorCardMarkData(item))) {
        if (propertyInternal.has(key) || !isFieldAllowed(resource, rule, key, "read")) {
            continue;
        }
        const field = fields.get(key);
        if (field?.type === "select") {
            output[key] = value === null || value === undefined ? null : uuidOf(value);
        } else if (field?.type === "multi_select") {
            output[key] = (Array.isArray(value) ? value : []).map(entry => {
                const uuid = uuidOf(entry);
                const data = entry && typeof entry === "object" ? (entry as { field_data?: unknown }).field_data : undefined;
                return data && typeof data === "object" && Object.keys(data).length > 0 ? { uuid, data } : { uuid };
            }).filter(entry => entry.uuid);
        } else if (field?.type === "media" || field?.type === "multi_media") {
            continue;
        } else if (value && typeof value === "object" && !Array.isArray(value) && !(value instanceof Date) && "uuid" in value) {
            // a native relation the cache resolved, e.g. `business` of a member - kept as its uuid
            output[key] = uuidOf(value);
        } else {
            output[key] = value;
        }
    }
    if (typeof item.uuid === "string") {
        output.media = getItemMedia(resource, item.uuid);
    }
    return output;
}

/** 
 * the relation fields of a resource, by code 
 */
export function getRelationFields(resource: string): Map<string, Field & { source_resource: string }> {
    return new Map(getFields(resource)
        .filter((field): field is Field & { source_resource: string } => (field.type === "select" || field.type === "multi_select") && Boolean(field.source_resource))
        .map(field => [field.code, field]));
}

/** 
 * a stored item as data a rule evaluates - relations as uuids, as a member sends them 
 */
export function toRelationUuids(resource: string, item: Record<string, unknown>): Record<string, unknown> {
    const relation = getRelationFields(resource);
    return Object.fromEntries(Object.entries(item).map(([key, value]) => {
        const field = relation.get(key);
        if (!field) {
            return [key, value];
        }
        return [key, field.type === "select" ? getReferencedUuids(value).at(0) ?? null : getReferencedUuids(value)];
    }));
}

/** the base columns of `member` and the resources on the member template a member may send */
const columnMemberWritable = ["first_name", "last_name", "gender_uuid", "email"];

/** 
 * every field code of a resource a member may send 
 */
export function getWritableKeys(resource: string): Set<string> {
    const keys = new Set(getFields(resource).filter(field => field.type !== "media" && field.type !== "multi_media").map(field => field.code));
    if (isMemberTemplate(resource)) {
        columnMemberWritable.forEach(column => keys.add(column));
    }
    // whether an item is published is written where a rule names it, of every resource - a custom one as well
    if (isCustomResource(resource) && hasPublication(resource)) {
        keys.add("published");
    }
    // a resource of hubsome is written in its columns as well - whether a member may is up to the rule (`isFieldAllowed`)
    const column = (database as unknown as Record<string, { setup?: { column?: Record<string, unknown> } }>)[resource]?.setup?.column;
    if (column && !isMemberTemplate(resource) && !isCustomResource(resource)) {
        for (const name of Object.keys(column)) {
            if (name !== "uuid" && !recordMetaProperty.has(name) && !recordTimestampProperty.has(name)) {
                keys.add(name);
            }
        }
    }
    return keys;
}

/**
 * whether a member may write a key of a resource as an item is created or changed: a field, or a column the member
 * may send, as far as the rule lets them - the member api and the listeners under enforce alike
 */
export function isKeyWritable(resource: string, key: string, action: "create" | "update"): boolean {
    return getWritableKeys(resource).has(key) && isFieldAllowed(resource, getMemberAccess(resource).rule, key, action);
}

/** 
 * the uuids a relation value points at - a uuid, a list of them, or `[{ uuid, data }]` 
 */
export function getReferencedUuids(value: unknown): string[] {
    const list = Array.isArray(value) ? value : value === null || value === undefined || value === "" ? [] : [value];
    return list.map(uuidOf).filter((uuid): uuid is string => Boolean(uuid));
}
