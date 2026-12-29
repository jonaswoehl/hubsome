/**
 * assets of the theme embedded in a mail - `{{asset "logo/mail.png" format="cid"}}` as the `src` of an image. the address
 * carries the path of the file, so nothing else has to know of it: `send` attaches every file the html refers to, and
 * the preview of a template, which is no mail, shows its url instead
 */

import type { EmailData, Setting } from "@types";

import fs from "fs";
import path from "path";

import * as config from "@src/config.js";
import core from "@src/scripts/core/index.js";

/** the `src` of an image that is an embedded asset - the encoded path is the group `id` */
const INLINE_ASSET = /(?<attribute>\ssrc\s*=\s*["']?)cid:asset-(?<id>[\w-]+)@hubsome/gi;

/**
 * the address of an asset of the theme within a mail
 * @param subpath the path of the asset within the assets of the theme, e.g. "logo/mail.png"
 */
export function getInlineAssetUrl(subpath: string): string {
    return `cid:${getContentId(Buffer.from(subpath).toString("base64url"))}`;
}

/**
 * the files of the theme the html of a mail refers to, each once, as its attachments - null if there are none. a file
 * that is missing or outside of the assets is left out with a warning: the mail is more important than its image
 */
export async function getInlineAssets(html: string): Promise<EmailData["attachments"] | null> {
    const id = new Set([...html.matchAll(INLINE_ASSET)].map(match => match.groups!.id!));
    if (!id.size) {
        return null;
    }
    const theme = core.cache.theme.get("data");
    if (!theme) {
        throw "no active theme found";
    }
    const root = path.resolve(theme.file.path_absolute, "assets");
    const attachment: NonNullable<EmailData["attachments"]> = [];
    for (const item of id) {
        const subpath = getSubpath(item);
        const file = path.resolve(root, subpath);
        try {
            if (!file.startsWith(root + path.sep)) {
                throw "it is outside of the assets of the theme";
            }
            attachment.push({
                filename: path.basename(file),
                content: await fs.promises.readFile(file),
                cid: getContentId(item),
                contentDisposition: "inline"
            });
        } catch (error) {
            console.warn(`can not embed the asset ${subpath} in a mail: ${error}`);
        }
    }
    return attachment.length ? attachment : null;
}

/**
 * the html of a mail for a browser - with the urls of the embedded assets, as only a mail has attachments
 */
export function resolveInlineAssets(html: string): string {
    return html.replace(INLINE_ASSET, (_match, attribute: string, id: string) => {
        const root = core.cache.core.get<Setting>("setting")?.core.link.root.url ?? "";
        return `${attribute}${root}/${config.app.asset.directory}/${encodeURI(getSubpath(id)).replace(/["'<>]/g, encodeURIComponent)}`;
    });
}

function getContentId(id: string): string {
    return `asset-${id}@hubsome`;
}

function getSubpath(id: string): string {
    return Buffer.from(id, "base64url").toString().replace(/^\/+/, "");
}
