/**
 * 
 */
export function base64URLToBuffer(value: string): ArrayBuffer {
    const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const binary = atob(padded);
    const buffer = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
        buffer[i] = binary.charCodeAt(i);
    }
    return buffer.buffer;
}

/**
 * 
 */
export function bufferToBase64URL(buffer: ArrayBuffer): string {
    let binary = "";
    for (const byte of new Uint8Array(buffer)) {
        binary += String.fromCharCode(byte);
    }
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/**
 * 
 */
export function decodeCreationOptions(
    options: Record<string, any>
): CredentialCreationOptions {
    return {
        publicKey: {
            ...options,
            challenge: base64URLToBuffer(options.challenge),
            user: {
                ...options.user,
                id: base64URLToBuffer(options.user.id)
            },
            excludeCredentials: (options.excludeCredentials ?? []).map(
                (item: Record<string, any>) => ({
                    ...item,
                    id: base64URLToBuffer(item.id)
                })
            )
        }
    } as unknown as CredentialCreationOptions;
}

/**
 * 
 */
export function decodeRequestOptions(
    options: Record<string, any>
): CredentialRequestOptions {
    return {
        publicKey: {
            ...options,
            challenge: base64URLToBuffer(options.challenge),
            allowCredentials: (options.allowCredentials ?? []).map(
                (item: Record<string, any>) => ({
                    ...item,
                    id: base64URLToBuffer(item.id)
                })
            )
        }
    } as unknown as CredentialRequestOptions;
}

/**
 * 
 */
export function encodeRegistrationCredential(
    credential: PublicKeyCredential
): Record<string, any> {
    const response = credential.response as AuthenticatorAttestationResponse;
    return {
        id: credential.id,
        rawId: bufferToBase64URL(credential.rawId),
        response: {
            clientDataJSON: bufferToBase64URL(response.clientDataJSON),
            attestationObject: bufferToBase64URL(response.attestationObject),
            transports: response.getTransports?.() ?? []
        },
        authenticatorAttachment: credential.authenticatorAttachment ?? undefined,
        clientExtensionResults: credential.getClientExtensionResults(),
        type: credential.type
    };
}

/**
 * 
 */
export function encodeAuthenticationCredential(
    credential: PublicKeyCredential
): Record<string, any> {
    const response = credential.response as AuthenticatorAssertionResponse;
    return {
        id: credential.id,
        rawId: bufferToBase64URL(credential.rawId),
        response: {
            clientDataJSON: bufferToBase64URL(response.clientDataJSON),
            authenticatorData: bufferToBase64URL(response.authenticatorData),
            signature: bufferToBase64URL(response.signature),
            userHandle: response.userHandle
                ? bufferToBase64URL(response.userHandle)
                : undefined
        },
        authenticatorAttachment: credential.authenticatorAttachment ?? undefined,
        clientExtensionResults: credential.getClientExtensionResults(),
        type: credential.type
    };
}
