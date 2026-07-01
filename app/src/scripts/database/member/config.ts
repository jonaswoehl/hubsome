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
    constructor() {
        this.email = {
            update: {
                all: true,
                share: true
            }
        };
    }
}

/**
 * checks wether the current config is valid or is not
 */
export function validateConfig(config: MemberConfig): boolean {
    try {
        const configBlueprint = new Init();
        for (let key in configBlueprint) {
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
        return true;
    } catch (error) {
        return false;
    }
}

export async function repair(memberUuid: ResourceUUID): Promise<void> {
    const configInit = new Init();
    await update(memberUuid, configInit);
}

export async function get(memberUuid: ResourceUUID): Promise<MemberConfig> {
    const result = await connection.query<(MemberRaw | MemberRawTemplate)>(
        "SELECT * FROM member WHERE uuid = $1",
        [memberUuid]
    );
    if (result.rows.length === 0) {
        throw `member with uuid ${memberUuid} not found`;
    }
    const { config } = result.rows.at(0) ?? {};
    if (config && validateConfig(config)) {
        return config;
    }
    await repair(memberUuid);
    return new Init();
}

export async function update(
    memberUuid: ResourceUUID,
    configUpdated: MemberConfig
) {
    await connection.query("UPDATE member SET config = $1 WHERE uuid = $2", [
        JSON.stringify(configUpdated),
        memberUuid
    ]);
}
