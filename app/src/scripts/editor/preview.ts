/**
 * the preview of the content of a page or post (page/edit, post/edit): the website in an iframe next to the editor,
 * with the cards as they are in the editor - nothing is saved. every change is kept on the server for the session of
 * the user by the listener shared/preview-content, the page of the item then shows it while its address carries the
 * parameter of the preview (see shared/preview). the listener is only bound in the views to edit the item, so a
 * session has a draft of an item only if its user may edit it - a draft shows the item even if it is not published
 */

import type { EditorContent, ResourceUUID, SessionId, Site } from "@types";

import { createPreviewDraft, previewQueryName } from "@src/scripts/shared/preview.js";

/** the resources whose content has a preview */
export const contentPreviewResource = ["page", "post"] as const;

export type ContentPreviewResource = typeof contentPreviewResource[number];

/** the content of the editor, by session and item (`<resource>:<uuid>`) */
const draft = createPreviewDraft<EditorContent[]>();

/**
 * keeps the content of the editor of an item for the preview of a session - cleaned as it would be saved
 */
export function setContentPreview(sessionId: SessionId, resource: ContentPreviewResource, uuid: ResourceUUID, content: EditorContent[]): void {
    draft.set(sessionId, `${resource}:${uuid}`, content);
}

/**
 * drops the content of the preview of an item - once it is saved
 */
export function clearContentPreview(sessionId: SessionId, resource: ContentPreviewResource, uuid: ResourceUUID): void {
    draft.clear(sessionId, `${resource}:${uuid}`);
}

/**
 * the content of the preview of a page or post for a request - null without the parameter of the preview, or without
 * a draft of the session for this item
 */
export function getContentPreview(sessionId: SessionId | null | undefined, query: Record<string, unknown> | null | undefined, site: Pick<Site, "_resource" | "uuid">): EditorContent[] | null {
    if (!sessionId || query?.[previewQueryName.content] === undefined) {
        return null;
    }
    return draft.get(sessionId, `${site._resource}:${site.uuid}`);
}

/**
 * the item with the content of the preview: its html, styles and scripts compiled from it, the item itself unchanged.
 * each card is marked in the html, so the preview links it with its card in the editor (see static/assets/scripts/
 * content-preview-card). `text`: its texts as well, so they are edited in the preview - for the iframe of the backend
 * only, which takes the marks out (a tab of its own shows the page as it is)
 */
export async function applyContentPreview<T extends Site>(site: T, content: EditorContent[], option: { text?: boolean } = {}): Promise<T> {
    // loaded when needed, as `editor/editor` does: the cards load before the engine the conversion needs
    const { compileSiteContent } = await import("../shared/convert.js");
    return { ...site, content, ...(await compileSiteContent(content, { marker: true, text: option.text === true })) };
}
