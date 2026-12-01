import type { ResourceIdentifier, ResourceUUID, Setting } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";

import { getEventContext } from "./context.js";
import {
    getChanges,
    getLabel,
    normalize,
    recordEvent,
    takeSnapshot,
    toSnapshot
} from "./shared.js";

type HookFunction = (...args: any[]) => Promise<any>;

type EventAction = "create" | "update" | "delete";

/**
 * how to tell from the arguments and the result of a hook which record it wrote - the defaults fit
 * the shape most hooks share: `create(data)` returns the record, `update(data)` takes it with its
 * uuid, `delete(uuid)` takes the uuid alone
 */
interface EventWrapDefinition {
    /** the resource of the record, taken from the arguments where a hook serves several (member templates) */
    resource: ResourceIdentifier | ((args: any[]) => ResourceIdentifier);
    /**
     * the uuid of the record the hook wrote, stored as `resource_uuid` of the event
     */
    uuid?: (args: any[], result: any) => ResourceUUID | null | undefined;
    /** the properties an update was handed - null compares every property of the record */
    keys?: (args: any[]) => string[] | null;
    /** the state of the record to compare, defaults to the record in the core cache */
    snapshot?: (resource: ResourceIdentifier, uuid: ResourceUUID) => Record<string, unknown> | null;
    /** who triggered it, defaults to `created_by` / `updated_by` of the dataset - otherwise the event context */
    created_by?: (args: any[]) => ResourceUUID | null | undefined;
}

function isRecord(value: unknown): value is Record<string, any> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function uuidDefault(action: EventAction, args: any[], result: any): ResourceUUID | null {
    const [first] = args;
    if (action === "create" && isRecord(result) && typeof result.uuid === "string") {
        return result.uuid;
    }
    if (typeof first === "string") {
        return first;
    }
    return isRecord(first) && typeof first.uuid === "string" ? first.uuid : null;
}

function createdByDefault(action: EventAction, args: any[]): ResourceUUID | null {
    const [first] = args;
    if (!isRecord(first)) {
        return null;
    }
    const value = action === "create" ? first.created_by : action === "update" ? first.updated_by : null;
    return typeof value === "string" ? value : null;
}

/**
 * the uuid of the record a hook wrote - see `EventWrapDefinition["uuid"]`.
 *
 * called twice per hook call: before the hook ran, without a result, to find the record whose state
 * an update or a delete starts from, and after it with its result, which is the only place the uuid
 * of a created record is known from. null if the record can not be told, then no event is recorded
 */
function locateRecord(
    action: EventAction,
    definition: EventWrapDefinition,
    /** the arguments the hook was called with */
    args: any[],
    /** what the hook returned - undefined as long as it did not run yet */
    result: any
): ResourceUUID | null {
    const uuid = definition.uuid
        ? definition.uuid(args, result)
        : uuidDefault(action, args, result);
    return uuid ?? null;
}

/**
 * the state of a record, taken before and after the hook ran: an update compares both to tell what it
 * changed, a delete takes the name of what it deleted from the one before (see `getLabel`). read from
 * the core cache unless the definition reads it from elsewhere (e.g. a setting, see `settingEvent`).
 * null without a uuid to look the record up by, or if it is not found
 */
function snapshotRecord(
    definition: EventWrapDefinition,
    resource: ResourceIdentifier,
    uuid: ResourceUUID | null
): Record<string, unknown> | null {
    if (!uuid) {
        return null;
    }
    return definition.snapshot
        ? definition.snapshot(resource, uuid)
        : takeSnapshot(resource, uuid);
}

/**
 * records the `create`, `update` or `delete` of a record for a hook that does not do so on its own -
 * the hooks of the standard resources are wrapped with it where the hooks are listed. an update records the
 * properties it changed with their values before and after, see `getChanges`
 */
export function withEvent<F extends HookFunction>(
    action: EventAction,
    definition: EventWrapDefinition,
    hookFunction: F
): F {
    return async function (...args: Parameters<F>) {
        if (getEventContext()?.disabled) {
            return await hookFunction(...args);
        }
        const resource = typeof definition.resource === "function"
            ? definition.resource(args)
            : definition.resource;
        const before = action === "create"
            ? null
            : snapshotRecord(definition, resource, locateRecord(action, definition, args, undefined));
        const result = await hookFunction(...args);
        const uuid = locateRecord(action, definition, args, result);
        if (!uuid) {
            return result;
        }
        const createdBy = definition.created_by
            ? definition.created_by(args)
            : createdByDefault(action, args);
        const eventBase = {
            resource,
            resource_uuid: uuid,
            ...(createdBy ? { created_by: createdBy } : {})
        };
        switch (action) {
            case "create":
                await recordEvent({ ...eventBase, event: "create" });
                break;
            case "update": {
                const after = snapshotRecord(definition, resource, uuid);
                const keys = definition.keys
                    ? definition.keys(args)
                    : isRecord(args[0]) ? Object.keys(args[0]) : null;
                const change = getChanges(
                    before,
                    after,
                    keys ?? [...Object.keys(before ?? {}), ...Object.keys(after ?? {})]
                );
                await recordEvent({
                    ...eventBase,
                    event: "update",
                    data: Object.keys(change).length > 0 ? { change } : null,
                    skip_without_data: true
                });
                break;
            }
            case "delete": {
                const label = getLabel(before);
                await recordEvent({
                    ...eventBase,
                    event: "delete",
                    data: label ? { label } : null
                });
                break;
            }
        }
        return result;
    } as F;
}

/**
 * the definition for a setting hook: the setting is recorded as resource `setting` with its path as
 * uuid (e.g. `core.access`), and every property of it is compared
 */
export function settingEvent(
    path: [keyof Setting, string],
    createdBy?: (args: any[]) => ResourceUUID | null | undefined
): EventWrapDefinition {
    return {
        resource: "setting",
        uuid: () => path.join("."),
        keys: () => null,
        snapshot: function () {
            try {
                const value = (core.cache.core.get<Setting>("setting") as Record<string, any>)?.[path[0]]?.[path[1]];
                return isRecord(value) ? toSnapshot(value) : { value: normalize(value) };
            } catch {
                return null;
            }
        },
        ...(createdBy ? { created_by: createdBy } : {})
    };
}
