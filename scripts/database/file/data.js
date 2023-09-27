// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import * as config from "../../../config.js"
import connection from "../setup/connection.js";
import * as event from "../event/index.js";
import * as articleHasResource from "../article_has_resource/index.js";
import * as businessHasResource from "../business_has_resource/index.js";
import * as emailHasResource from "../email_has_resource/index.js";
import * as inquiryHasResource from "../inquiry_has_resource/index.js";
import * as pageHasResource from "../page_has_resource/index.js";
import * as postHasResource from "../post_has_resource/index.js";
import * as fileShared from "./shared.js";
const database = {
    event: event,
    articleHasResource: articleHasResource,
    businessHasResource: businessHasResource,
    emailHasResource: emailHasResource,
    file: {
        shared: fileShared
    },
    inquiryHasResource: inquiryHasResource,
    pageHasResource: pageHasResource,
    postHasResource: postHasResource
}
import * as shared from "../../shared/index.js";

function create(fileData) {
    return new Promise(function (resolve, reject) {
        const {
            uuid = shared.uuid.create(),
            name,
            display_name = null,
            description = null,
            kind,
            type,
            path,
            extension = null,
            size = null,
            config = {},
            active = true,
            created_at = new Date(),
            created_by
        } = fileData;
        if (!name) {
            throw "missing name"
        }
        if (!kind) {
            throw "missing kind"
        }
        if (!type) {
            throw "missing type"
        }
        if (!path) {
            throw "missing path"
        }
        if (!created_by) {
            throw "missing created_by"
        }
        connection.query({
            sql: "INSERT INTO file (uuid, name, display_name, description, kind, type, path, extension, size, config, active, created_at, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            values: [uuid, name, display_name, description, kind, type, path, extension, size, JSON.stringify(config), active, created_at, created_by]
        }, async function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                await database.event.data.create("file", uuid, "upload");
                resolve()
            }
        })
    })
}

function get(fileUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM file WHERE uuid=?",
            values: [fileUuid]
        }, async function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    results[0] = await database.file.shared.extend(results[0])
                    resolve(results[0])
                } else {
                    resolve(null)
                }
            }
        })
    })
}

function getPathLevel(pathName, pathPrefix) {
    return new Promise(async function (resolve, reject) {
        // get all individual items of the path
        let pathLevel = pathName.split("/");
        // cut off the first element since it is always ""
        pathLevel.shift();
        let result = [];
        let index = 0;
        for (const pathLevelItem of pathLevel) {
            let pathLevelItemPath = pathLevel.slice(0, index);
            let pathLevelItemData = await getByNameAndPath(pathLevelItem, `${typeof pathPrefix !== "undefined" ? pathPrefix : "/"}${pathLevelItemPath.join("/")}`);
            result.push(pathLevelItemData);
            index++;
        }
        resolve(result)
    })
}

function getByPath(pathName) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM file WHERE path=?",
            values: [pathName]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results)
            }
        })
    })
}

function getByNameAndPath(name, pathName) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM file WHERE name=? AND path=?",
            values: [name, pathName]
        }, async function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    results[0] = await database.file.shared.extend(results[0])
                    resolve(results[0])
                } else {
                    resolve(null)
                }
            }
        })
    })
}

function getByNameExtensionAndPath(name, extension, pathName) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM file WHERE name=? AND extension=? AND path=?",
            values: [name, extension, pathName]
        }, async function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    results[0] = await database.file.shared.extend(results[0])
                    resolve(results[0])
                } else {
                    resolve(null)
                }
            }
        })
    })
}

function remove(fileUuid) {
    return new Promise(async function (resolve, reject) {
        let fileDataBefore = await get(fileUuid);
        connection.query({
            sql: "DELETE FROM file WHERE uuid=?",
            values: [fileUuid]
        }, async function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                await removeResourceLink(fileUuid);
                if (fileDataBefore.type == "directory") {
                    if (fileDataBefore.path == "/") {
                        await removeNestedFilePath(fileDataBefore.path + fileDataBefore.name)
                    } else {
                        await removeNestedFilePath(fileDataBefore.path + "/" + fileDataBefore.name)
                    }
                    resolve()
                } else {
                    resolve()
                }
            }
        })
    })
}

function removeNestedFilePath(parrentPath) {
    return new Promise(async function (resolve, reject) {
        let nestedFile = await getByPath(parrentPath);
        if (nestedFile.length > 0) {
            nestedFile.forEach(async function (nestedFileItem, index) {
                await remove(nestedFileItem.uuid);
                if (index == nestedFile.length - 1) {
                    resolve();
                }
            })
        } else {
            resolve()
        }
    })
}

