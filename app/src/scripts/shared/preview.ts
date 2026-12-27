/**
 * the previews of the backend: the website in an iframe with values a user tries out and has not saved - the options
 * of the theme (setting/theme) and the content of a page or post (page/edit, post/edit). the values are kept on the
 * server by the session of the user, in memory only. the preview is a page of the website in the same browser, so it
 * has the same session: nobody else sees a draft, whatever address they open
 */

import type { SessionId } from "@types";

/**
 * the query parameters of a page of a preview - without one a page never shows a draft, not even to the user who made
 * it. a draft follows the address of the request rather than the session, as a session has one context for all its
 * pages: the next page opened without the parameter shows what is saved again
 */
export const previewQueryName = {
    theme: "@hubsome-theme-preview",
    content: "@hubsome-content-preview",
    /** the uuid of the partial whose draft the page is rendered with - besides `content` (see `template/preview`) */
    template: "@hubsome-template-preview"
} as const;

/** how long a draft is kept without a change */
const draftLifetimeMs = 60 * 60 * 1000;

export type PreviewDraft<T> = {
    /** keeps the value of a session under a key, until it is dropped or kept longer than an hour without a change */
    set(sessionId: SessionId, key: string, value: T): void;
    /** the value of a session under a key - null for none, or one older than an hour */
    get(sessionId: SessionId, key: string): T | null;
    clear(sessionId: SessionId, key: string): void;
};

/**
 * whether a request asks for a draft of a preview - e.g. the texts of such a page do not get into the dictionary
 */
export function isPreviewRequest(query: Record<string, unknown> | null | undefined): boolean {
    return !!query && Object.values(previewQueryName).some(name => query[name] !== undefined);
}

/**
 * a store of the drafts of a preview, by session and key - the values that are tried out, in memory only. a draft
 * nobody changed for an hour is dropped with the next one that is set
 */
export function createPreviewDraft<T>(): PreviewDraft<T> {
    const draft = new Map<string, { value: T; updatedAt: number }>();
    return {
        set(sessionId, key, value) {
            const now = Date.now();
            for (const [entry, item] of draft) {
                if (now - item.updatedAt > draftLifetimeMs) {
                    draft.delete(entry);
                }
            }
            draft.set(getKey(sessionId, key), { value, updatedAt: now });
        },
        get(sessionId, key) {
            const item = draft.get(getKey(sessionId, key));
            return item && Date.now() - item.updatedAt <= draftLifetimeMs ? item.value : null;
        },
        clear(sessionId, key) {
            draft.delete(getKey(sessionId, key));
        }
    };
}

/**
 * the key of a draft in the store - a session has one per key
 */
function getKey(sessionId: SessionId, key: string): string {
    return `${sessionId}\u0000${key}`;
}
