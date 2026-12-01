import type { HelperScope } from "@types";
import type { HelperOptions } from "@types";

import media from "@src/scripts/helper/media.js";
import { translate as translateBackend } from "@src/scripts/locale/backend.js";
import core from "../core/index.js";

export const scope: HelperScope = "shared";


/**
 * the avatar of an item: its image, or the initials of what names it.
 * `update` makes it the button that opens the upload of the image (partial resource-edit-header, the popover
 * "overlay-avatar-upload")
 */
export default function (this: any, options: HelperOptions<{
    size?: "s" | "m" | "l";
    first_initial?: string;
    last_initial?: string;
    update?: boolean;
}>): string {
    try {
        const {
            size,
            first_initial,
            last_initial,
            update
        } = options.hash;
        const initial = [];
        if (first_initial) {
            initial.push(first_initial.charAt(0));
        }
        if (last_initial) {
            initial.push(last_initial.charAt(0));
        }
        // the version of the image in the size the avatar is shown in (`size` of the helper, the image sizes of
        // setting/core/image share their names: s, m, l) - the original may be several megabytes. the original where the
        // version does not exist (e.g. an image size named otherwise, or an image uploaded before the sizes existed)
        type AvatarFile = { url?: string; uuid?: string; created_at?: Date | string; updated_at?: Date | string | null } | null;
        const getImage = (sizeImage?: string) => media.bind(this)({
            ...options,
            hash: {
                type: "avatar",
                as: "object",
                output: "first",
                ...(sizeImage ? { size: sizeImage } : {})
            }
        }) as AvatarFile;
        const setting = core.cache.core.get("setting");
        const imgFile = getImage(size ?? setting.core.image.size.at(0)?.name) || getImage();
        const imgUrl = imgFile?.url ? withVersion(imgFile.url, imgFile) : null;
        const className = `avatar${size ? ` size-${size}` : ""}`;
        // loaded right away, not lazily - it is small, and a lazy image is only asked for after the layout, so it
        // appears a moment late even when the browser has it in its cache
        const content = `
            ${imgUrl ? '<img src="' + imgUrl + '" alt="Avatar" decoding="async">' : ""}
            <div class="content">${initial.join(" ")}</div>
        `;
        if (update) {
            const title = translateBackend("Change image", options.data?.root?.connection?.request?.locale_backend);
            return `
                <button type="button" class="unset ${className}" data-update="true" popovertarget="overlay-avatar-upload" title="${title}" aria-label="${title}">
                    ${content}
                </button>
            `.trim();
        }
        return `
            <div class="${className}">
                ${content}
            </div>
        `.trim();
    } catch (error) {
        return "";
    }
}

/**
 * the url of the image with its version - a new image keeps the url of the one it replaces, so without it the browser
 * shows the image it already loaded (e.g. the avatar in the sidebar after the upload, until the page is reloaded)
 */
function withVersion(url: string, file: { uuid?: string; created_at?: Date | string; updated_at?: Date | string | null }): string {
    const changedAt = new Date(file.updated_at ?? file.created_at ?? "").getTime();
    const version = Number.isNaN(changedAt) ? file.uuid : `${changedAt}`;
    if (!version) {
        return url;
    }
    return `${url}${url.includes("?") ? "&" : "?"}v=${encodeURIComponent(version)}`;
}
