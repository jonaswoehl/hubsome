import type { ResourceIdentifier, ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import hook from "@src/scripts/hook/index.js";
import shared from "@src/scripts/shared/index.js";
import { encrypt } from "@src/scripts/shared/password.js";
import { getIssuerName } from "./shared.js";

/**
 * starts the setup of a second factor for an account: a new secret for the authenticator app, as text, as its
 * `otpauth://` address and as a QR code (svg, as a data url for an `<img>`). the factor counts only once the first
 * code confirmed it (`two-factor/setup-confirm`) - a setup started before is replaced, a confirmed factor as well
 *
 * @param account what the app names the entry - the email of the account
 */
export default async function (resource: ResourceIdentifier, resourceUuid: ResourceUUID, account: string): Promise<{
    secret: string;
    uri: string;
    qr: string;
}> {
    const secret = shared.totp.createSecret();
    await database.two_factor.data.create(resource, resourceUuid, encrypt(secret));
    const uri = shared.totp.getUri(secret, getIssuerName(), account);
    const qr = hook["render/barcode"]("QR", uri, { format: "svg", output: "base64", width: 6 });
    return {
        // in groups of four, the way apps show a key to type in
        secret: secret.match(/.{1,4}/g)?.join(" ") ?? secret,
        uri,
        qr
    };
}
