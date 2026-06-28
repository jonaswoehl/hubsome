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
        "INSERT INTO guest (uuid, gender_uuid, first_name, last_name, email, data, session_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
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
    const [rows] = await connection.query<GuestRaw[]>(
        "SELECT * FROM guest WHERE uuid=?",
        [guestUuid]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
}

export async function getBySessionId(
    sessionId: SessionId
): Promise<GuestRaw | null> {
    const [rows] = await connection.query<GuestRaw[]>(
        "SELECT * FROM guest WHERE session_id=?",
        [sessionId]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
}

export async function clear(guestUuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM guest WHERE uuid=?", [guestUuid]);
}

export async function clearBySessionId(sessionId: SessionId): Promise<void> {
    await connection.query("DELETE FROM guest WHERE session_id=?", [sessionId]);
}

export async function setData(guestUuid: ResourceUUID, data: GuestRaw["data"]): Promise<void> {
    await connection.query(
        "UPDATE guest SET data=? WHERE uuid=?", 
        [
            data ? JSON.stringify(data) : null,
            guestUuid
        ]
    )
}