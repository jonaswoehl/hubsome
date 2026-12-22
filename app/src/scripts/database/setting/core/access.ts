import type { ResourceUUID, SettingCoreAccess, SettingRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import { decryptOrNull, encrypt } from "@src/scripts/shared/password.js";
import { resolve } from "@src/scripts/shared/issuer.js";

export class Init implements SettingCoreAccess {
    frontend: SettingCoreAccess["frontend"];
    backend: SettingCoreAccess["backend"];
    private: SettingCoreAccess["private"];
    constructor() {
        ((this.frontend = {
            member: {
                active: true,
                filter: null,
                // off by default: an instance that never asked for self registration must not get it handed to it by an update
                signup: {
                    mode: "disabled",
                    domain: {
                        // `exclude` with an empty list, so switching the signup on does not also bring a domain gate nobody configured
                        mode: "exclude",
                        subdomain: false,
                        list: null
                    },
                    block_subaddressing: false,
                    block_role_address: false
                },
                mail: {
                    welcome: false,
                    activated: true,
                    notify: null
                }
            }
        }),
            (this.backend = {
                user: {
                    active: true,
                    filter: null
                }
            }),
            (this.private = {
                active: false,
                password: null
            }));
    }
}

export async function get(): Promise<SettingCoreAccess> {
    const result = await connection.query<SettingRaw>(
        "SELECT * FROM setting WHERE kind = $1 AND type = $2",
        ["core", "access"]
    );
    const settingRow = result.rows.at(0);
    if (!settingRow?.data || settingRow.type !== "access") {
        throw "can not find setting data";
    }
    const { data } = settingRow;
    if (data.private.password && Array.isArray(data.private.password)) {
        for (const item of data.private.password) {
            item.value = decryptOrNull(item.value, "a password of the private mode") ?? "";
        }
    }
    // a setting from before the mails around a signup
    data.frontend.member.mail ??= new Init().frontend.member.mail!;
    return data;
}

export async function update(
    data: SettingCoreAccess,
    userUuid?: ResourceUUID | null
): Promise<void> {
    userUuid = resolve(userUuid, "updated_by");
    if (data.private.password && Array.isArray(data.private.password)) {
        for (const item of data.private.password) {
            item.value = encrypt(item.value);
        }
    }
    await connection.query(
        "UPDATE setting SET data = $1, updated_by = $2 WHERE kind = $3 AND type = $4",
        [data, userUuid, "core", "access"]
    );
}
