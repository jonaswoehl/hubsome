import type { GuestConfig, GuestRaw, ResourceUUID } from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import theme from "@src/scripts/theme/index.js";

export class Init implements GuestConfig {
    custom: GuestConfig["custom"];
    constructor() {
        this.custom = {};
    }
}

export async function get(
    guestUuid: ResourceUUID
): Promise<GuestConfig | null> {
    const [rows] = await connection.query<GuestRaw[]>(
        "SELECT * FROM guest WHERE uuid=?",
        [guestUuid]
    );
    return rows.at(0)?.config ?? null;
}

export async function getCustom(
    guestUuid: ResourceUUID
): Promise<GuestConfig["custom"] | null> {
    const config = await get(guestUuid);
    if (config) {
        return config;
    }
    const themeActive = await theme.active.get();
    const themeConfigInit =
        themeActive.config.setting?.guest?.config?.init ?? null;
    if (themeConfigInit) {
        await resetCustom(guestUuid);
    }
    return themeConfigInit;
}

export async function updateCustom(
    configCustom: GuestConfig["custom"] | null,
    guestUuid: ResourceUUID
): Promise<void> {
    const config = (await get(guestUuid)) ?? new Init();
    config.custom = configCustom;
    await connection.query("UPDATE guest SET config=? WHERE uuid=?", [
        JSON.stringify(config),
        guestUuid
    ]);
}

export async function resetCustom(guestUuid: ResourceUUID): Promise<void> {
    const themeActive = await theme.active.get();
    const themeConfigInit =
        themeActive.config.setting?.guest?.config?.init ?? null;
    await updateCustom(themeConfigInit, guestUuid);
}
