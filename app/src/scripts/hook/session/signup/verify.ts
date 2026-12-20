import type { ResourceIdentifier, Token, TokenRaw } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import session from "@src/scripts/session/index.js";
import shared from "@src/scripts/shared/index.js";
import type { SignupTokenConfig } from "@src/scripts/session/signup.js";

/**
 * checks that a signup token is still valid, without consuming it
 */
export default async function (
    token: string
): Promise<{
    resource: ResourceIdentifier;
    config: SignupTokenConfig;
    token: Token;
}> {
    return verifyStored(await database.token.data.getValid(token, "signup"));
}

/** 
 * what `session/signup/verify` checks, for a signup token already read from the database - also by its code 
 */
export function verifyStored(tokenData: TokenRaw | null): {
    resource: ResourceIdentifier;
    config: SignupTokenConfig;
    token: Token;
} {
    if (!tokenData) {
        throw new shared.status.Status(403, "invalid or expired token");
    }
    const tokenExtended = database.token.shared.extend(tokenData);
    const config = tokenExtended.config as SignupTokenConfig | null;
    if (!config?.email) {
        throw new shared.status.Status(403, "invalid or expired token");
    }
    // the mode can be switched off while a mailed link is in flight, the resource it was asked for can be deleted and the domain rules can be tightened
    // a link handed out under an older configuration must not outlive it
    const resource = session.signup.resolveResource(tokenExtended.resource);
    session.signup.assertEmailAllowed(config.email);

    return {
        resource,
        config,
        token: tokenExtended
    };
}
