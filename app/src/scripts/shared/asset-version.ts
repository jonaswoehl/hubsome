import crypto from "crypto";
import fs from "fs";
import path from "path";

import * as config from "@src/config.js";
import core from "@src/scripts/core/index.js";
import { minifyAssetCSS, minifyAssetJS } from "@src/scripts/shared/minify.js";

/**
 * the versions of the assets (stylesheets, scripts, fonts, icons ...) - a hash of their content, appended to their url as
 * `?v=<hash>` by the helper `asset`. a versioned url is cached by the browser for `config.app.asset.cache` seconds without
 * asking again (see routes/index.ts): a changed file gets a new hash, so a new url, and is loaded anew - an unchanged one
 * never again.
 *
 * a stylesheet references fonts and icons relatively (`url("../fonts/...")`), which do not pass the helper - it is served
 * rewritten (see `getStylesheet`), with the versions in those references, and its own version is the hash of the rewritten
 * content: a changed font changes the version of the stylesheet as well.
 *
 * stylesheets and scripts are served minified while `MINIFY` is on (config.performance.minify) - those of the backend and
 * the client runtime (`/@hubsome/main.js`, `socket.js`) always, those of a theme if its config.json asks for it (`setting.asset.minify`, without the files of
 * `setting.asset.exclude`), see `isMinified`. they keep their url, so a script that imports another one relatively loads
 * it minified as well, and none is loaded twice. the version tells a minified file from the original one
 *
 * the hashes and the minified content are kept in memory with the time and size of the file (and of what a stylesheet
 * references), checked by a `stat` before they are used - a file changed while the app runs (e.g. a theme) gets its new
 * version right away
 */

/** the assets of the backend (`/<namespace>/assets`), of the active theme (`/assets`) and the client runtime (`/@hubsome`) */
export type AssetEnvironment = "backend" | "frontend" | "runtime";

type FileStamp = {
    path: string;
    mtimeMs: number;
    size: number;
};

type AssetEntry = FileStamp & {
    hash: string;
    /** the rewritten content of a stylesheet */
    content: string | null;
    /** what a stylesheet references - a change of one of them changes its rewritten content */
    dependency: FileStamp[];
    minify: boolean;
    /** the minified content, once it was asked for - the original one if it could not be minified */
    minified: Promise<string> | null;
};

type AssetContext = {
    environment: AssetEnvironment;
    root: string;
};

const cache = new Map<string, AssetEntry>();

/** the length of a version - short, but unique enough among the assets of an instance */
const HASH_LENGTH = 10;

/**
 * part of the version of a minified file - a new value (e.g. other options of the minification) gives every minified file a
 * new version, so browsers do not keep the old one
 */
const MINIFY_REVISION = "minify:1";

