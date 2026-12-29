import type { CoreResource, ResourceIdentifier, ResourceTable, ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import hook from "@src/scripts/hook/index.js";
import shared from "@src/scripts/shared/index.js";

/**
 * writes a row of an import: into the item with its `uuid` or `reference_number`, or as a new one. the caches are left to
 * the caller (`refreshImport`), once for all rows
 */
export async function importRow(row: Record<string, any>, resource: ResourceIdentifier, userUuid: ResourceUUID | null): Promise<void> {
    const { media, ...dataset } = row;
    const { uuid, reference_number: referenceNumber } = dataset;
    const existing = await (async () => {
        if (uuid) {
            return await database[resource as ResourceTable].data.get(uuid);
        }
        if (!referenceNumber) {
            throw "reference number needs to be defined, if no uuid is defined";
        }
        if (resource !== "article" && resource !== "business") {
            throw "reference number identifier only allowed for article and business resource";
        }
        return await database[resource].data.getByReferenceNumber(referenceNumber);
    })();
    const column = database[resource as CoreResource].setup.column;
    let target: ResourceUUID;
    if (existing) {
        target = existing.uuid;
        for (const key in dataset) {
            await database.shared.data.updateProperty(resource, target, key, dataset[key]);
        }
    } else {
        for (const [name, definition] of Object.entries(column)) {
            if (definition.required && !["uuid", "id"].includes(name) && name in dataset === false) {
                throw `missing required column '${name}' in import data`;
            }
        }
        // the uuid of the row is kept, so a row that is imported again finds its item
        target = shared.uuid.verify(uuid) ? uuid : shared.uuid.create();
        dataset.uuid = target;
        dataset.created_by = dataset.user_uuid ?? "import";
        await database[resource as ResourceTable].data.create(dataset as never);
        for (const key in dataset) {
            if (!column[key]) {
                await database.shared.data.updateProperty(resource, target, key, dataset[key]);
            }
        }
    }
    for (const { url } of (media ?? []) as { url: string | null }[]) {
        if (!url) {
            continue;
        }
        const response = await fetch(url);
        if (!response.ok) {
            throw `the image ${url} could not be loaded (${response.status})`;
        }
        await hook["file/media/create-file"](
            Buffer.from(await response.arrayBuffer()),
            {
                type: "avatar",
                uuid: target,
                resource,
                extension: new URL(url).pathname.split(".").at(-1),
                resize: true,
                created_by: userUuid,
                created_at: new Date(),
                updated_at: null,
                updated_by: null
            } as Parameters<typeof hook["file/media/create-file"]>[1],
            { rebuild_cache: false }
        );
    }
}
