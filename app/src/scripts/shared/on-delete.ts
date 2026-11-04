import type { EventHookOptions, Field, ResourceIdentifier, ResourceUUID } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import { StatusError } from "@src/scripts/shared/status.js";

/**
 * what happens to the items pointing at an item that is deleted - by the `on_delete` of their relation field:
 * `restrict` refuses the delete while something points at it, `cascade` deletes those items first, `nullify` takes
 * the reference out. a field without `on_delete` does nothing, as before
 */

type Pointing = { field: Field; uuid: ResourceUUID[] };

/**
 * 
 */
function getPointing(resourceCode: ResourceIdentifier, uuid: ResourceUUID): Pointing[] {
    const fields = (core.cache.core.get<Field>("field") ?? []).filter(item =>
        item.source_resource === resourceCode &&
        (item.type === "select" || item.type === "multi_select") &&
        item.on_delete
    );
    return fields.map(function (field) {
        const items = (core.cache.core.get(field.resource as string) as unknown as Record<string, unknown>[] | null) ?? [];
        const pointing = items.filter(function (item) {
            const value = item[field.code];
            const list = Array.isArray(value) ? value : [value];
            return list.some(entry => entry === uuid || (entry && typeof entry === "object" && (entry as { uuid?: unknown }).uuid === uuid));
        }).map(item => item.uuid as ResourceUUID);
        return { field, uuid: pointing };
    }).filter(item => item.uuid.length > 0);
}

/** 
 * refuses the delete if a field with `restrict` points at the item 
 */
export function assertDeleteAllowed(resourceCode: ResourceIdentifier, uuid: ResourceUUID): void {
    const restricting = getPointing(resourceCode, uuid).filter(item => item.field.on_delete === "restrict");
    if (restricting.length > 0) {
        throw new StatusError(409, "in_use", `still in use: ${restricting.map(item => `${item.uuid.length} × ${item.field.resource}.${item.field.code}`).join(", ")}`);
    }
}

/** 
 * deletes or clears what points at the item - before the item itself is deleted 
 */
export async function applyOnDelete(
    resourceCode: ResourceIdentifier,
    uuid: ResourceUUID,
    remove: (uuid: ResourceUUID, resource: ResourceIdentifier) => Promise<void>,
    options?: EventHookOptions
): Promise<void> {
    for (const { field, uuid: pointing } of getPointing(resourceCode, uuid)) {
        switch (field.on_delete) {
            case "cascade":
                for (const item of pointing) {
                    // it may be gone already, through another field pointing at it
                    if ((core.cache.core.get(field.resource as string) as unknown as { uuid: string }[] | null)?.some(entry => entry.uuid === item)) {
                        await remove(item, field.resource);
                    }
                }
                break;
            case "nullify":
                if (field.type === "select") {
                    for (const item of pointing) {
                        await database.shared.data.updateProperty(field.resource, item, field.code, null);
                    }
                } else {
                    await database.resource_has_resource.all.clearBySourceResourceAndCodeAndTarget(field.resource, field.code, resourceCode, uuid);
                }
                for (const item of pointing) {
                    await core.cache.core.setCustomResourceItem(field.resource, item);
                }
                break;
        }
    }
    void options;
}
