import type { SessionId, Session, Cookie, SessionDataRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function getBySessionId(
    sessionId: SessionId
): Promise<Session | null> {
    const [rows] = await connection.query<Session[]>(
        "SELECT * FROM session WHERE session_id=?",
        [sessionId]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
}

export async function updateCookieConsent(
    sessionId: SessionId,
    consent: Cookie["uuid"][]
): Promise<void> {
    if (consent && !Array.isArray(consent)) {
        throw `consent must be null or array, is ${typeof consent}`;
    }
    const sessionData = await getBySessionId(sessionId);
    if (!sessionData) {
        throw "no session data found";
    }
    sessionData.data.cookie_consent.submit = true;
    sessionData.data.cookie_consent.consent = consent;
    await updateData(sessionId, sessionData.data);
}

export async function updateData(
    sessionId: SessionId,
    data: SessionDataRaw
): Promise<void> {
    await connection.query("UPDATE session SET data=? WHERE session_id=?", [
        JSON.stringify(data),
        sessionId
    ]);
}

export async function remove(sessionId: SessionId): Promise<void> {
    await connection.query("DELETE FROM session WHERE session_id=?", [
        sessionId
    ]);
}
