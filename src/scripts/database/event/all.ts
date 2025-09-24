import type { Event, EventRaw, ResourceIdentifier } from "@types";
import type { GroupByValid } from "@src/scripts/shared/date.js";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";

export async function get(): Promise<EventRaw[] | null> {
    const [rows] = await connection.query<EventRaw[]>("SELECT * FROM event");
    return rows.length > 0 ? rows : null;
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
    const [rows] = await connection.query<EventRaw[]>(
        "SELECT * FROM event WHERE resource=? AND event=?",
        [resource, event]
    );
    return rows.length > 0
        ? groupBy
            ? shared.date.group<EventRaw>(rows, "day")
            : rows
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
                "YEAR(created_at) = YEAR(CURRENT_DATE - INTERVAL 1 MONTH) AND MONTH(created_at) = MONTH(CURRENT_DATE - INTERVAL 1 MONTH)";
            break;
        case "current_month":
            timeQuery =
                "YEAR(created_at) = YEAR(CURRENT_DATE) AND MONTH(created_at) = MONTH(CURRENT_DATE)";
            break;
    }
    const [rows] = await connection.query<EventRaw[]>(
        `SELECT * FROM event WHERE resource=? AND event=? AND ${timeQuery}`,
        [resource, event]
    );
    return rows.length > 0 && groupBy
        ? shared.date.group<EventRaw>(rows, groupBy)
        : rows.length > 0
          ? rows
          : null;
}
