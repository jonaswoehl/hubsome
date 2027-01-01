import type {
    ResourceUUID,
    SocketClient,
    EditorCard,
    Template,
    User,
    UserConfig,
    UserConfigEditorPreview
} from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import file from "@src/scripts/file/index.js";
import hook from "@src/scripts/hook/index.js";
import { isBackendPageAllowed } from "@src/scripts/session/backend-access.js";
import core from "@src/scripts/core/index.js";
import { getActive, getPageLocale } from "@src/scripts/core/background_job/notify.js";
import { cacheMedia } from "@src/scripts/core/cache/media.js";
import { getBackendLocale, isBackendLocale, translate as translateBackend } from "@src/scripts/locale/backend.js";
import { getEditorCardList } from "@src/scripts/editor/editor-card.js";
import { getLinkGroup } from "@src/scripts/editor/link.js";
import { getEditorPatternList } from "@src/scripts/editor/pattern.js";
import { getEditorCardIcon } from "@src/scripts/editor/style.js";
import { createMediaPathRelative, createMediaUrlPath } from "@src/scripts/file/utility.js";
import * as clientPage from "@src/scripts/session/client-page.js";
import shared from "@src/scripts/shared/index.js";
import { isTemplatePartial } from "@src/scripts/template/preview.js";

/** how many minimized cards of the editor the config of a user keeps - see `layout.editor.card.minimized` of `UserConfig` */
const editorCardMinimizedMax = 500;

