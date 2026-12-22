import type { PublicationRaw } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import patch from "@src/scripts/hook/shared/patch.js";
import { StatusError } from "@src/scripts/shared/status.js";

/**
 * what is due of an item, the earlier time first - after a downtime both may be, then the later one decides
 */
export function getDue(item: Pick<PublicationRaw, "publish_at" | "unpublish_at">, now: Date): { column: "publish_at" | "unpublish_at"; time: Date; published: boolean }[] {
    return ([["publish_at", true], ["unpublish_at", false]] as const)
        .flatMap(([column, published]) => {
            const time = item[column];
            return time && time.getTime() <= now.getTime() ? [{ column, time, published }] : [];
        })
        .sort((a, b) => a.time.getTime() - b.time.getTime());
}

let running = false;

/**
 * brings the items online and offline whose time has come - runs every minute. the change is an update of the item like
 * any other: its event, its webhooks and the caches follow, `updated_by` is `core`. an item that is gone loses its times
 */
export default async function (): Promise<void> {
    if (running) {
        return;
    }
    running = true;
    try {
        const all = await database.publication.all.getDue();
        for (const item of all) {
            const due = getDue(item, new Date());
            const last = due.at(-1);
            if (!last) {
                continue;
            }
            try {
                const current = core.cache.core.findResourceByKey<{ published?: boolean }>(item.resource, "uuid", item.resource_uuid);
                if (current && Boolean(current.published) !== last.published) {
                    await patch(item.resource_uuid, item.resource, { published: last.published }, { updated_by: "core" });
                    console.log(`[publication] ${item.resource} ${item.resource_uuid} ${last.published ? "published" : "unpublished"}`);
                }
            } catch (error) {
                console.error(`[publication] ${item.resource} ${item.resource_uuid} could not be ${last.published ? "published" : "unpublished"}`, error);
                // tried again next minute, unless the item is gone
                if (!(error instanceof StatusError && error.code === 404)) {
                    continue;
                }
            }
            for (const { column, time } of due) {
                await database.publication.data.clear(item.uuid, column, time);
            }
        }
        if (all.length > 0) {
            await core.cache.core.initializeResource("publication");
            await core.cache.session.rebuild("backend");
        }
    } finally {
        running = false;
    }
}
