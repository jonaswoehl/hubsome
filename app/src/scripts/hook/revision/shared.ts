import type { DatabaseTableDefinition, ExtendableResource, Field, Resource, ResourceIdentifier, ResourceUUID } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database, { getDatabaseModule } from "@src/scripts/database/index.js";
import { diffLines, foldLines, type DiffLine } from "@src/scripts/shared/diff.js";
import { getEventContext } from "../event/context.js";
import * as config from "@src/config.js";
import { getPersonName } from "@src/scripts/shared/issuer.js";

/**
 * whether the changes of the items of a custom resource are kept as versions - switched on per resource (`revision`), and
 * on the blank template only: accounts (the template `member`) would leave personal data behind in them.
 * pages, posts and templates always keep theirs, see hook/index.ts
 */
export function isRevisionActive(resource: ResourceIdentifier): boolean {
    const definition = core.cache.core.get<Resource>("resource")?.find(item => item.code === resource);
    return definition?.template === "shared" && definition.revision === true;
}

/**
 * the table of a resource and how an item of it is read - a custom resource has the one of the blank template
 */
function getSource(resource: ResourceIdentifier): { schema: DatabaseTableDefinition; link: ExtendableResource[]; get: (uuid: ResourceUUID) => Promise<unknown> } | null {
    if (core.cache.core.get<Resource>("resource")?.some(item => item.code === resource && item.template === "shared")) {
        return { schema: database.shared.setup, link: [], get: uuid => database.shared.data.get(uuid, resource) };
    }
    const module = getDatabaseModule(resource);
    const get = module?.data?.get;
    if (!module?.setup || !get) {
        return null;
    }
    return { schema: module.setup, link: (module.shared as { extendableResources?: ExtendableResource[] } | undefined)?.extendableResources ?? [], get: uuid => get(uuid) };
}

/** what a version does not hold: who and when, and what hubsome makes of the content */
const columnIgnored = ["id", "uuid", "created_at", "created_by", "created_by_resource", "updated_at", "updated_by", "updated_by_resource", "default", "html", "css", "js"];

/** files are no values - an image that was replaced can not be brought back by its field */
const fieldIgnored: Field["type"][] = ["media", "multi_media"] as Field["type"][];

/** what stays as it is when a version is brought back: whether the item is online, and its address */
export const columnKept = ["published", "slug", "code"];

/**
 * the state of an item as a version keeps it - its columns, the uuids it links to, the values of its fields
 */
export async function takeRevision(resource: ResourceIdentifier, uuid: ResourceUUID): Promise<{ data: Record<string, unknown>; row: Record<string, unknown> } | null> {
    const source = getSource(resource);
    const row = await source?.get(uuid) as Record<string, unknown> | null;
    if (!source || !row) {
        return null;
    }
    const data: Record<string, unknown> = {};
    for (const column of Object.keys(source.schema.column)) {
        if (!columnIgnored.includes(column)) {
            data[column] = row[column] ?? null;
        }
    }
    for (const { code } of source.link) {
        data[code] = await database.resource_has_resource.all.getBySourceResourceAndCode(resource, uuid, code) ?? [];
    }
    for (const field of (core.cache.core.get<Field>("field") ?? []).filter(item => item.resource === resource)) {
        if (fieldIgnored.includes(field.type)) {
            continue;
        }
        data[field.code] = field.type === "multi_select"
            ? (await database.resource_has_resource.all.getBySourceResourceAndCode(resource, uuid, field.code, true))?.map(item => (item.config && Object.keys(item.config).length > 0 ? { uuid: item.target_resource_uuid, data: item.config } : item.target_resource_uuid)) ?? []
            : row[field.code] ?? null;
    }
    // dates as text and no undefined, as it comes back from the database
    return { data: JSON.parse(JSON.stringify(data)), row };
}

/**
 * a value with the keys of its objects sorted, on every level - jsonb keeps them in an order of its own
 */
function sortKeys(value: unknown): unknown {
    if (Array.isArray(value)) {
        return value.map(sortKeys);
    }
    if (value && typeof value === "object") {
        return Object.fromEntries(Object.keys(value).sort().map(key => [key, sortKeys((value as Record<string, unknown>)[key])]));
    }
    return value;
}

/**
 * whether two states of an item are the same version - whatever the order of the keys of their objects
 */
export function isSameRevision(a: Record<string, unknown>, b: Record<string, unknown>): boolean {
    // switching an item on or off alone is no new version
    const strip = ({ published: _published, ...rest }: Record<string, unknown>) => JSON.stringify(sortKeys(rest));
    return strip(a) === strip(b);
}

/**
 * whether the latest version is what the item is now - not when it changed while no versions were kept
 */
