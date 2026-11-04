/**
 * the apps a member may sign in to through `/signin/authorize` - registered by an extension with
 * only a registered client with one of its own redirect addresses gets a code, so no
 * website can lure a member into handing a code to it. the code itself is only worth something together with the
 * PKCE verifier the app keeps
 */
type AppClient = {
    /** e.g. "opencuisine-ios" - what the app sends as `client_id` */
    id: string;
    /** shown to the member, e.g. "Open Cuisine für iOS" */
    name: string;
    /** the exact addresses the instance may send the code back to, e.g. "opencuisine://auth" */
    redirect_uri: string[];
    /** the extension that registered it */
    extension_code: string;
};

const clientRegistered = new Map<string, AppClient>();

/**
 * 
 */
export function registerAppClient(extensionCode: string, client: Omit<AppClient, "extension_code">): void {
    if (!/^[a-z0-9][a-z0-9._-]{1,63}$/.test(client.id)) {
        throw `invalid app client id ${client.id}`;
    }
    for (const uri of client.redirect_uri) {
        // a custom scheme of the app, or https - never plain http, never a fragment
        if (!/^([a-z][a-z0-9+.-]*):\/\/[^#\s]+$/i.test(uri) || /^http:/i.test(uri)) {
            throw `invalid redirect uri ${uri} of the app client ${client.id}`;
        }
    }
    const existing = clientRegistered.get(client.id);
    if (existing && existing.extension_code !== extensionCode) {
        throw `the app client ${client.id} is registered by the extension ${existing.extension_code} already`;
    }
    clientRegistered.set(client.id, { ...client, extension_code: extensionCode });
}

/**
 * 
 */
export function clearAppClientRegistered(): void {
    clientRegistered.clear();
}

/**
 * 
 */
export function getAppClient(id: unknown): AppClient | null {
    return typeof id === "string" ? clientRegistered.get(id) ?? null : null;
}

/**
 * 
 */
export function getAppClientAll(): AppClient[] {
    return [...clientRegistered.values()];
}
