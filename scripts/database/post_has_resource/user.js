// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as user from "../user/index.js";
const database = {
    user: user
}
import * as shared from "../../shared/index.js";

function clear(postUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "DELETE FROM post_has_resource WHERE post_uuid=? AND resource=?",
            values: [postUuid, "user"]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function getPost() {

}

function getUser(postUuid) {
    return new Promise(async function (resolve, reject) {
        function getUserUuid(postUuid) {
            return new Promise(function (resolve, reject) {
                connection.query({
                    sql: "SELECT * FROM post_has_resource WHERE post_uuid=? AND resource=?",
                    values: [postUuid, "user"]
                }, function (error, results, fields) {
                    if (error) {
                        reject(error)
                    } else {
                        resolve(results)
                    }
                })
            })
        }
        let userUuid = await getUserUuid(postUuid);
        let tmpArray = [];
        userUuid.forEach(async function (item) {
            tmpArray.push(await database.user.data.get(item.resource_uuid))
        })
        resolve(tmpArray)
    })
}

function getAuthor(postUuid) {
    return new Promise(async function (resolve, reject) {
        function getUserUuid(postUuid) {
            return new Promise(function (resolve, reject) {
                connection.query({
                    sql: "SELECT * FROM post_has_resource WHERE post_uuid=? AND resource=? AND relation=?",
                    values: [postUuid, "user", "author"]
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
        const userUuid = await getUserUuid(postUuid);
        if (!userUuid) {
            resolve(null)
            return
        }
        const tmpArray = [];
        for (const item of userUuid) {
            tmpArray.push(await database.user.data.get(item.resource_uuid))
        }
        resolve(tmpArray)

    })
}

function update(postUuid, userArray, relation) {
    return new Promise(async function (resolve, reject) {
        // clear all entries associated with the post uuid
        await clear(postUuid);
        if (Array.isArray(userArray) && userArray.length > 0) {
            // recreate the entries again
            // initialize the array for bulk inserting into the database
            let insertArray = [];
            // add all rows to be inserted into the array
            userArray.forEach(function (item) {
                insertArray.push([postUuid, item, "user", relation])
            })
            connection.query({
                sql: "INSERT INTO post_has_resource (post_uuid, resource_uuid, resource, relation) VALUES ?",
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
    getUser, 
    getAuthor, 
    update 
};