export default function (
    socket: SocketClient,
    sessionData: SocketClient["session"]
) {
    function getUserUuid(): ResourceUUID {
        const userUuid = sessionData.data?.user?.uuid;
        if (!userUuid) {
            throw "no signed in user found for this socket session";
        }
        return userUuid;
    }

    /**
     * stores the config of the user - and in the session as well, from which the pages are rendered (as
     * `setIssuerConfig` does)
     */
    async function saveUserConfig(userUuid: ResourceUUID, config: UserConfig): Promise<void> {
        await database.user.config.update(userUuid, config);
        const cacheSession = core.cache.session.get(sessionData.session_id, "backend", false);
        if (cacheSession?.session.user) {
            cacheSession.session.user.config = config;
        }
        const issuer = cacheSession?.session.issuer?.backend;
        if (issuer && issuer.resource !== "setup") {
            (issuer as User).config = config;
        }
    }

    // the background jobs of the user that did not end - asked for by every page that was loaded or connects again
    socket.on("background_job/active", async (_data, callback) => {
        try {
            const page = clientPage.get(socket.handshake.client_uuid, sessionData.session_id);
            callback(await getActive(getUserUuid(), page ? getPageLocale(page.connection) : "en"));
        } catch (error) {
            console.error("unable to list the background jobs of a user", error);
        }
    });

    // enrollment/management of passkeys for the signed in backend user
    socket.on("passkey/registration-options", async (data, callback) => {
        try {
            callback({
                status: "success",
                data: await hook["passkey/registration/options"]("user", getUserUuid())
            });
        } catch (error) {
            callback({
                status: "error",
                error
            });
        }
    });

    socket.on("passkey/registration-verify", async (data: { challenge: string, credential: any, name?: string | null }, callback) => {
        try {
            const { challenge, credential, name } = data;
            callback({
                status: "success",
                data: await hook["passkey/registration/verify"](
                    "user",
                    getUserUuid(),
                    challenge,
                    credential,
                    name
                )
            });
        } catch (error) {
            callback({
                status: "error",
                error
            });
        }
    });

    // the cards of the editor - those of hubsome and of the extensions, in the language of the user
    socket.on("editor/get-cards", (callback) => {
        // the language of the interface of the user - as for the context of a listener
        const cacheSession = core.cache.session.get(sessionData.session_id, "backend", false);
        const localeBackend = cacheSession?.connection?.request?.locale_backend;
        const locale = isBackendLocale(localeBackend) ? localeBackend : getBackendLocale(cacheSession?.session?.user?.config);
        const cards: EditorCard[] = getEditorCardList(term => translateBackend(term, locale), getEditorCardIcon);
        callback(cards);
    });

    // the patterns of the editor - those of the theme, the extensions and hubsome
    socket.on("editor/get-patterns", (callback) => {
        const cacheSession = core.cache.session.get(sessionData.session_id, "backend", false);
        const localeBackend = cacheSession?.connection?.request?.locale_backend;
        const locale = isBackendLocale(localeBackend) ? localeBackend : getBackendLocale(cacheSession?.session?.user?.config);
        callback(getEditorPatternList(core.cache.theme.get("data")?.config.setting?.editor?.pattern, locale, getEditorCardIcon));
    });

    // a card of the editor the user minimized or opened again - kept in the config of the user, so the card is shown
    // as it was left the next time a page with it is loaded (see `layout.editor.card.minimized` of `UserConfig`)
    socket.on("user/config/set-editor-card-minimized", async (data: { id?: unknown; minimized?: unknown } | null, callback) => {
        try {
            const userUuid = getUserUuid();
            const id = data?.id;
            if (typeof id !== "string" || !/^[\w-]{1,64}$/.test(id) || typeof data?.minimized !== "boolean") {
                throw "the card is not given as an id and whether it is minimized";
            }
            const config = await database.user.config.get(userUuid);
            const minimized = (config.layout.editor?.card?.minimized ?? []).filter(item => item !== id);
            if (data.minimized) {
                minimized.push(id);
            }
            // the cards minimized last - an id of a card deleted since or never saved stays only until then
            config.layout.editor = { ...config.layout.editor, card: { minimized: minimized.slice(-editorCardMinimizedMax) } };
            await saveUserConfig(userUuid, config);
            callback?.({ status: "success" });
        } catch (error) {
            callback?.({ status: "error", error });
        }
    });

    // the preview of the content beside the editor, as the user left it - kept in the config of the user, so it is
    // shown that way on the next page with an editor (see `layout.editor.preview` of `UserConfig`)
    socket.on("user/config/set-editor-preview", async (data: Partial<Record<keyof UserConfigEditorPreview, unknown>> | null, callback) => {
        try {
            const userUuid = getUserUuid();
            const mode = data?.mode;
            const width = data?.width;
            const shown = data?.shown;
            if (!(mode === "off" || mode === "split" || mode === "only") || !(width === "desktop" || width === "tablet" || width === "mobile") || !(shown === "split" || shown === "only")) {
                throw "the preview is not given as its mode, width and the mode it opens in";
            }
            const config = await database.user.config.get(userUuid);
            config.layout.editor = { card: { minimized: [] }, ...config.layout.editor, preview: { mode, width, shown } };
            await saveUserConfig(userUuid, config);
            callback?.({ status: "success" });
        } catch (error) {
            callback?.({ status: "error", error });
        }
    });

    // the images of the media a card of the editor may show (a field of type media) - the published originals
    socket.on("editor/get-media", (data: { search?: string } | null, callback) => {
        try {
            getUserUuid();
            const search = typeof data?.search === "string" ? data.search.trim().toLowerCase() : "";
            const media = [...cacheMedia.entries()]
                .filter(([url, item]) => (
                    item.config?.original === true &&
                    item.published !== false &&
                    (!search || url.toLowerCase().includes(search) || item.display_name?.toLowerCase().includes(search))
                ))
                .sort(([, a], [, b]) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
                .slice(0, 60)
                .map(([url, item]) => ({ url, name: item.display_name || `${item.name}.${item.extension}` }));
            callback({ status: "success", data: media });
        } catch (error) {
            callback({ status: "error", error });
        }
    });

    // an image uploaded from a card of the editor (a field of type media) - a custom media of the item that is edited,
    // with its sizes, as an upload in its files would be. the result goes back as `editor/media-created`, with the
    // `request` the browser sent along
    socket.receive("editor/media", async function (meta, buffer, data: {
        name?: string;
        type?: string;
        request?: string;
        resource?: string;
        uuid?: string;
    } | null) {
        if (meta.status !== "done") {
            return;
        }
        const request = typeof data?.request === "string" ? data.request : null;
        try {
            const userUuid = getUserUuid();
            const resource = data?.resource;
            const uuid = data?.uuid;
            if (typeof resource !== "string" || !resource || typeof uuid !== "string" || !uuid) {
                throw "the editor does not belong to an item the image could be stored with";
            }
            if (!isBackendPageAllowed(userUuid, resource, "update")) {
                throw `the role of the user does not allow to change the resource ${resource}`;
            }
            if (!core.cache.core.get<{ uuid: string }>(resource)?.some(item => item.uuid === uuid)) {
                throw `there is no ${resource} ${uuid}`;
            }
            const extension = (data?.name?.split(".").at(-1) ?? "").toLowerCase();
            if (!/^image\//.test(data?.type ?? "") || !["png", "jpg", "jpeg", "webp", "gif", "avif"].includes(extension)) {
                throw "only images can be uploaded here (png, jpg, webp, gif, avif)";
            }
            if (!buffer || buffer.length === 0) {
                throw "the upload is empty";
            }
            // a name of its own - an upload of the same name would replace the image another card shows. `_` separates
            // the size in the name of a media, so it is not part of it
            const base = (data?.name ?? "image").slice(0, -(extension.length + 1)).toLowerCase()
                .replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "image";
            const name = `${base}-${shared.uuid.create().slice(0, 8)}`;
            await hook["file/media/create-file"](buffer, {
                type: "custom",
                resource,
                uuid,
                name,
                extension,
                resize: true,
                created_by: userUuid
            });
            // the original is kept as png, its versions in their sizes
            const url = createMediaUrlPath({ path: createMediaPathRelative(resource, uuid, "custom"), name, extension: "png" });
            // as a list - the browser hands its entries to the callback as its arguments
            socket.emit("editor/media-created", [{ request, status: "success", url }]);
        } catch (error) {
            socket.emit("editor/media-created", [{ request, status: "error", error: String(error) }]);
        }
    });

    // the items of a resource a card of the editor may refer to (a field of type resource) - their uuid and name
    socket.on("editor/get-items", (data: { resource?: string } | null, callback) => {
        try {
            const resource = data?.resource;
            // the files of the file browser (not the media, no folders) and the policies (of the administration),
            // the partials of the website among the templates
            if (typeof resource !== "string" || !["page", "post", "article", "promotion", "file", "policy", "template"].includes(resource)) {
                throw "a card refers to pages, posts, articles, promotions, files, policies or partials only";
            }
            if (!isBackendPageAllowed(getUserUuid(), resource)) {
                throw `the role of the user does not allow the resource ${resource}`;
            }
            const item = (core.cache.core.get<Record<string, unknown>>(resource) ?? [])
                .filter(entry => resource !== "file" || (entry.kind === "file" && entry.type === "file"))
                .filter(entry => resource !== "template" || isTemplatePartial(entry as Pick<Template, "type" | "kind">))
                .map(entry => ({ uuid: String(entry.uuid), name: resource === "file" ? getFileName(entry) : getItemName(entry) }))
                .sort((a, b) => a.name.localeCompare(b.name));
            callback({ status: "success", data: item });
        } catch (error) {
            callback({ status: "error", error });
        }
    });

    // everything with an address on the website a card may link to (a field of type link), grouped by its resource
    socket.on("editor/get-links", (callback) => {
        try {
            const userUuid = getUserUuid();
            const cacheSession = core.cache.session.get(sessionData.session_id, "backend", false);
            const localeBackend = cacheSession?.connection?.request?.locale_backend;
            const locale = isBackendLocale(localeBackend) ? localeBackend : getBackendLocale(cacheSession?.session?.user?.config);
            callback({
                status: "success",
                data: getLinkGroup(resource => isBackendPageAllowed(userUuid, resource), term => translateBackend(term, locale))
            });
        } catch (error) {
            callback({ status: "error", error });
        }
    });

    /** the name of a file with its folder, so files of the same name are told apart */
    function getFileName(entry: Record<string, unknown>): string {
        const name = typeof entry.display_name === "string" && entry.display_name.trim() ? entry.display_name : getItemName(entry);
        const folder = typeof entry.path === "string" ? entry.path.replace(/^\/+|\/+$/g, "") : "";
        return folder ? `${folder}/${name}` : name;
    }

    /** the name of an item - its title or name, in the default language if it is localized */
    function getItemName(entry: Record<string, unknown>): string {
        for (const key of ["title", "name", "slug"]) {
            const value = entry[key];
            if (typeof value === "string" && value.trim()) {
                return value;
            }
            if (value && typeof value === "object") {
                const first = Object.values(value).find(item => typeof item === "string" && item.trim());
                if (typeof first === "string") {
                    return first;
                }
            }
        }
        return String(entry.uuid);
    }

    // download of file(s) as archive
    socket.on("backend/file/download", async function (data) {
        try {
            if (!isBackendPageAllowed(sessionData.data?.user?.uuid, "file")) {
                throw "the role of the user does not allow the files";
            }
            if (data.batch == true) {
                // download of multiple files at once
                if (data.archive == true) {
                    // create a .zip containing all files in the original folder structure
                    // file uuids are expected as an array
                    let buffer = await file.archive.create(
                        data.resource,
                        "buffer"
                    );
                    socket.emit("backend/file/download", {
                        status: "success",
                        buffer: buffer
                    });
                } else {
                    // TO DO, e.g. all files independently
                }
            } else {
                // file uuid is expected as string
                if (data.type == "directory") {
                    // if the requested file item is a directory, a .zip archive is compiled recursively
                    // get the data of the requested directory
                    const fileData = await database.file.data.get(
                        data.file_uuid
                    );
                    if (!fileData) {
                        throw `file with uuid ${data.file_uuid} not found`;
                    }
                    // create the zip
                    let buffer = await file.archive.create(
                        [fileData.uuid],
                        "buffer"
                    );
                    socket.emit("backend/file/download", {
                        status: "success",
                        buffer: buffer,
                        name: fileData.name,
                        extension: ".zip"
                    });
                } else {
                    // returns a raw buffer for the requested file uuid
                    let fileReadData = await file.system.read(data.file_uuid);
                    socket.emit("backend/file/download", {
                        status: "success",
                        buffer: fileReadData.buffer,
                        name: fileReadData.name,
                        extension: fileReadData.extension
                    });
                }
            }
        } catch (error) {
            socket.emit("backend/file/download", {
                status: "error",
                error: error
            });
        }
    });
}