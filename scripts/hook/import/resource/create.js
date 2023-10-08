import { importQueue } from "./validate.js";
import { create, get, getByReferenceNumber, updateProperty } from "../../../database/article/data.js";
import setup from "../../../database/article/setup.js";
const database = {
    article: {
        data: {
            create,
            get,
            getByReferenceNumber,
            updateProperty
        },
        setup
    }
}
import create_file from "../../file/media/create_file.js";
const hook = {
    "file/media/create-file": create_file
}
import { create as createUuid } from "../../../shared/uuid.js";
const shared = {
    uuid: {
        create: createUuid
    }
}

export default async function (importUuid, userUuid) {
    try {
        if (!importQueue.has(importUuid)) {
            throw `uuid ${importUuid} not found in import queue`
        }
        const importData = importQueue.get(importUuid);
        let iteration = 0;
        for (const dataset of importData.data) {
            try {
                iteration++;
                const { 
                    uuid,
                    reference_number,
                    name, 
                    config, 
                    active, 
                    description, 
                    user_uuid, 
                    vendor_uuid, 
                    price_cost, 
                    price_sales 
                } = dataset;
                const dataExisting = uuid ? await database.article.data.get(uuid) : await database.article.data.getByReferenceNumber(reference_number);
                if (dataExisting) {
                    console.log(`import of article ${dataExisting.name} already exists`)
                    for (const insertKey in dataset) {
                        switch (insertKey) {
                            case "media":
                                for (const item of dataset[insertKey]) {
                                    const response = await fetch(item.url);
                                    const buffer = await response.arrayBuffer();
                                    await hook["file/media/create-file"](Buffer.from(buffer), {
                                        type: "avatar",
                                        uuid: dataExisting.uuid,
                                        resource: "article",
                                        extension: item.url.split("/").at(-1).replace(/.*\./gm, ""),
                                        resize: true,
                                        created_by: userUuid
                                    }, { rebuild_cache: iteration === importData.data.length})
                                }
                                continue;
                        }
                        await database.article.data.updateProperty(dataExisting.uuid, insertKey, dataset[insertKey])
                    }
                    continue
                }
                
                for (const [ columnName, columnData ] of Object.entries(database.article.setup.column)) {
                    if (columnData.required && !["uuid", "id"].includes(columnName) && columnName in dataset === false) {
                        throw `missing required column '${columnName}' in import data`
                    }
                }
                const insertUuid = shared.uuid.create();
                await database.article.data.create({
                    uuid: insertUuid,
                    reference_number,
                    name,
                    config,
                    active,
                    description,
                    user_uuid: user_uuid ?? "import",
                    vendor_uuid
                })
                for (const insertKey in dataset) {
                    if (!database.article.setup.column[insertKey]) {
                        await database.article.data.updateProperty(insertUuid, insertKey, dataset[insertKey])
                    }
                }
                console.log(`successfully imported article ${name} with reference_number ${reference_number}`)
            } catch(error) {
                console.log(error)
            }
        }
        importQueue.delete(importUuid);
        return true
    } catch(error) {
        throw error
    }
}