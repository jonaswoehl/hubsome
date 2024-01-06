import { get } from "../file_has_resource/data.js";
import { get as getTag } from "../tag/data.js";
import { extend as extendTag } from "../tag/shared.js";
import * as policy from "../policy/index.js";
const database = {
    file_has_resource: {
        data: {
            get
        }
    },
    policy,
    tag: {
        data: {
            get: getTag
        },
        shared: {
            extend: extendTag
        }
    }
}

async function extend(fileItem) {
    try {
        try {
            if (fileItem.config) {
                fileItem.config = JSON.parse(fileItem.config)
            }
            fileItem.tag = await database.file_has_resource.data.get(fileItem.uuid, "tag");
            if (fileItem.tag) {
                const resultArray = [];
                for (const item of fileItem.tag) {
                    const tagData = await database.tag.data.get(item);
                    await database.tag.shared.extend(tagData)
                    resultArray.push(tagData)
                }
                fileItem.tag = resultArray;
            }
            fileItem.policy = await database.file_has_resource.data.get(fileItem.uuid, "policy");
            if (fileItem.policy) {
                const policyArray = [];
                for (const policyUuid of fileItem.policy) {
                    const data = await database.policy.data.get(policyUuid);
                    await database.policy.shared.extend(data)
                    policyArray.push(data)
                }
                fileItem.policy = policyArray;
            }
            fileItem._resource = "file";
        } catch(error) {}
        return fileItem
    } catch(error) {
        throw error
    }
}

export {extend}