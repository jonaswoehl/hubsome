// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as tag from "../tag/index.js";
import * as post from "../post/index.js";
const database = {
    post: post,
    tag: tag
}
import * as shared from "../../shared/index.js";

function clear(postUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "DELETE FROM post_has_resource WHERE post_uuid=? AND resource=?",
            values: [postUuid, "tag"]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function getPost(tagUuid) {
    return new Promise(async function (resolve, reject) {
        function getPostUuid(tagUuid) {
            return new Promise(function (resolve, reject) {
                connection.query({
                    sql: "SELECT * FROM post_has_resource WHERE resource_uuid=? AND resource=?",
                    values: [tagUuid, "tag"]
                }, function (error, results, fields) {
                    if (error) {
                        reject(error)
                    } else {
                        resolve(results)
                    }
                })
            })
        }
        let postUuid = await getPostUuid(tagUuid);
        let tmpArray = [];
        for (const item of postUuid) {
            tmpArray.push(await database.post.data.get(item.post_uuid))
        }
        resolve(tmpArray);
    })
}

function getTag(postUuid) {
    return new Promise(async function (resolve, reject) {
        function getTagUuid(postUuid) {
            return new Promise(function (resolve, reject) {
                connection.query({
                    sql: "SELECT * FROM post_has_resource WHERE post_uuid=? AND resource=?",
                    values: [postUuid, "tag"]
                }, function (error, results, fields) {
                    if (error) {
                        reject(error)
                    } else {
                        if (results.length > 0) {
                            resolve(results)
                        } else {
                            resolve(null)
                        }
                    }
                })
            })
        }
        const tagUuid = await getTagUuid(postUuid);
        if (tagUuid) {
            const tmpArray = [];
            for (const item of tagUuid) {
                tmpArray.push(await database.tag.data.get(item.resource_uuid))
            }
            resolve(tmpArray)
        } else {
            resolve(null)
        }
    })
}

function removePost(postUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "DELETE FROM post_has_resource WHERE resource=? AND post_uuid=?",
            values: ["tag", postUuid]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function update(postUuid, tagArray) {
    return new Promise(async function (resolve, reject) {
        await clear(postUuid);
        if (Array.isArray(tagArray) && tagArray.length > 0) {
            const insertArray = [];
            for (const item of tagArray) {
                insertArray.push([postUuid, item, "tag"])
            };
            connection.query({
                sql: "INSERT INTO post_has_resource (post_uuid, resource_uuid, resource) VALUES ?",
                values: [insertArray]
            }, function (error, results, fields) {
                if (error) {
                    reject(error)
                } else {
                    resolve()
                }
            })
        } else {
            resolve()
        }
    })
}

export { 
    clear, 
    getPost, 
    getTag, 
    removePost, 
    update 
};