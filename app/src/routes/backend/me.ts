import express, { type NextFunction } from "express";
import crypto from "crypto";
const router = express.Router();

import database from "@src/scripts/database/index.js";
import type { HTTPRequest, HTTPResponse, Session } from "@types";

/** a signin of the user in a browser - the stored session, without its data */
export type MeSession = {
    /** a hash of the id of the session - the id itself would sign in whoever has it, see `getSessionKey` */
    key: string;
    created_at: Date;
    updated_at: Date;
    /** whether it is the session of this request */
    own: boolean;
    /** active within the last 5 minutes */
    live: boolean;
};

/**
 * the key a session is named by in the view and in the listener me/session-end - not its id, which is a credential
 */
export function getSessionKey(sessionId: string): string {
    return crypto.createHash("sha256").update(sessionId).digest("hex").slice(0, 16);
}

/**
 * the sessions the user is signed in to the backend with - the current one first, then by the latest activity
 */
export async function getMeSession(userUuid: string, sessionId: string | undefined): Promise<MeSession[]> {
    const now = Date.now();
    const sessionAll: Session[] = (await database.session.all.get()) ?? [];
    return sessionAll
        .filter(item =>
            item.data?.user?.uuid === userUuid &&
            !(item.expires_at && new Date(item.expires_at).getTime() < now)
        )
        .map(item => {
            const updated_at = new Date(item.updated_at ?? item.created_at);
            return {
                key: getSessionKey(item.session_id),
                created_at: new Date(item.created_at),
                updated_at,
                own: item.session_id === sessionId,
                live: now - updated_at.getTime() < 5 * 60 * 1000
            };
        })
        .sort((a, b) => Number(b.own) - Number(a.own) || b.updated_at.getTime() - a.updated_at.getTime());
}

router.get("/", async (req: HTTPRequest, res: HTTPResponse, next: NextFunction) => {
    const userUuid = res.locals.session.user!.uuid;
    res.render("site/me/index", {
        passkey: await database.passkey.data.getByResource("user", userUuid),
        me_session: await getMeSession(userUuid, req.sessionID)
    });
});

export default router;
