import connection from "../setup/connection.js";

function get() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM article"
        }, async function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    for (const article of results) {
                        article.config = JSON.parse(article.config)
                    }
                    resolve(results)
                } else {
                    resolve(null)
                }
            }
        })
    })
}

function getActive() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM article WHERE active=?",
            values: [true]
        }, async function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    for (const article of results) {
                        article.config = JSON.parse(article.config)
                    }
                    resolve(results)
                } else {
                    resolve(null)
                }
            }
        })
    })
}

function getByType(type) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM article WHERE type=?",
            values: [type]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    for (const article of results) {
                        article.config = JSON.parse(article.config)
                    }
                    resolve(results)
                } else {
                    resolve(null)
                }
            }
        })
    })
}

export { 
    get, 
    getActive, 
    getByType 
}