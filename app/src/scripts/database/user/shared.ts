import type { User, UserRaw } from "@types";

import database from "@src/scripts/database/index.js";

export async function extend(userItem: UserRaw): Promise<User> {
    const item = userItem as User;
    item.has_password = typeof userItem.password === "string" && userItem.password.length > 0;
    // the hash never reaches the cache, the render context or a session
    item.password = null;
    item.has_two_factor = await database.two_factor.data.isActive("user", userItem.uuid);
    userItem.gender = await (async function () {
        if (!userItem.gender_uuid) {
            return null;
        }
        const genderData = await database.gender.data.get(userItem.gender_uuid);
        if (!genderData) {
            throw `can not find gender with uuid ${userItem.gender_uuid}`;
        }
        return database.gender.shared.extend(genderData);
    })();
    if (userItem.gender_uuid) {
    }
    userItem.config = await database.user.config.get(userItem.uuid);
    userItem.role = await (async function () {
        const roleData = await database.role.data.get(userItem.role_uuid);
        if (!roleData) {
            throw `can not find role data for user ${userItem.uuid}`;
        }
        return await database.role.shared.extend(roleData);
    })();
    if (userItem.role_uuid) {
    }
    if (userItem.role) {
        await database.role.shared.extend(userItem.role);
    }
    const configReset = await database.user.config.resetIfInvalid(
        userItem.uuid,
        userItem.config
    );
    if (configReset) {
        userItem.config = configReset;
    }
    database.field.shared.markField("user", userItem);
    await database.field.shared.extendFieldData(userItem);
    userItem._resource = "user";
    return userItem as User;
}
