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
    return rows.at(0)?.config ?? null;
}

async function getCustom(advisorUuid) {
    const [rows] = await connection.query(
        "SELECT * FROM advisor WHERE uuid=?",
        [advisorUuid]
    );
    let result = null;
    const { config } = rows.at(0);
    if (config?.custom) {
        result = config.custom;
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
