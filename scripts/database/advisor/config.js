import connection from "../setup/connection.js";
import * as theme from "../../theme/index.js";
import { resourceLimits } from "worker_threads";

class Init {
    constructor() {
        this.custom = {};
    }
}

async function get(advisorUuid) {
    const [rows] = await connection.query(
        "SELECT * FROM advisor WHERE uuid=?",
        [advisorUuid]
    );
    if (!rows.at(0)?.config) {
        return null;
    }
    return JSON.parse(rows.at(0).config);
}

async function getCustom(advisorUuid) {
    const [rows] = await connection.query(
        "SELECT * FROM advisor WHERE uuid=?",
        [advisorUuid]
    );
    let result = null;
    if (rows.at(0).config) {
        const config = JSON.parse(rows.at(0).config);
        if (config.custom) {
            result = config.custom;
        }
    } else {
        const themeActive = await theme.active.get();
        const themeConfigInit =
            themeActive.config.setting?.advisor?.config?.init ?? null;
        if (themeConfigInit) {
            await resetCustom(advisorUuid);
        }
        result = themeConfigInit;
    }
    return result;
}

async function updateCustom(configCustom, advisorUuid) {
    let config = await get(advisorUuid);
    if (!config) {
        config = new Init();
    }
    config.custom = configCustom;
    await connection.query("UPDATE advisor SET config=? WHERE uuid=?", [
        JSON.stringify(config),
        advisorUuid
    ]);
}

async function resetCustom(advisorUuid) {
    const themeActive = await theme.active.get();
    const themeConfigInit =
        themeActive.config.setting?.advisor?.config?.init ?? null;
    await updateCustom(themeConfigInit, advisorUuid);
    return;
}

export { Init, get, getCustom, updateCustom, resetCustom };