/** `url(...)` and `@import "..."` of a stylesheet - the reference is group 2, resp. group 4 */
const STYLESHEET_REFERENCE = /url\(\s*(["']?)([^"')]+)\1\s*\)|@import\s+(["'])([^"']+)\3/g;

function hash(content: string | Buffer, minify: boolean): string {
    const digest = crypto.createHash("sha1").update(content);
    if (minify) {
        digest.update(`\0${MINIFY_REVISION}`);
    }
    return digest.digest("hex").slice(0, HASH_LENGTH);
}

function stamp(filePath: string): FileStamp | null {
    try {
        const stat = fs.statSync(filePath);
        return stat.isFile() ? { path: filePath, mtimeMs: stat.mtimeMs, size: stat.size } : null;
    } catch {
        return null;
    }
}

function isCurrent(known: FileStamp): boolean {
    const current = stamp(known.path);
    return current !== null && current.mtimeMs === known.mtimeMs && current.size === known.size;
}

function isStylesheet(filePath: string): boolean {
    return filePath.toLowerCase().endsWith(".css");
}

function isScript(filePath: string): boolean {
    return /\.m?js$/i.test(filePath);
}

/** a path of `setting.asset.exclude` as a regular expression - `**` across directories, `*` and `?` within one */
function toPattern(glob: string): RegExp {
    const source = glob
        .replace(/^\/+/, "")
        .split(/(\*\*\/?|\*|\?)/)
        .map(part => {
            switch (part) {
                case "**/":
                    return "(?:.*/)?";
                case "**":
                    return ".*";
                case "*":
                    return "[^/]*";
                case "?":
                    return "[^/]";
                default:
                    return part.replace(/[.+^${}()|[\]\\]/g, "\\$&");
            }
        })
        .join("");
    return new RegExp(`^${source}$`);
}

/**
 * whether a file is served minified: while `MINIFY` is on, a stylesheet or script that is not minified already
 * (`.min.`) - of the backend and the runtime always, of the theme if its config.json asks for it and does not exclude
 * the file
 */
function isMinified(filePath: string, context: AssetContext): boolean {
    if (!config.performance.minify || (!isStylesheet(filePath) && !isScript(filePath)) || /\.min\.(css|m?js)$/i.test(filePath)) {
        return false;
    }
    if (context.environment !== "frontend") {
        return true;
    }
    const asset = core.cache.theme.get("data")?.config.setting?.asset;
    if (asset?.minify !== true) {
        return false;
    }
    const relative = path.relative(context.root, filePath).split(path.sep).join("/");
    return !(asset.exclude ?? []).some(glob => toPattern(glob).test(relative));
}

/** a reference of a stylesheet that is a file next to it - not an address, data, an anchor or an absolute path */
function isRelative(reference: string): boolean {
    return !/^([a-z][a-z0-9+.-]*:|\/|#)/i.test(reference.trim());
}

/** the url of a reference with the version - its query and anchor are kept */
function withVersion(reference: string, version: string): string {
    const [, base = reference, query = "", anchor = ""] = reference.match(/^([^?#]*)(\?[^#]*)?(#.*)?$/) ?? [];
    return `${base}${query ? `${query}&` : "?"}v=${version}${anchor}`;
}

/**
 * a stylesheet with the versions in its relative references - they must not leave the root of the context (the assets of
 * the backend or of the theme). `chain` guards against stylesheets that import each other
 */
function buildStylesheet(stampSelf: FileStamp, context: AssetContext, chain: Set<string>, minify: boolean): AssetEntry {
    const source = fs.readFileSync(stampSelf.path, "utf8");
    const dependency: FileStamp[] = [];
    chain.add(stampSelf.path);
    const content = source.replace(STYLESHEET_REFERENCE, (match, _quote, urlReference, _importQuote, importReference) => {
        const reference: string | undefined = urlReference ?? importReference;
        if (!reference || !isRelative(reference)) {
            return match;
        }
        const filePath = path.resolve(path.dirname(stampSelf.path), reference.split(/[?#]/)[0]!);
        if (!filePath.startsWith(context.root + path.sep) || chain.has(filePath)) {
            return match;
        }
        const entry = getEntry(filePath, context, chain);
        if (!entry) {
            return match;
        }
        dependency.push({ path: entry.path, mtimeMs: entry.mtimeMs, size: entry.size }, ...entry.dependency);
        return match.replace(reference, withVersion(reference, entry.hash));
    });
    chain.delete(stampSelf.path);
    return { ...stampSelf, hash: hash(content, minify), content, dependency, minify, minified: null };
}

function getEntry(filePath: string, context: AssetContext, chain: Set<string> = new Set()): AssetEntry | null {
    const minify = isMinified(filePath, context);
    const known = cache.get(filePath);
    if (known && known.minify === minify && isCurrent(known) && known.dependency.every(isCurrent)) {
        return known;
    }
    const stampSelf = stamp(filePath);
    if (!stampSelf) {
        cache.delete(filePath);
        return null;
    }
    const entry: AssetEntry = isStylesheet(filePath)
        ? buildStylesheet(stampSelf, context, chain, minify)
        : { ...stampSelf, hash: hash(fs.readFileSync(filePath), minify), content: null, dependency: [], minify, minified: null };
    cache.set(filePath, entry);
    return entry;
}

/**
 * the minified content of an entry - minified once, the original one if that fails (warned about once per version): a
 * minification must never break a file
 */
function getMinified(entry: AssetEntry, original: string): Promise<string> {
    entry.minified ??= (async () => {
        try {
            return isStylesheet(entry.path)
                ? minifyAssetCSS(original, path.basename(entry.path))
                : await minifyAssetJS(original);
        } catch (error) {
            console.warn(`can not minify ${entry.path}, it is served as it is: ${error}`);
            return original;
        }
    })();
    return entry.minified;
}

function getContext(environment: AssetEnvironment): AssetContext {
    return { environment, root: path.resolve(getAssetRoot(environment)) };
}

/** the path of a file of a request within the root - null if it is none or leaves the root */
function resolveRequest(context: AssetContext, subpath: string): string | null {
    let decoded: string;
    try {
        decoded = decodeURIComponent(subpath);
    } catch {
        return null;
    }
    const filePath = path.resolve(context.root, path.posix.normalize(decoded).replace(/^\/+/, ""));
    return filePath.startsWith(context.root + path.sep) ? filePath : null;
}

/**
 * the version of an asset - null if there is no such file
 * @param subpath the path of the asset within the assets of the backend or the theme, e.g. "stylesheets/main.css"
 */
export function getAssetVersion(environment: AssetEnvironment, subpath: string): string | null {
    const context = getContext(environment);
    const filePath = path.resolve(context.root, subpath.replace(/^\/+/, "").split(/[?#]/)[0]!);
    if (!filePath.startsWith(context.root + path.sep)) {
        return null;
    }
    return getEntry(filePath, context)?.hash ?? null;
}

/**
 * a stylesheet with the versions in its references (minified, see `isMinified`) and its own version - null if the request
 * is no stylesheet
 * @param subpath the path of the request within the assets, e.g. "/stylesheets/main.css"
 */
export async function getStylesheet(environment: AssetEnvironment, subpath: string): Promise<{ content: string; version: string } | null> {
    const context = getContext(environment);
    const filePath = resolveRequest(context, subpath);
    if (!filePath || !isStylesheet(filePath)) {
        return null;
    }
    const entry = getEntry(filePath, context);
    if (entry?.content == null) {
        return null;
    }
    return {
        content: entry.minify ? await getMinified(entry, entry.content) : entry.content,
        version: entry.hash
    };
}

/**
 * a minified script and its version - null if the request is no script or it is not minified (served as it is then)
 * @param subpath the path of the request within the assets, e.g. "/scripts/main.js"
 */
export async function getScript(environment: AssetEnvironment, subpath: string): Promise<{ content: string; version: string } | null> {
    const context = getContext(environment);
    const filePath = resolveRequest(context, subpath);
    if (!filePath || !isScript(filePath)) {
        return null;
    }
    const entry = getEntry(filePath, context);
    if (!entry?.minify) {
        return null;
    }
    return {
        content: await getMinified(entry, fs.readFileSync(entry.path, "utf8")),
        version: entry.hash
    };
}

/**
 * minifies the stylesheets and scripts of the backend, the active theme or the runtime ahead, so the first request does
 * not wait for it - at the start and after a theme was activated. nothing happens while `MINIFY` is off or the theme does not ask for it
 */
export async function warmAssets(environment: AssetEnvironment): Promise<void> {
    if (!config.performance.minify) {
        return;
    }
    const context = getContext(environment);
    let file: string[];
    try {
        file = (await fs.promises.readdir(context.root, { recursive: true }))
            .map(item => String(item))
            .filter(item => isStylesheet(item) || isScript(item));
    } catch {
        return;
    }
    for (const subpath of file) {
        const request = `/${subpath.split(path.sep).join("/")}`;
        await (isStylesheet(subpath) ? getStylesheet(environment, request) : getScript(environment, request));
    }
}

/**
 * the directory the assets of the backend (`/<namespace>/assets`), of the active theme (`/assets`) or the client runtime
 * (`/@hubsome`) are served from - the same as the static routes in routes/index.ts
 */
export function getAssetRoot(environment: AssetEnvironment): string {
    switch (environment) {
        case "backend":
            return path.join(config.app.root, config.app.asset.path, config.app.asset.directory);
        case "runtime":
            return path.join(config.app.root, config.app.runtime.path, config.app.runtime.directory);
        case "frontend":
            return path.join(config.app.theme.path_absolute, `${core.cache.theme.active.file.name}/assets`);
    }
}
