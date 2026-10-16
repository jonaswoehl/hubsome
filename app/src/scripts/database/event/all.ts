import type { Event, EventRaw, ResourceIdentifier } from "@types";
import type { GroupByValid } from "@src/scripts/shared/date.js";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";

/**
 * the latest events across all resources, the newest first
 */
export async function getLatest(limit: number): Promise<EventRaw[]> {
    const result = await connection.query<EventRaw>(
        "SELECT * FROM event ORDER BY created_at DESC, id DESC LIMIT $1",
        [limit]
    );
    return result.rows;
}

/**
 * deletes every event older than the given number of days
 * @returns how many were deleted
 */
export async function removeOlderThan(days: number): Promise<number> {
    // created_at holds the time in UTC, see database/setup/connection.ts
    const result = await connection.query(
        "DELETE FROM event WHERE created_at < (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') - make_interval(days => $1)",
        [days]
    );
    return result.rowCount ?? 0;
}

export async function get(): Promise<EventRaw[] | null> {
    const result = await connection.query<EventRaw>("SELECT * FROM event");
    return result.rows.length > 0 ? result.rows : null;
}

export async function getByResource(
    resource: ResourceIdentifier,
    event: Event["event"]
): Promise<EventRaw[] | null>;
export async function getByResource(
    resource: ResourceIdentifier,
    event: Event["event"],
    groupBy: string
): Promise<Record<string, EventRaw[]> | null>;
export async function getByResource(
    resource: ResourceIdentifier,
    event: Event["event"],
    groupBy?: string
): Promise<EventRaw[] | Record<string, EventRaw[]> | null> {
    const result = await connection.query<EventRaw>(
        "SELECT * FROM event WHERE resource = $1 AND event = $2",
        [resource, event]
    );
    return result.rows.length > 0
        ? groupBy
            ? shared.date.group<EventRaw>(result.rows, "day")
            : result.rows
        : null;
}

export type DateRangeSelector = "previous_month" | "current_month";

export async function getByResourceAndDate(
    resource: ResourceIdentifier,
    event: Event["event"],
    selector: DateRangeSelector
): Promise<EventRaw[] | null>;
export async function getByResourceAndDate(
    resource: ResourceIdentifier,
    event: Event["event"],
    selector: DateRangeSelector,
    groupBy?: GroupByValid
): Promise<Record<string, EventRaw[]> | null>;
export async function getByResourceAndDate(
    resource: ResourceIdentifier,
    event: Event["event"],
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
        `SELECT * FROM event WHERE resource = $1 AND event = $2 AND ${timeQuery}`,
        [resource, event]
    );
    return result.rows.length > 0 && groupBy
        ? shared.date.group<EventRaw>(result.rows, groupBy)
        : result.rows.length > 0
          ? result.rows
          : null;
}
