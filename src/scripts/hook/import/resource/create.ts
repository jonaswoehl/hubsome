import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import shared from "@src/scripts/shared/index.js";

import { importQueue } from "@src/scripts/hook/import/resource/validate.js";
import type {
    CoreResource,
    ResourceTable,
    UUID,
    User
} from "@src/types/index.js";

export default async function (importUuid: UUID, userUuid: User["uuid"]) {
    if (!importQueue.has(importUuid)) {
        throw `uuid ${importUuid} not found in import queue`;
    }
    const importData = importQueue.get(importUuid);
    if (!importData) {
        throw `import with uuid ${importUuid} not found`;
    }
    let iteration = 0;
    for (const dataset of importData.data) {
        try {
            iteration++;
            const { uuid, reference_number } = dataset;
            const dataExisting = await (async () => {
                if (uuid) {
                    return await database[
                        importData.resource as ResourceTable
                    ].data.get(uuid);
                }
                if (!reference_number) {
                    throw "reference number needs to be defined, if no uuid is defined";
                }
                if (
                    importData.resource !== "article" &&
                    importData.resource !== "business"
                ) {
                    throw "reference number identifier only allowed for article and business resource";
                }
                return await database[
                    importData.resource
                ].data.getByReferenceNumber(reference_number);
            })();
            if (dataExisting) {
                for (const insertKey in dataset) {
                    switch (insertKey) {
                        case "media":
                            for (const item of dataset[insertKey]) {
                                const response = await fetch(item.url);
                                const buffer = await response.arrayBuffer();
                                await hook["file/media/create-file"](
                                    Buffer.from(buffer),
                                    {
                                        type: "avatar",
                                        uuid: dataExisting.uuid,
                                        resource: importData.resource,
                                        extension: item.url
                                            .split("/")
                                            .at(-1)
                                            .replace(/.*\./gm, ""),
                                        resize: true,
                                        created_by: userUuid,
                                        created_at: new Date(),
                                        updated_at: null,
                                        updated_by: null
                                    },
                                    {
                                        rebuild_cache:
                                            iteration === importData.data.length
                                    }
                                );
                            }
                            continue;
                    }
                    await database.shared.data.updateProperty(
                        importData.resource,
                        dataExisting.uuid,
                        insertKey,
                        dataset[insertKey]
                    );
                }
                continue;
            }

            for (const [columnName, columnData] of Object.entries(
                database[importData.resource as CoreResource].setup.column
            )) {
                if (
                    columnData.required &&
                    !["uuid", "id"].includes(columnName) &&
                    columnName in dataset === false
                ) {
                    throw `missing required column '${columnName}' in import data`;
                }
            }
            const insertUuid = shared.uuid.create();
            dataset.uuid = insertUuid;
            dataset.created_by = dataset.user_uuid ?? "import";
            await database[importData.resource as ResourceTable].data.create(
                dataset as never
            );
            for (const insertKey in dataset) {
                if (
                    !database[importData.resource as ResourceTable].setup
                        .column[insertKey]
                ) {
                    await database.shared.data.updateProperty(
                        importData.resource,
                        insertUuid,
                        insertKey,
                        dataset[insertKey]
                    );
                }
            }
            await core.cache.core.initializeResource(importData.resource);
            await core.cache.session.rebuild();
        } catch (error) {}
    }
    importQueue.delete(importUuid);
}
