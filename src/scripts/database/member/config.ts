import type {
    MemberConfig,
    MemberRaw,
    MemberRawTemplate,
    ResourceUUID
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import theme from "@src/scripts/theme/index.js";

export class Init implements MemberConfig {
    email: MemberConfig["email"];
    custom: MemberConfig["custom"];
    constructor() {
        this.email = {
            update: {
                all: true,
                share: true
            }
        };
        this.custom = {};
    }
}

/**
 * checks wether the current config is valid or is not
 */
export function validateConfig(config: MemberConfig): boolean {
    try {
        const configBlueprint = new Init();
        for (let key in configBlueprint) {
            if (key !== "custom") {
                if (key in config === false) {
                    throw "main key not found";
                }
                checkLevel(
                    config[key as keyof MemberConfig],
                    configBlueprint[key as keyof MemberConfig]
                );
                function checkLevel(
                    originalLevelToCheck: Record<string, any> | null,
                    bluePrintLevelToCheck: Record<string, any> | null
                ) {
                    if (
                        originalLevelToCheck &&
                        bluePrintLevelToCheck &&
                        typeof originalLevelToCheck === "object"
                    ) {
                        for (let keyBlueprint in bluePrintLevelToCheck) {
                            if (keyBlueprint in originalLevelToCheck == false) {
                                throw "missing key";
                            }
                            checkLevel(
                                originalLevelToCheck[keyBlueprint],
                                bluePrintLevelToCheck[keyBlueprint]
                            );
                        }
                    } else {
                        return;
                    }
                }
            }
        }
        return true;
    } catch (error) {
        return false;
    }
}

export async function repair(memberUuid: ResourceUUID): Promise<void> {
    const configInit = new Init();
    await update(memberUuid, configInit);
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} memberUuid
 * @returns {Promise<Init>}
 */
export async function get(memberUuid: ResourceUUID): Promise<MemberConfig> {
    const [rows] = await connection.query<(MemberRaw | MemberRawTemplate)[]>(
        "SELECT * FROM member WHERE uuid=?",
        [memberUuid]
    );
    if (rows.length === 0) {
        throw `member with uuid ${memberUuid} not found`;
    }
    const { config } = rows.at(0) ?? {};
    if (config && validateConfig(config)) {
        return config;
    }
    await repair(memberUuid);
    return new Init();
}

export async function getCustom(
    memberUuid: ResourceUUID
): Promise<MemberConfig["custom"]> {
    const config = await get(memberUuid);
    return config.custom ?? null;
}

export async function resetCustom(guestUuid: ResourceUUID): Promise<void> {
    const themeActive = await theme.active.get();
    const themeConfigInit =
        themeActive.config.setting?.member?.config?.init ?? null;
    await updateCustom(themeConfigInit, guestUuid);
}

export async function updateCustom(
    configCustom: MemberConfig["custom"] | null,
    memberUuid: ResourceUUID
): Promise<void> {
    const config = await get(memberUuid);
    config.custom = configCustom;
    await connection.query("UPDATE member SET config=? WHERE uuid=?", [
        JSON.stringify(config),
        memberUuid
    ]);
}

export async function update(
    memberUuid: ResourceUUID,
    configUpdated: MemberConfig
) {
    await connection.query("UPDATE member SET config=? WHERE uuid=?", [
        JSON.stringify(configUpdated),
        memberUuid
    ]);
}
