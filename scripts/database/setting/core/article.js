// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../../setup/connection.js";
import * as shared from "../../../shared/index.js";

class Init {
  constructor() {
    this.group = [{

    }]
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

function update() {
    return new Promise(function(resolve, reject) {

    })
}

export {Init, ArticleGroup}