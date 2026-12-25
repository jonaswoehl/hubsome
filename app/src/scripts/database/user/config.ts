import type { ResourceUUID, UserConfig, UserRaw } from "@types";

import shared from "@src/scripts/shared/index.js";
import connection from "@src/scripts/database/setup/connection.js";
import database from "@src/scripts/database/index.js";

export class Init implements UserConfig {
    locale: UserConfig["locale"];
    theme: UserConfig["theme"];
    layout: UserConfig["layout"];
    constructor() {
        this.locale = "auto";
        this.theme = {
            color: "auto"
        };
        this.layout = {
            aside: {
                open: true
            },
            navigation: {
                open: true
            },
            file: {
                browser: {
                    layout: "list"
                }
            },
            editor: {
                card: {
                    minimized: []
                },
                preview: {
                    mode: "off",
                    width: "desktop",
                    shown: "split"
                }
            }
        };
    }
}

export async function get(userUuid: ResourceUUID): Promise<UserConfig> {
    const result = await connection.query<UserRaw>(
        'SELECT config FROM "user" WHERE uuid = $1',
        [userUuid]
    );
    if (result.rows.length === 0) {
        throw `user with uuid ${userUuid} not found`;
    }
    return result.rows.at(0)?.config ?? (await reset(userUuid));
}

export async function update(
    userUuid: ResourceUUID,
    config: UserConfig
): Promise<void> {
    await connection.query('UPDATE "user" SET config = $1 WHERE uuid = $2', [
        JSON.stringify(config),
        userUuid
    ]);
}

export async function reset(userUuid: ResourceUUID): Promise<UserConfig> {
    const userData = await database.user.data.get(userUuid);
    if (!userData) {
        throw `user with uuid ${userUuid} not found`;
    }
    const init = new Init();
    await connection.query('UPDATE "user" SET config = $1 WHERE uuid = $2', [
        JSON.stringify(init),
        userUuid
    ]);
    return init;
}

export async function resetIfInvalid(
    userUuid: ResourceUUID,
    config: object
): Promise<UserConfig | undefined> {
    const userData = await database.user.data.get(userUuid);
    if (!userData) {
        throw `user with uuid ${userUuid} not found`;
    }
    const init = new Init();
    if (shared.object.compareRecursive(init, config)) {
        return;
    }
    // a key added to the config since (also a nested one, e.g. `layout.file`) is filled in with
    // its default, rather than resetting everything the user set - only a config that does not fit is reset
    const configCompleted = shared.object.mergeDeep<UserConfig>(init, config);
    if (shared.object.compareRecursive(init, configCompleted)) {
        await update(userUuid, configCompleted);
        return configCompleted;
    }
    const configReset = await reset(userUuid);
    return configReset;
}
