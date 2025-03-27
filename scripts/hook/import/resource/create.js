import { importQueue } from "./validate.js";
import * as articleData from "../../../database/article/data.js";
import * as businessData from "../../../database/business/data.js";
import { updateProperty } from "../../../database/shared/data.js";
import setupArticle from "../../../database/article/setup.js";
import setupBusiness from "../../../database/business/setup.js";
const database = {
    article: {
        data: articleData,
        setup: setupArticle
    },
    business: {
        data: businessData,
        setup: setupBusiness
    },
    shared: {
        data: {
            updateProperty
        }
    }
};
import create_file from "../../file/media/create_file.js";
const hook = {
    "file/media/create-file": create_file
};
import { create as createUuid } from "../../../shared/uuid.js";
const shared = {
    uuid: {
        create: createUuid
    }
};
import { rebuild } from "../../../core/cache/session.js";
import { initializeResource } from "../../../core/cache/core.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
};

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} importUuid
 * @param {import("@hubsome/types").ResourceUUID} userUuid
 */
export default async function (importUuid, userUuid) {
    try {
        if (!importQueue.has(importUuid)) {
            throw `uuid ${importUuid} not found in import queue`;
        }
        const importData = importQueue.get(importUuid);
        let iteration = 0;
        for (const dataset of importData.data) {
            try {
                iteration++;
                const { uuid, reference_number } = dataset;
                const dataExisting = uuid
                    ? await database[importData.resource].data.get(uuid)
                    : await database[
                          importData.resource
                      ].data.getByReferenceNumber(reference_number);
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
                                            created_by: userUuid
                                        },
                                        {
                                            rebuild_cache:
                                                iteration ===
                                                importData.data.length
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
                    database[importData.resource].setup.column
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
                await database[importData.resource].data.create({
                    ...dataset,
                    uuid: insertUuid,
                    created_by: dataset.user_uuid ?? "import"
                });
                for (const insertKey in dataset) {
                    if (
                        !database[importData.resource].setup.column[insertKey]
                    ) {
                        await database.shared.data.updateProperty(
                            importData.resource,
                            insertUuid,
                            insertKey,
                            dataset[insertKey]
                        );
                    }
                }
                await initializeResource(importData.resource);
                await core.cache.session.rebuild();
            } catch (error) {}
        }
        importQueue.delete(importUuid);
    } catch (error) {
        throw error;
    }
}
