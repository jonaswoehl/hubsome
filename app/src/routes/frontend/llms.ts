import type {
    HTTPRequest,
    HTTPResponse,
    Page,
    Resource,
    Setting,
    SharedTemplate,
    Site
} from "@types";

import express from "express";
const router = express.Router();

import core from "@src/scripts/core/index.js";
import locale from "@src/scripts/locale/index.js";

import { aliasMap } from "./site.js";
import { excludeFromSitemap } from "./sitemap.js";
import { getRootUrl } from "@src/scripts/route/root-url.js";

/**
 * `/llms.txt` - the public content of the website as a markdown index for language models, see
 * https://llmstxt.org: the name of the website, a summary, then a list of links per kind of content.
 *
 * it lists what the sitemap lists (published, not restricted, not excluded from the sitemap), in the
 * default language. the pages hubsome needs for itself (signin, share, status) are left out
 */

/** the pages every website has for hubsome itself - nothing to read for a language model */
const pageSlugInternal = ["signin", "signup", "password-reset", "share", "status"];

/** the longest description of a link, in characters */
const descriptionLengthMax = 200;

/**
 * a link of a list: `- [name](url): description`
 */
interface LlmsLink {
    name: string;
    url: string;
    description: string | null;
}

/**
 * text as a single line without markup - descriptions may be html
 */
function toPlainLine(value: unknown, lengthMax?: number): string | null {
    if (typeof value !== "string") {
        return null;
    }
    const text = value
        .replace(/<[^>]*>/g, " ")
        .replace(/&nbsp;/g, " ")
        .replace(/\s+/g, " ")
        .trim();
    if (!text) {
        return null;
    }
    return lengthMax && text.length > lengthMax ? `${text.slice(0, lengthMax - 1).trimEnd()}…` : text;
}

/**
 * the name of a link, safe within the brackets of markdown
 */
function escapeLinkName(value: string): string {
    return value.replace(/([\\[\]])/g, "\\$1");
}

function toListItem(link: LlmsLink): string {
    const item = `- [${escapeLinkName(link.name)}](${link.url})`;
    return link.description ? `${item}: ${link.description}` : item;
}

/**
 * the pages and posts of the website that are public
 */
function getSiteLinks(resource: "page" | "post", rootUrl: string): LlmsLink[] {
    const links: (LlmsLink & { start: boolean })[] = [];
    for (const item of core.cache.core.get<Site>(resource) ?? []) {
        if (excludeFromSitemap(item) || !item.url) {
            continue;
        }
        if (resource === "page" && pageSlugInternal.includes(item.slug)) {
            continue;
        }
        const name = toPlainLine(item.title) ?? item.slug;
        links.push({
            name,
            url: `${rootUrl}${item.url}`,
            description: toPlainLine(item.meta_description ?? item.description, descriptionLengthMax),
            start: resource === "page" && item.slug === "index"
        });
    }
    // the start page first, the others by name
    return links
        .sort((a, b) => Number(b.start) - Number(a.start) || a.name.localeCompare(b.name))
        .map(({ start: _start, ...link }) => link);
}

/**
 * the items of the custom resources that have an address of their own, by resource
 */
function getAliasLinks(rootUrl: string): Map<string, LlmsLink[]> {
    const linkByResource = new Map<string, LlmsLink[]>();
    for (const [slug, resourceCode] of aliasMap.entries()) {
        const resourceData = core.cache.core.getResourceByKey<SharedTemplate>(resourceCode, "slug", slug);
        if (!resourceData?.page_uuid || !resourceData.url) {
            continue;
        }
        const pageData = core.cache.core.getResourceByKey<Page>("page", "uuid", resourceData.page_uuid);
        if (!pageData || excludeFromSitemap(pageData, resourceData)) {
            continue;
        }
        const definition = core.cache.core.getResourceByKey<Resource>("resource", "code", resourceCode);
        const record = resourceData as unknown as Record<string, unknown>;
        const name = toPlainLine(definition?.identifier ? record[definition.identifier] : null) ?? slug;
        const sectionName = definition?.name ?? resourceCode;
        const links = linkByResource.get(sectionName) ?? [];
        links.push({
            name,
            url: `${rootUrl}${resourceData.url}`,
            description: toPlainLine(record.meta_description ?? record.description, descriptionLengthMax)
        });
        linkByResource.set(sectionName, links);
    }
    for (const links of linkByResource.values()) {
        links.sort((a, b) => a.name.localeCompare(b.name));
    }
    return linkByResource;
}

/**
 * the summary of the website - the one set in the backend, else the description of the start page
 */
export function getLlmsSummary(setting: Setting): string | null {
    const summary = toPlainLine(setting.core.seo.ai?.llms?.summary);
    if (summary) {
        return summary;
    }
    const pageIndex = core.cache.core.getResourceByKey<Page>("page", "slug", "index");
    return toPlainLine(pageIndex?.meta_description ?? pageIndex?.description, 500);
}

/**
 * whether `/llms.txt` is offered
 */
export function isLlmsActive(setting?: Setting | null): boolean {
    return (setting ?? core.cache.core.get<Setting>("setting"))?.core.seo.ai?.llms?.active !== false;
}

/**
 * the content of `/llms.txt`
 */
export function getLlmsText(): string {
    const setting = core.cache.core.get<Setting>("setting");
    const rootUrl = getRootUrl();
    const lines: string[] = [`# ${toPlainLine(setting.core.link.root.name) ?? rootUrl}`, ""];
    const summary = getLlmsSummary(setting);
    if (summary) {
        lines.push(`> ${summary}`, "");
    }
    // how the languages of the website are told apart - the links below are in the default language
    const localeAll = locale.request.getSupported();
    if (localeAll.length > 1) {
        const localeDefault = locale.request.getDefault();
        lines.push(
            locale.request.getMethod() === "parameter"
                ? `The content is offered in ${localeAll.join(", ")}. The links below are in ${localeDefault}; the address of another language starts with its code instead, e.g. /${localeAll.find(item => item !== localeDefault)}/.`
                : `The content is offered in ${localeAll.join(", ")}. The links below are in ${localeDefault}; another language is requested with the query ?${locale.request.localeQueryName}=<code>.`,
            ""
        );
    }
    const sections: [string, LlmsLink[]][] = [
        ["Pages", getSiteLinks("page", rootUrl)],
        ["Posts", getSiteLinks("post", rootUrl)],
        ...getAliasLinks(rootUrl).entries()
    ];
    for (const [name, links] of sections) {
        if (links.length === 0) {
            continue;
        }
        lines.push(`## ${name}`, "", ...links.map(toListItem), "");
    }
    // secondary - an agent with little context may skip it
    lines.push("## Optional", "", toListItem({
        name: "Sitemap",
        url: `${rootUrl}/sitemap.xml`,
        description: "every public address of the website"
    }), "");
    return lines.join("\n");
}

router.get("/", function (req: HTTPRequest, res: HTTPResponse): void {
    if (!isLlmsActive()) {
        res.sendStatus(404);
        return;
    }
    // plain text rather than text/markdown, which a browser would download instead of showing
    res.set("Content-Type", "text/plain; charset=utf-8");
    res.status(200).send(getLlmsText());
});

export default router;
