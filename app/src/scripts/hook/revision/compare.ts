import type { ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import { StatusError } from "@src/scripts/shared/status.js";
import { columnKept, compareRevision, takeRevision, type RevisionChange } from "./shared.js";

/**
 * what changes when a version is brought back: from the item as it is now to the version, property by property
 */
export default async function (revisionUuid: ResourceUUID): Promise<RevisionChange[]> {
    const revision = await database.revision.data.get(revisionUuid);
    if (!revision) {
        throw new StatusError(404, "not_found", `version ${revisionUuid} not found`);
    }
    const current = await takeRevision(revision.resource, revision.resource_uuid);
    if (!current) {
        throw new StatusError(404, "not_found", `${revision.resource} ${revision.resource_uuid} not found`);
    }
    // what restoring leaves as it is, is no change
    const strip = (data: Record<string, unknown>) => Object.fromEntries(Object.entries(data).filter(([key]) => !columnKept.includes(key)));
    return compareRevision(strip(current.data), strip(revision.data));
}