export async function isRevisionCurrent(resource: ResourceIdentifier, uuid: ResourceUUID): Promise<boolean> {
    const [current, latest] = await Promise.all([takeRevision(resource, uuid), database.revision.data.getLatest(resource, uuid)]);
    return Boolean(current && latest && isSameRevision(current.data, latest));
}

/**
 * keeps a version after an update that changed the item. the state before it is kept as well if the latest version is not
 * it - with the first change, or when the item changed while no versions were kept - so there is something to go back to.
 * a version that can not be kept is logged - the update went through already
 * @param target the resource, or null for the one the update names (`shared/update`), which has to be switched on
 */
export function withRevision<F extends (...args: any[]) => Promise<any>>(target: ResourceIdentifier | null, update: F): F {
    return async function (...args: Parameters<F>) {
        const resource = target ?? args[1] as ResourceIdentifier;
        const uuid = (args[0] as { uuid?: string } | undefined)?.uuid;
        const limit = config.app.revision_limit;
        if (!uuid || limit < 1 || (!target && !isRevisionActive(resource))) {
            return await update(...args);
        }
        const before = await takeRevision(resource, uuid).catch(() => null);
        const result = await update(...args);
        try {
            const after = await takeRevision(resource, uuid);
            if (before && after && !isSameRevision(before.data, after.data)) {
                const latest = await database.revision.data.getLatest(resource, uuid);
                if (!latest || !isSameRevision(latest, before.data)) {
                    await database.revision.data.create({
                        resource,
                        resource_uuid: uuid,
                        data: before.data,
                        created_at: (before.row.updated_at ?? before.row.created_at) as Date,
                        created_by: String(before.row.updated_by ?? before.row.created_by ?? "core")
                    });
                }
                await database.revision.data.create({
                    resource,
                    resource_uuid: uuid,
                    data: after.data,
                    created_by: String((args[0] as { updated_by?: string }).updated_by ?? getEventContext()?.created_by ?? after.row.updated_by ?? "core")
                });
                await database.revision.data.trim(resource, uuid, limit);
            }
        } catch (error) {
            console.error(`[revision] the version of ${resource} ${uuid} was not kept`, error);
        }
        return result;
    } as F;
}

/**
 * the versions go with their item - `target` as in `withRevision`, whether they are still kept or not
 */
export function withoutRevision<F extends (...args: any[]) => Promise<any>>(target: ResourceIdentifier | null, remove: F): F {
    return async function (...args: Parameters<F>) {
        const resource = target ?? args[1] as ResourceIdentifier;
        const result = await remove(...args);
        await database.revision.data.removeByResource(resource, args[0] as string).catch(error => console.error(`[revision] the versions of ${resource} ${args[0]} were not deleted`, error));
        return result;
    } as F;
}

/**
 * a value as text, one line per part - the blocks of an editor with their type, a link by the name of what it points at
 */
export function toText(value: unknown): string {
    if (value === null || value === undefined || value === "") {
        return "";
    }
    if (Array.isArray(value) && value.every(item => item && typeof item === "object" && "type" in item && "data" in item)) {
        return value.map(function ({ type, data }: { type: string; data: unknown }) {
            let text = data;
            if (typeof data === "string" && /^\s*[[{]/.test(data)) {
                try {
                    text = JSON.parse(data);
                } catch {
                    // a text that only starts like json
                }
            }
            return `[${type}]\n${typeof text === "string" ? text.trimEnd() : JSON.stringify(text, null, 4)}`;
        }).join("\n");
    }
    if (Array.isArray(value)) {
        return value.map(item => toLabel(item)).join("\n");
    }
    return typeof value === "object" ? JSON.stringify(value, null, 4) : String(value);
}

function toLabel(item: unknown): string {
    const uuid = typeof item === "string" ? item : (item as { uuid?: string } | null)?.uuid;
    if (!uuid) {
        return JSON.stringify(item);
    }
    for (const resource of ["tag", "policy", "collection", "user", "template"]) {
        const found = core.cache.core.findResourceByKey<Record<string, unknown>>(resource, "uuid", uuid);
        if (found) {
            const name = found.name ?? found.title ?? getPersonName(found);
            return String(name || found.code || found.slug || uuid);
        }
    }
    return uuid;
}

export interface RevisionChange {
    /** the column, link or field */
    key: string;
    line: (DiffLine | null)[];
}

/**
 * what differs between two versions, property by property
 */
export function compareRevision(from: Record<string, unknown>, to: Record<string, unknown>): RevisionChange[] {
    const change: RevisionChange[] = [];
    for (const key of new Set([...Object.keys(to), ...Object.keys(from)])) {
        const before = toText(from[key]);
        const after = toText(to[key]);
        if (before !== after) {
            change.push({ key, line: foldLines(diffLines(before, after)) });
        }
    }
    return change;
}
