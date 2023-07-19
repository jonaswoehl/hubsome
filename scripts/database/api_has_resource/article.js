import connection from "../setup/connection.js";
import * as article from "../article/index.js";
import * as api from "../api/index.js";
const database = {
    article,
    api
}

function get() {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM api_has_resource"
        }, function(error, results, fields) {
            if (error) {
                return reject()
            }
            if (results.length > 0) {
                resolve(results)
            } else {
                resolve(null)
            }
        })
    })
}

function clear(apiUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "DELETE FROM api_has_resource WHERE api_uuid=? AND resource=?",
            values: [apiUuid, "article"]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function getArticleUuid(apiUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM api_has_resource WHERE resource=? AND api_uuid=?",
            values: ["article", apiUuid]
        }, function(error, results, fields) {
            if (error) {
                return reject()
            }
            if (results.length > 0) {
                resolve(results.map(function(item) {
                    return item.resource_uuid
                }))
            } else {
                resolve(null)
            }
        })
    })
}

async function getArticle(apiUuid) {
    const articleUuid = await getArticleUuid(apiUuid);
    if (!articleUuid) {
        return null
    }
    const result = [];
    for (const item of articleUuid) {
        result.push(await database.article.data.get(item))
    }
    return result
}

function updateArticle(apiUuid, articleUuid) {
    return new Promise(async function(resolve, reject) {
        await clear(apiUuid);
        if (articleUuid.length === 0) {
            return resolve()
        }
        const insert = [];
        for (const item of articleUuid) {
            insert.push([apiUuid, item, "article"])
        }
        connection.query({
            sql: "INSERT INTO api_has_resource (api_uuid, resource_uuid, resource) VALUES ?",
            values: [insert]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function getApiUuid(articleUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM api_has_resource WHERE resource=? AND resource_uuid=?",
            values: ["article", articleUuid]
        }, function(error, results, fields) {
            if (error) {
                return reject()
            }
            if (results.length > 0) {
                resolve(results.map(function(item) {
                    return item.api_uuid
                }))
            } else {
                resolve(null)
            }
        })
    })
}

async function getApi(articleUuid) {
    const apiUuid = await getApiUuid(articleUuid);
    if (!apiUuid) {
        return null
    }
    const result = [];
    for (const item of apiUuid) {
        result.push(await database.api.data.get(item))
    }
    return result
}


export {
    get,
    getApi,
    getArticle,
    updateArticle
}