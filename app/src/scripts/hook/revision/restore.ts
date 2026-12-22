import type { Field, ResourceUUID, SharedTemplate } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database, { getDatabaseModule } from "@src/scripts/database/index.js";
import patch from "@src/scripts/hook/shared/patch.js";
import { StatusError } from "@src/scripts/shared/status.js";
import { columnKept, takeRevision } from "./shared.js";

/**
 * brings a version of an item back - as a new change on top, so the state before it stays a version as
 * well. whether the item is published and its address (slug, or the id of a template) stay as they are now, and so do
 * its images and translations, which a version does not hold. what it linked to and does not exist anymore is left out
 */
export default async function (
    revisionUuid: ResourceUUID,
    options: { updated_by?: ResourceUUID | null } = {}
): Promise<SharedTemplate> {
    const revision = await database.revision.data.get(revisionUuid);
    if (!revision) {
        throw new StatusError(404, "not_found", `version ${revisionUuid} not found`);
    }
    const { resource, resource_uuid: uuid } = revision;
    const current = await takeRevision(resource, uuid);
    if (!current) {
        throw new StatusError(404, "not_found", `${resource} ${uuid} not found`);
    }
    // a field deleted since is not written, one added since keeps its value
    const known = new Set(Object.keys(current.data));
    const link = new Map<string, string | null>([
        ...(((getDatabaseModule(resource)?.shared as { extendableResources?: { resource: string; code: string }[] })?.extendableResources ?? []).map(item => [item.code, item.resource] as const)),
        ...((core.cache.core.get<Field>("field") ?? []).filter(item => item.resource === resource && item.type === "multi_select").map(item => [item.code, item.source_resource ?? null] as const))
    ]);
    // what names a single item
    const one = new Map<string, string | null>([
        ["page_uuid", "page"],
        ...((core.cache.core.get<Field>("field") ?? []).filter(item => item.resource === resource && item.type === "select").map(item => [item.code, item.source_resource ?? null] as const))
    ]);
    const data: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(revision.data)) {
        if (!known.has(key) || columnKept.includes(key)) {
            continue;
        }
        const target = link.get(key);
        const single = one.get(key);
        if (single && typeof value === "string" && !core.cache.core.findResourceByKey(single, "uuid", value)) {
            data[key] = null;
            continue;
        }
        data[key] = target && Array.isArray(value)
            ? value.filter(item => core.cache.core.findResourceByKey(target, "uuid", typeof item === "string" ? item : (item as { uuid: string }).uuid))
            : value;
    }
    return await patch(uuid, resource, data, { updated_by: options.updated_by ?? null });
}
