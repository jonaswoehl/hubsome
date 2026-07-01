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
        'INSERT INTO "user" (uuid, gender_uuid, first_name, last_name, email, business_uuid, role_uuid, active, config, created_by) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)',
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
    const result = await connection.query<UserRaw>(
        'SELECT * FROM "user" WHERE uuid = $1',
        [userUuid]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function getUuid(
    userEmail: User["email"]
): Promise<ResourceUUID | null> {
    const result = await connection.query<UserRaw>(
        'SELECT uuid FROM "user" WHERE email = $1',
        [userEmail]
    );
    return result.rows.length > 0 ? (result.rows.at(0)?.uuid ?? null) : null;
}

export async function remove(userUuid: ResourceUUID): Promise<void> {
    await connection.query('DELETE FROM "user" WHERE uuid = $1', [userUuid]);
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
        'UPDATE "user" SET gender_uuid = $1, first_name = $2, last_name = $3, email = $4, business_uuid = $5, role_uuid = $6, active = $7, updated_by = $8 WHERE uuid = $9',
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
    const result = await connection.query<UserRaw>(
        'SELECT * FROM "user" WHERE email = $1',
        [userEmail]
    );
    if (result.rows.length === 0) {
        throw `user with email ${userEmail} not found`;
    }
}
