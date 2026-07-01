import type { GuestInsert, GuestRaw, ResourceUUID, SessionId } from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";

export async function create(guestData: GuestInsert): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
        gender_uuid = null,
        first_name = null,
        last_name = null,
        email = null,
        data = null,
        session_id
    } = guestData;
    if (!session_id || typeof session_id !== "string") {
        throw "no or invalid session id provided";
    }
    await connection.query(
        "INSERT INTO guest (uuid, gender_uuid, first_name, last_name, email, data, session_id) VALUES ($1, $2, $3, $4, $5, $6, $7)",
        [
            uuid,
            gender_uuid,
            first_name,
            last_name,
            email,
            data ? JSON.stringify(data) : null,
            session_id
        ]
    );
    return uuid;
}

export async function get(guestUuid: ResourceUUID): Promise<GuestRaw | null> {
    const result = await connection.query<GuestRaw>(
        "SELECT * FROM guest WHERE uuid = $1",
        [guestUuid]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function getBySessionId(
    sessionId: SessionId
): Promise<GuestRaw | null> {
    const result = await connection.query<GuestRaw>(
        "SELECT * FROM guest WHERE session_id = $1",
        [sessionId]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function clear(guestUuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM guest WHERE uuid = $1", [guestUuid]);
}

export async function clearBySessionId(sessionId: SessionId): Promise<void> {
    await connection.query("DELETE FROM guest WHERE session_id = $1", [sessionId]);
}

export async function setData(guestUuid: ResourceUUID, data: GuestRaw["data"]): Promise<void> {
    await connection.query(
        "UPDATE guest SET data = $1 WHERE uuid = $2", 
        [
            data ? JSON.stringify(data) : null,
            guestUuid
        ]
    )
}