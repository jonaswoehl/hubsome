import connection from "../../setup/connection.js";

class Init {
    constructor() {
        this.size = [
            {
                name: "s",
                width: 200,
                height: null
            },
            {
                name: "m",
                width: 800,
                height: null
            },
            {
                name: "l",
                width: 2000,
                height: null
            }
        ];
    }
}

async function get() {
    const [rows] = await connection.query(
        "SELECT * FROM setting WHERE kind=? AND type=?",
        ["core", "image"]
    );
    return rows.length > 0 ? JSON.parse(rows.at(0).data) : null;
}

async function getSize() {
    const setting = await get();
    return setting.size;
}

async function update(data) {
    await connection.query(
        "UPDATE setting SET data=? WHERE kind=? AND type=?",
        [JSON.stringify(data), "core", "image"]
    );
}

async function updateSize(data) {
    const setting = await get();
    setting.size = data;
    await update(setting);
}

export { Init, get, getSize, updateSize };
