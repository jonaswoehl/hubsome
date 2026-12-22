import type { PublicationRaw, ResourceIdentifier, ResourceUUID } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import { hasPublication } from "@src/scripts/shared/visibility.js";
import { StatusError } from "@src/scripts/shared/status.js";
import { recordEvent } from "../event/shared.js";

/**
 * sets when an item goes online (`publish_at`) and offline (`unpublish_at`) on its own - for every resource with
 * `published`: pages, posts, articles, custom resources. null for none, both null takes the times out. the item itself is
 * not changed until then. a time that has passed is refused, the schedule runs every minute
 */
export default async function (
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    time: { publish_at?: Date | null; unpublish_at?: Date | null },
    options: { updated_by?: ResourceUUID | null } = {}
): Promise<PublicationRaw | null> {
    if (!hasPublication(resource)) {
        throw new StatusError(422, "publication_not_offered", `the items of ${resource} are not published`);
    }
    if (!core.cache.core.findResourceByKey(resource, "uuid", resourceUuid)) {
        throw new StatusError(404, "not_found", `${resource} ${resourceUuid} not found`);
    }
    const publishAt = time.publish_at ?? null;
    const unpublishAt = time.unpublish_at ?? null;
    const before = await database.publication.data.getByResource(resource, resourceUuid);
    for (const [name, value, valueBefore] of [["publish_at", publishAt, before?.publish_at], ["unpublish_at", unpublishAt, before?.unpublish_at]] as const) {
        if (value === null) {
            continue;
        }
        if (!(value instanceof Date) || Number.isNaN(value.getTime())) {
            throw new StatusError(422, "publication_invalid", `${name} is a date or null`);
        }
        if (value.getTime() <= Date.now() && value.getTime() !== valueBefore?.getTime()) {
            throw new StatusError(422, "publication_past", `${name} has to be in the future`);
        }
    }
    if (publishAt && unpublishAt && publishAt.getTime() === unpublishAt.getTime()) {
        throw new StatusError(422, "publication_invalid", "publish_at and unpublish_at are the same");
    }
    await database.publication.data.set({
        resource,
        resource_uuid: resourceUuid,
        publish_at: publishAt,
        unpublish_at: unpublishAt,
        created_by: options.updated_by ?? null
    });
    await recordEvent({
        resource,
        resource_uuid: resourceUuid,
        event: "publication/schedule",
        created_by: options.updated_by ?? null,
        data: { publish_at: publishAt?.toISOString() ?? null, unpublish_at: unpublishAt?.toISOString() ?? null }
    });
    await core.cache.core.initializeResource("publication");
    await core.cache.session.rebuild("backend");
    return await database.publication.data.getByResource(resource, resourceUuid);
}
