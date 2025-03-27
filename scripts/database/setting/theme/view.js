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
    return init;
}

function validate(viewSetting) {
    const blueprint = new Init();
    const bluePrintMapping = new MappingInit();
    for (const key in blueprint) {
        if (key in viewSetting === false) {
            throw `missing key ${key}`;
        }
        if (blueprint.mapping) {
            for (const mappingItem of blueprint.mapping) {
                for (const key in mappingItem) {
                    if (key in bluePrintMapping === false) {
                        throw `missing key ${key}`;
                    }
                }
            }
        }
    }
}

async function get() {
    const [rows] = await connection.query(
        "SELECT * FROM setting WHERE kind=? AND type=?",
        ["theme", "view"]
    );
    const result = JSON.parse(rows.at(0).data);
    try {
        validate(result);
        return result;
    } catch (error) {
        const init = await initialize();
        return init;
    }
}

async function update(viewSetting) {
    validate(viewSetting);
    await connection.query(
        "UPDATE setting SET data=? WHERE kind=? AND type=?",
        [JSON.stringify(viewSetting), "theme", "view"]
    );
}

export { Init, get, update };
