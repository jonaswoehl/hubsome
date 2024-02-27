import connection from "../setup/connection.js";

import * as articleData from "../article/data.js";
import * as articleShared from "../article/shared.js";

const database = {
    article: {
        data: articleData,
        shared: articleShared
    }
}

function clear(articleUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "DELETE FROM article_has_resource WHERE article_uuid=? AND resource=?",
            values: [articleUuid, "article"]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

async function getArticleChildren(articleUuid) {
    const articleChildrenUuid = await getArticleChildrenUuid(articleUuid);
    if (!articleChildrenUuid) {
        return null
    }
    const result = [];
    for (const uuid of articleChildrenUuid) {
        const articleData = await database.article.data.get(uuid);
        result.push(articleData)
    }
    return result
}

function getArticleChildrenUuid(articleUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM article_has_resource WHERE article_uuid=? AND resource=?",
            values: [articleUuid, "article"]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    const uuid = results.map(function(item) {
                        return item.resource_uuid
                    })
                    resolve(uuid)
                } else {
                    resolve(null)
                }
            }
        })
    })
}

async function getArticleParent(articleUuid) {
    const articleParentUuid = await getArticleParentUuid(articleUuid);
    if (!articleParentUuid) {
        return null
    }
    const articleData = await database.article.data.get(articleParentUuid);
    return articleData
}

function getArticleParentUuid(articleUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM article_has_resource WHERE resource_uuid=? AND resource=?",
            values: [articleUuid, "article"]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    resolve(results[0].article_uuid)
                } else {
                    resolve(null)
                }
            }
        })
    })
}

function update(articleUuid, articleArray) {
    return new Promise(async function (resolve, reject) {
        await clear(articleUuid);
        if (articleArray !== null && articleArray.length > 0) {
            const insertArray = [];
            for (const item of articleArray) {
                insertArray.push([articleUuid, item, "article"])
            }
            connection.query({
                sql: "INSERT INTO article_has_resource (article_uuid, resource_uuid, resource) VALUES ?",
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

function remove(articleUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "DELETE FROM article_has_resource WHERE article_uuid=?",
            values: [articleUuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

export { 
    getArticleChildren, 
    getArticleChildrenUuid,
    getArticleParent, 
    getArticleParentUuid,
    update,
    remove
};