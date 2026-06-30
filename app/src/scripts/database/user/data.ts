import type {
    ResourceUUID,
    User,
    UserInsert,
    UserRaw,
    UserUpdate
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";
import { Init as ConfigInit } from "@src/scripts/database/user/config.js";

export async function create(userData: UserInsert): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
        gender_uuid = null,
        first_name = null,
        last_name = null,
        email,
        business_uuid = null,
        role_uuid,
        active = false,
        config = new ConfigInit(),
        created_by
    } = userData;
    for (const key in userData) {
        if (userData[key as keyof UserInsert] === undefined) {
            throw `missing ${key}`;
        }
    }
    await connection.query(
        "INSERT INTO `user` (uuid, gender_uuid, first_name, last_name, email, business_uuid, role_uuid, active, config, created_by) VALUES ( ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
            uuid,
            gender_uuid,
            first_name,
            last_name,
            email,
            business_uuid,
            role_uuid,
            active,
            JSON.stringify(config),
            created_by
        ]
    );
    return uuid;
}

export async function get(userUuid: ResourceUUID): Promise<UserRaw | null> {
    const [rows] = await connection.query<UserRaw[]>(
        "SELECT * FROM `user` WHERE uuid=?",
        [userUuid]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
}

export async function getUuid(
    userEmail: User["email"]
): Promise<ResourceUUID | null> {
    const [rows] = await connection.query<UserRaw[]>(
        "SELECT uuid FROM `user` WHERE email=?",
        [userEmail]
    );
    return rows.length > 0 ? (rows.at(0)?.uuid ?? null) : null;
}

export async function remove(userUuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM `user` WHERE uuid=?", [userUuid]);
}

export async function update(userData: UserUpdate): Promise<void> {
    const {
        uuid,
        gender_uuid = null,
        first_name = null,
        last_name = null,
        email,
        business_uuid = null,
        role_uuid = null,
        active = false,
        updated_by
    } = userData;
    for (const key in userData) {
        if (userData[key as keyof UserUpdate] === undefined) {
            throw `missing ${key}`;
        }
    }
    await connection.query(
        "UPDATE `user` SET gender_uuid=?, first_name=?, last_name=?, email=?, business_uuid=?, role_uuid=?, active=?, updated_by=? WHERE uuid=?",
        [
            gender_uuid,
            first_name,
            last_name,
            email,
            business_uuid,
            role_uuid,
            active,
            updated_by,
            uuid
        ]
    );
}

export async function verifyEmail(userEmail: string): Promise<void> {
    const [rows] = await connection.query<UserRaw[]>(
        "SELECT * FROM `user` WHERE email=?",
        [userEmail]
    );
    if (rows.length === 0) {
        throw `user with email ${userEmail} not found`;
    }
}
