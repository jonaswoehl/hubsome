// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../../setup/connection.js";
import * as shared from "../../../shared/index.js";
import * as articleHasResource from "../../article_has_resource/index.js";
const database = {
    articleHasResource: articleHasResource
}


class Init {
  constructor() {
    this.group = [{}];
    this.relationship = {
        parent: {
            inherit: true,
            overwrite: true
        }
    }
  }
}

class ArticleGroup {
    constructor(tagUuid, name, slug) {
        this.tag_uuid = tagUuid;
        this.name = name;
        this.slug = slug;
    }
}

function get() {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM setting WHERE kind=? AND type=?",
            values: ["core", "article"]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(JSON.parse(results[0].data))
            }
        })
    })
}

function getGroup() {
    return new Promise(function(resolve, reject) {

    })
}

function getGroupAll(option) {
    return new Promise(async function(resolve, reject) {
        try {
            const articleData = await get();
            if (typeof option == "object" && "extend" in option && Array.isArray(articleData.group) && articleData.group.length > 0) {
                // evaluate the different possible options
                if ("article" in option.extend && option.extend.article == true) {
                    await Promise.all(articleData.group.map(async function(item) {
                        item.article = await database.articleHasResource.tag.getArticle(item.tag_uuid);
                    }))
                }
                resolve(articleData.group)
            } else {
                resolve(null)
            }
        } catch(error) {
            reject(error)
        }
    })
}

function update(articleData) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "UPDATE setting SET data=? WHERE kind=? AND type=?",
            values: [JSON.stringify(articleData), "core", "article"]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function updateGroup(data) {
    return new Promise(async function(resolve, reject) {
        try {
            let articleData = await get();
            articleData.group = data.group;
            await update(articleData);
            resolve();
        } catch(error) {
            reject(error)
        }
    })
}


export {Init, ArticleGroup, get, getGroupAll, updateGroup}