function removeResourceLink(fileUuid) {
    return new Promise(async function (resolve, reject) {
        for (const item of config.resource.file.linkable) {
            try {
                await database[`${item}HasResource`].file.removeFile(fileUuid);
            } catch { };
        }
        resolve();
    })
}

function replace(fileData) {
    return new Promise(function (resolve, reject) {
        const {
            uuid,
            name,
            display_name,
            description,
            size,
            config,
            active,
            udpated_by
        } = fileData;
        connection.query({
            sql: "UPDATE file SET name=?, display_name=?, description=?, size=?, config=?, active=?, updated_by=? WHERE uuid=?",
            values: [name, display_name, description, size, JSON.stringify(config), active, udpated_by, uuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (typeof results == "object" && results.affectedRows == 1 && results.changedRows == 0) {
                    // a row was matched, but all data is the same (e.g. avatar replacement with exact same file sizes)
                    connection.query({
                        sql: "UPDATE file SET updated_at=NOW(), updated_by=? WHERE uuid=?",
                        values: [userUuid, fileUuid]
                    }, function (error, results, fields) {
                        if (error) {
                            reject(error)
                        } else {
                            resolve()
                        }
                    })
                }
                resolve()
            }
        })
    })
}

function update(fileData) {
    return new Promise(async function (resolve, reject) {
        const {
            uuid,
            name,
            display_name = null,
            description = null,
            size = null,
            config = {},
            active = true,
            udpated_by
        } = fileData;
        const fileDataBefore = await get(uuid);
        connection.query({
            sql: "UPDATE file SET name=?, display_name=?, description=?, size=?, config=?, active=?, updated_by=? WHERE uuid=?",
            values: [name, display_name, description, size, JSON.stringify(config), active, udpated_by, uuid]
        }, async function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (fileDataBefore.kind === "file" && fileDataBefore.type == "directory" && fileDataBefore.name !== name) {
                    if (fileDataBefore.path === "/") {
                        await updateNestedFilePath("rename", fileDataBefore.path + fileDataBefore.name, fileDataBefore.path + name)
                    } else {
                        await updateNestedFilePath("rename", fileDataBefore.path + "/" + fileDataBefore.name, fileDataBefore.path + "/" + name)
                    }
                }
                resolve()
            }
        })
    })
}

function updatePath(fileUuid, pathNew) {
    return new Promise(async function (resolve, reject) {
        let fileDataBefore = await get(fileUuid);
        // update the path of the moved file item
        connection.query({
            sql: "UPDATE file SET path=? WHERE uuid=?",
            values: [pathNew, fileUuid]
        }, async function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (fileDataBefore.type == "directory") {
                    // if the moved file item is a directory all nested files need to be updated
                    if (fileDataBefore.path == "/") {
                        await updateNestedFilePath("move", fileDataBefore.path + fileDataBefore.name, pathNew, fileDataBefore.name);
                    } else {
                        await updateNestedFilePath("move", fileDataBefore.path + "/" + fileDataBefore.name, pathNew, fileDataBefore.name);
                    }
                    resolve();
                } else {
                    // moved file is of type "file"
                    resolve()
                }
            }
        })
    })
}

// ----------
// generic function for updating the paths of all nested items of a moved directory
// ----------
function updateNestedFilePath(method, parrentPathOld, parrentPathNew, parrentFileName) {
    return new Promise(async function (resolve, reject) {
        // get all files that are directly nested under the  moved file item
        let nestedFile = await getByPath(parrentPathOld);
        // make sure there is at least one nested file, else resolve()
        if (nestedFile.length > 0) {
            // iterate over the directly nested files
            nestedFile.forEach(async function (nestedFileItem, index) {
                switch (method) {
                    // ----------
                    // paths need to be updated after a parrent was moved (name stays the same)
                    // update the path of each nested file by recalling the parent function
                    // ----------
                    case "move":
                        if (parrentPathNew == "/") {
                            await updatePath(nestedFileItem.uuid, parrentPathNew + parrentFileName)
                        } else {
                            await updatePath(nestedFileItem.uuid, parrentPathNew + "/" + parrentFileName)
                        }
                        break;
                    // ----------
                    // paths need to be updated after a parrent was renamed (location stays the same)
                    // ----------
                    case "rename":
                        if (parrentPathNew == "/") {
                            await updatePath(nestedFileItem.uuid, parrentPathNew)
                        } else {
                            await updatePath(nestedFileItem.uuid, parrentPathNew)
                        }
                        break;
                }
                // if all nested files where processed, resolve the child function and hence the parent function as well
                if (index == nestedFile.length - 1) {
                    resolve()
                }
            })
        } else {
            resolve()
        }
    })
}

export { 
    create, 
    get, 
    getByNameAndPath, 
    getByNameExtensionAndPath, 
    getPathLevel, 
    remove, 
    replace, 
    update, 
    updateNestedFilePath, 
    updatePath 
};