import type { AiChatRaw, ResourceUUID } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

/**
 * the conversations with the assistant. every query for someone names them, so no one reaches the conversation
 * of another by its uuid
 */

export async function getByIssuer(uuid: ResourceUUID, createdBy: ResourceUUID): Promise<AiChatRaw | null> {
    const { rows } = await connection.query<AiChatRaw>("SELECT * FROM ai_chat WHERE uuid = $1 AND created_by = $2", [uuid, createdBy]);
    return rows.at(0) ?? null;
}

/**
 * the conversations of someone without what was said, the one that went on last first
 */
export async function list(createdBy: ResourceUUID, limit: number): Promise<Omit<AiChatRaw, "state">[]> {
    const { rows } = await connection.query<AiChatRaw>(
        "SELECT id, uuid, title, version, created_at, created_by, updated_at, updated_by FROM ai_chat WHERE created_by = $1 ORDER BY updated_at DESC, id DESC LIMIT $2",
        [createdBy, limit]
    );
    return rows;
}

export async function create(data: Pick<AiChatRaw, "uuid" | "title" | "state" | "created_by">): Promise<void> {
    await connection.query(
        "INSERT INTO ai_chat (uuid, title, state, created_by) VALUES ($1, $2, $3, $4)",
        [data.uuid, data.title, JSON.stringify(data.state), data.created_by]
    );
}

/**
 * saves how a conversation went on
 * @param version the version it was read with
 * @returns the new version - null when it was deleted or went on elsewhere in the meantime, and nothing was saved
 */
export async function saveState(uuid: ResourceUUID, version: number, updatedBy: ResourceUUID, state: AiChatRaw["state"]): Promise<number | null> {
    const { rows } = await connection.query<AiChatRaw>(
        "UPDATE ai_chat SET state = $3, version = version + 1, updated_at = CURRENT_TIMESTAMP, updated_by = $4 WHERE uuid = $1 AND version = $2 RETURNING version",
        [uuid, version, JSON.stringify(state), updatedBy]
    );
    return rows.at(0)?.version ?? null;
}

/**
 * @returns whether the conversation exists and is theirs
 */
export async function rename(uuid: ResourceUUID, createdBy: ResourceUUID, title: string): Promise<boolean> {
    const { rowCount } = await connection.query("UPDATE ai_chat SET title = $3, updated_by = $2 WHERE uuid = $1 AND created_by = $2", [uuid, createdBy, title]);
    return (rowCount ?? 0) > 0;
}

/**
 * @returns whether the conversation existed and was theirs
 */
export async function remove(uuid: ResourceUUID, createdBy: ResourceUUID): Promise<boolean> {
    const { rowCount } = await connection.query("DELETE FROM ai_chat WHERE uuid = $1 AND created_by = $2", [uuid, createdBy]);
    return (rowCount ?? 0) > 0;
}

export async function removeByIssuer(createdBy: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM ai_chat WHERE created_by = $1", [createdBy]);
}

/**
 * deletes the conversations that did not go on for the given number of days
 * @returns how many were deleted
 */
export async function removeOlderThan(days: number): Promise<number> {
    const { rowCount } = await connection.query(
        "DELETE FROM ai_chat WHERE updated_at < (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') - make_interval(days => $1)",
        [days]
    );
    return rowCount ?? 0;
}
