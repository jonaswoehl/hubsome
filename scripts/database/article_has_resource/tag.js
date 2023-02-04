// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as article from "../article/index.js";
import * as tag from "../tag/index.js";
const database = {
    article: article,
    tag: tag
}
import * as shared from "../../shared/index.js";

function clear(articleUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "DELETE FROM article_has_resource WHERE article_uuid=? AND resource=?",
            values: [articleUuid, "tag"]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function getArticle(tagUuid) {
    return new Promise(async function (resolve, reject) {
        function getArticleUuid(tagUuid) {
            return new Promise(function (resolve, reject) {
                connection.query({
                    sql: "SELECT * FROM article_has_resource WHERE resource_uuid=? AND resource=?",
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
        let articleUuid = await getArticleUuid(tagUuid);
        let tmpArray = null;
        if (articleUuid.length > 0) {
            tmpArray = [];
            await Promise.all(articleUuid.map(async function (item) {
                const articleData = await database.article.data.get(item.article_uuid);
                tmpArray.push(articleData);
            }))
        }
        resolve(tmpArray)
    })
}

function getTag(articleUuid) {
    return new Promise(async function (resolve, reject) {
        try {
            // get all tags associated with the post
            function getTagUuid(articleUuid) {
                return new Promise(function (resolve, reject) {
                    connection.query({
                        sql: "SELECT * FROM article_has_resource WHERE article_uuid=? AND resource=?",
                        values: [articleUuid, "tag"]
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
            const tagUuid = await getTagUuid(articleUuid);
            if (tagUuid !== null) {
                const tmpArray = [];
                for (const item of tagUuid) {
                    const tagData = await database.tag.data.get(item.resource_uuid);
                    if (tagData === null) {
                        throw `[scripts/database/article_has_resource/tag] tag with uuid ${item.resource_uuid} for article uuid ${articleUuid} not found`
                    }
                    tmpArray.push(tagData);
                }
                resolve(tmpArray)
            } else {
                resolve(null)
            }
        } catch(error) {
            reject(error)
        }
    })
}

function update(articleUuid, tagArray) {
    return new Promise(async function (resolve, reject) {
        await clear(articleUuid);
        if (tagArray !== null && tagArray.length > 0) {
            let insertArray = [];
            tagArray.forEach(function (item) {
                if (item !== null) {
                    insertArray.push([articleUuid, item, "tag"])
                }
            })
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

export { getArticle, getTag, update };