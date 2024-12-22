import connection from "./connection.js";
import { update } from "../resource_has_resource/all.js";

try {
    const media = await getMedia();
    const mediaOriginal = media.filter(function(item) {
        return item.config.original
    })
    const uuidMap = {};
    for (const item of mediaOriginal) {
        const files = media.filter(function(file) {
            return file.path === item.path && file.uuid !== item.uuid && file.name.includes(item.name)
        }).map(function(item) {
            return item
        })
        uuidMap[item.uuid] = files;
    }
    
    for (const [ key, value ] of Object.entries(uuidMap)) {
        if (value.length === 0) {
            continue
        }
        await update("file", key, "version", value.map(function(item) {
            return {
                target_resource_uuid: item,
                target_resource: "file",
                config: {
                    source: "import"
                }
            }
        }))
    }
} catch(error) {
    console.trace(error)
}

/**
 * 
 * @returns {Promise<import("@hubsome/types").File[]>} an array of all media files that where previously initialized via media-initalize
 */
function getMedia() {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM file WHERE kind=? AND created_by=?",
            values: ["media", "import"]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                for (const item of results) {
                    if (!item.config) {
                        continue
                    }
                    item.config = JSON.parse(item.config)
                }
                resolve(results)
            }
        })
    })
}