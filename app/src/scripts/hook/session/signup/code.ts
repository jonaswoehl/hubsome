import type { TokenRaw } from "@src/types/index.js";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";
import { attemptValid } from "@src/scripts/shared/attempt-limit.js";
import * as config from "@src/config.js";
import { matchCode, normalizeCode } from "../signin/code.js";
import { executeVerified, type SignupExecuteData, type SignupExecuteResult } from "./execute.js";
import { verifyStored } from "./verify.js";

/**
 * completes a signup with the 6-digit code of the signup mail instead of its link - for a browser the link would not
 * open in, above all an app whose browser session signs up (`/signin/authorize` with `prompt=create`). the code
 * belongs to the signup token of the same mail: stored salted with that token and hashed, valid as long as the link.
 * five wrong codes for an address make every open signup mail of it invalid. creates the account as
 * `session/signup/execute` does, and signs nothing in
 */
export default async function (
    emailAddress: string,
    code: string,
    data?: SignupExecuteData
): Promise<SignupExecuteResult> {
    const address = String(emailAddress ?? "").trim();
    // on top of the five codes per address - nobody tries the codes of many addresses from one place
    if (!attemptValid(`signup-code:email:${address.toLowerCase()}`, config.signin.email.code.attempt_limit.address, config.signin.email.code.attempt_limit.window_ms)) {
        throw new shared.status.Status(429, "too many codes tried - try again later");
    }
    const normalized = normalizeCode(code);
    if (!normalized) {
        throw new shared.status.Status(400, "the code has 6 digits");
    }
    if (!address) {
        throw new shared.status.Status(403, "invalid code");
    }
    // the account does not exist yet - the open signup tokens of the address are found by the address they carry
    const result = await connection.query<TokenRaw>(
        "SELECT * FROM token WHERE type = 'signup' AND lower(config->>'email') = lower($1) AND (expires_at IS NULL OR expires_at > NOW()) ORDER BY created_at DESC",
        [address]
    );
    const match = await matchCode(result.rows, normalized);
    if (!match) {
        throw new shared.status.Status(403, "invalid code");
    }
    // the same checks as the link - and the token is used up by the account it creates
    return executeVerified(verifyStored(match), data);
}
