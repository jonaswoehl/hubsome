import type { AppClientGrant } from "@types";

/**
 * the apps a member may sign in to - registered by an extension with `utility.api.client`:
 *
 * - `authorization_code` (`/signin/authorize`): only a registered client with one of its own redirect addresses gets a
 *   code, so no website can lure a member into handing a code to it. the code itself is only worth something together
 *   with the PKCE verifier the app keeps
 * - `device_code` (`/signin/device`): for a device without a browser, e.g. a TV - it shows a code the member confirms
 *   on a device they are signed in on
 */
type AppClient = {
    /** e.g. "opencuisine-ios" - what the app sends as `client_id` */
    id: string;
    /** shown to the member, e.g. "Open Cuisine für iOS" */
    name: string;
    /** the exact addresses the instance may send the code back to, e.g. "opencuisine://auth" */
    redirect_uri: string[];
    /** how it signs in - `authorization_code` unless it says otherwise */
    grant: AppClientGrant[];
    /** the extension that registered it */
    extension_code: string;
};

const clientRegistered = new Map<string, AppClient>();

/**
 * registers an app client of an extension - a client without the grant `authorization_code` needs no redirect address
 */
export function registerAppClient(
    extensionCode: string,
    client: Omit<AppClient, "extension_code" | "grant"> & { grant?: AppClientGrant[] }
): void {
    if (!/^[a-z0-9][a-z0-9._-]{1,63}$/.test(client.id)) {
        throw `invalid app client id ${client.id}`;
    }
    for (const uri of client.redirect_uri) {
        // a custom scheme of the app, or https - never plain http, never a fragment
        if (!/^([a-z][a-z0-9+.-]*):\/\/[^#\s]+$/i.test(uri) || /^http:/i.test(uri)) {
            throw `invalid redirect uri ${uri} of the app client ${client.id}`;
        }
    }
    const grant: AppClientGrant[] = client.grant?.length ? [...new Set(client.grant)] : ["authorization_code"];
    if (grant.some(item => item !== "authorization_code" && item !== "device_code")) {
        throw `invalid grant of the app client ${client.id}`;
    }
    if (grant.includes("authorization_code") && client.redirect_uri.length === 0) {
        throw `the app client ${client.id} signs in through a browser and needs a redirect uri`;
    }
    const existing = clientRegistered.get(client.id);
    if (existing && existing.extension_code !== extensionCode) {
        throw `the app client ${client.id} is registered by the extension ${existing.extension_code} already`;
    }
    clientRegistered.set(client.id, { ...client, grant, extension_code: extensionCode });
}

/**
 * 
 */
export function clearAppClientRegistered(): void {
    clientRegistered.clear();
}

/**
 * the registered client of an id - with `grant`, only if it signs in that way
 */
export function getAppClient(id: unknown, grant?: AppClientGrant): AppClient | null {
    const client = typeof id === "string" ? clientRegistered.get(id) ?? null : null;
    return client && (!grant || client.grant.includes(grant)) ? client : null;
}

/**
 * 
 */
export function getAppClientAll(): AppClient[] {
    return [...clientRegistered.values()];
}
