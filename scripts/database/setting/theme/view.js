import connection from "../../setup/connection.js";


class Init {
    constructor() {
        this.mapping = null;
    }
}

class MappingInit {
    constructor(tagUuid, view, type) {
        this.tag_uuid = tagUuid;
        this.view = view;
        this.type = type;
    }
}

async function initialize() {
    const init = new Init();
    await update(init);
    return init
}

function validate(viewSetting) {
    const blueprint = new Init();
    const bluePrintMapping = new MappingInit();
    for (const key in blueprint) {
        if (key in viewSetting === false) {
            throw `missing key ${key}`
        }
        if (blueprint.mapping) {
            for (const mappingItem of blueprint.mapping) {
                for (const key in mappingItem) {
                    if (key in bluePrintMapping === false) {
                        throw `missing key ${key}`
                    }
                }
            }
        }
    }
}

function get() {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM setting WHERE kind=? AND type=?",
            values: ["theme", "view"]
        }, async function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                const result = JSON.parse(results[0].data);
                try {
                    validate(result)
                    resolve(result)
                } catch(error) {
                    const init = await initialize();
                    resolve(init)
                }
            }
        })
    })
}

function update(viewSetting) {
    return new Promise(function(resolve, reject) {
        try {
            validate(viewSetting)
            connection.query({
                sql: "UPDATE setting SET data=? WHERE kind=? AND type=?",
                values: [JSON.stringify(viewSetting), "theme", "view"]
            }, function(error, results, fields) {
                if (error) {
                    reject(error)
                } else {
                    resolve()
                }
            })
        } catch(error) {
            reject(error)
        }
    })
}

export { Init, get, update }