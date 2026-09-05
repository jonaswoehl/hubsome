import type { Passkey, PasskeyRaw } from "@types";

/**
 * 
 */
export function extend(passkeyItem: PasskeyRaw): Passkey {
    passkeyItem._resource = "passkey";
    return passkeyItem as Passkey;
}

/**
 * converts a stored passkey into the shape @simplewebauthn/server expects
 */
export function toDescriptor(
    passkeyItem: Pick<PasskeyRaw, "credential_id" | "transports">
): { id: string; transports?: string[] } {
    return passkeyItem.transports
        ? { id: passkeyItem.credential_id, transports: passkeyItem.transports }
        : { id: passkeyItem.credential_id };
}
