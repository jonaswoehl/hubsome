import type {
    Event,
    EventFilter,
    EventInsert,
    EventRaw,
    EventUpdate,
    ResourceIdentifier,
    ResourceUUID
} from "@types";
import type { GroupByValid } from "@src/scripts/shared/date.js";
import type { DateRangeSelector } from "./all.js";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";

export async function create(eventData: EventInsert): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
        resource,
        resource_uuid,
        event,
        source = "core",
        data = null,
        created_by = null
    } = eventData;
    await connection.query(
        "INSERT INTO event (uuid, resource, resource_uuid, event, source, data, created_by) VALUES ($1, $2, $3, $4, $5, $6, $7)",
        [
            uuid,
            resource,
            resource_uuid,
            event,
            source,
            data ? JSON.stringify(data) : null,
            created_by
        ]
    );
    return uuid;
}

export async function update(
    uuid: ResourceUUID,
    eventData: EventUpdate
): Promise<void> {
    const eventCurrent = await get(uuid);
    if (!eventCurrent) {
        throw `event with uuid ${uuid} not found`;
    }
    const event = eventData.event ?? eventCurrent.event;
    const data = eventData.data === undefined ? eventCurrent.data : eventData.data;
    await connection.query(
        "UPDATE event SET event = $1, data = $2 WHERE uuid = $3",
        [event, data ? JSON.stringify(data) : null, uuid]
    );
}

export async function remove(uuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM event WHERE uuid = $1", [uuid]);
}

/**
 * deletes the events of a resource - only the ones of `source` if given
 */
export async function removeByResource(
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    source?: Event["source"] | null
): Promise<void> {
    if (source) {
        await connection.query(
            "DELETE FROM event WHERE resource = $1 AND resource_uuid = $2 AND source = $3",
            [resource, resourceUuid, source]
        );
        return;
    }
    await connection.query(
        "DELETE FROM event WHERE resource = $1 AND resource_uuid = $2",
        [resource, resourceUuid]
    );
}

/**
 * the events of a resource, the newest first
 */
export async function list(
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    filter?: EventFilter
): Promise<EventRaw[]> {
    const condition = ["resource = $1", "resource_uuid = $2"];
    const value: any[] = [resource, resourceUuid];
    if (filter?.source) {
        value.push(filter.source);
        condition.push(`source = $${value.length}`);
    }
    if (filter?.event) {
        value.push(Array.isArray(filter.event) ? filter.event : [filter.event]);
        condition.push(`event = ANY($${value.length})`);
    }
    let query = `SELECT * FROM event WHERE ${condition.join(" AND ")} ORDER BY created_at DESC, id DESC`;
    if (filter?.limit && Number.isInteger(filter.limit) && filter.limit > 0) {
        value.push(filter.limit);
        query += ` LIMIT $${value.length}`;
    }
    const result = await connection.query<EventRaw>(query, value);
    return result.rows;
}

export async function get(uuid: ResourceUUID): Promise<EventRaw | null> {
    const result = await connection.query<EventRaw>(
        "SELECT * FROM event WHERE uuid = $1",
        [uuid]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function getByResource(
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID
): Promise<EventRaw[] | null>;
export async function getByResource(
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    groupBy: GroupByValid
): Promise<Record<string, EventRaw[]> | null>;
export async function getByResource(
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    groupBy?: GroupByValid
): Promise<EventRaw[] | Record<string, EventRaw[]> | null> {
    const result = await connection.query<EventRaw>(
        "SELECT * FROM event WHERE resource = $1 AND resource_uuid = $2",
        [resource, resourceUuid]
    );
    return result.rows.length > 0
        ? groupBy
            ? shared.date.group<EventRaw>(result.rows, groupBy)
            : result.rows
        : null;
}

export async function getByResourceAndDate(
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    selector: DateRangeSelector,
    groupBy?: GroupByValid
): Promise<EventRaw[] | null>;
export async function getByResourceAndDate(
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    selector: DateRangeSelector,
    groupBy?: GroupByValid
): Promise<Record<string, EventRaw[]> | null>;
export async function getByResourceAndDate(
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    selector: DateRangeSelector,
    groupBy?: GroupByValid
): Promise<EventRaw[] | Record<string, EventRaw[]> | null> {
    let timeQuery;
    switch (selector) {
        case "previous_month":
            timeQuery =
                "EXTRACT(YEAR FROM created_at) = EXTRACT(YEAR FROM CURRENT_DATE - INTERVAL '1 month') AND EXTRACT(MONTH FROM created_at) = EXTRACT(MONTH FROM CURRENT_DATE - INTERVAL '1 month')";
            break;
        case "current_month":
            timeQuery =
                "EXTRACT(YEAR FROM created_at) = EXTRACT(YEAR FROM CURRENT_DATE) AND EXTRACT(MONTH FROM created_at) = EXTRACT(MONTH FROM CURRENT_DATE)";
            break;
    }
    const result = await connection.query<EventRaw>(
        `SELECT * FROM event WHERE resource = $1 AND resource_uuid = $2 AND ${timeQuery}`,
        [resource, resourceUuid]
    );
    return result.rows.length > 0
        ? groupBy
            ? shared.date.group(result.rows, groupBy)
            : result.rows
        : null;
}
