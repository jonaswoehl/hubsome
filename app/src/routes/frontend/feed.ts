import type { HTTPRequest, HTTPResponse, Post, Setting, Tag } from "@types";

import express from "express";
import xml from "xml";

import core from "@src/scripts/core/index.js";
import locale from "@src/scripts/locale/index.js";
import { getUrl } from "@src/scripts/route/site.js";
import { toPlainText } from "@src/scripts/search/rank.js";
import { excludeFromSitemap } from "./sitemap.js";
import { getPersonName } from "@src/scripts/shared/issuer.js";
import { getRootUrl } from "@src/scripts/route/root-url.js";
import { isPrivateActive } from "@src/scripts/session/private.js";

/**
 * the posts of the website as a feed: `/feed.xml` (Atom) and `/rss.xml` (RSS 2.0), the latest 30 - the ones the sitemap lists
 * as well (published, not restricted, not excluded). `?locale=<code>` gives another language of the website, `?tag=<slug>`
 * the posts with a public tag. an entry has the excerpt of the post, not its content, which is a template
 */
const router = express.Router();

const entryMax = 30;

export interface FeedEntry {
    id: string;
    url: string;
    title: string;
    summary: string | null;
    author: string[];
    category: string[];
    published: Date;
    updated: Date;
}

export interface Feed {
    title: string;
    description: string;
    language: string;
    /** the start page and the address of the feed itself */
    url: string;
    self: string;
    updated: Date;
    entry: FeedEntry[];
}

export function isFeedActive(setting?: Setting | null): boolean {
    return (setting ?? core.cache.core.get<Setting>("setting"))?.core.seo.feed?.active !== false;
}

/**
 * xml allows no control characters, not even escaped
 */
function clean(text: string): string {
    return text.toWellFormed().replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "");
}

export function toAtom(feed: Feed): string {
    return xml({
        feed: [
            { _attr: { xmlns: "http://www.w3.org/2005/Atom", "xml:lang": feed.language } },
            { id: feed.self },
            { title: clean(feed.title) },
            ...(feed.description ? [{ subtitle: clean(feed.description) }] : []),
            { link: { _attr: { href: feed.url } } },
            { link: { _attr: { rel: "self", type: "application/atom+xml", href: feed.self } } },
            { updated: feed.updated.toISOString() },
            // an entry without an author needs one of the feed
            { author: [{ name: clean(feed.title) }] },
            ...feed.entry.map(item => ({
                entry: [
                    { id: item.id },
                    { title: clean(item.title) },
                    { link: { _attr: { href: item.url } } },
                    { published: item.published.toISOString() },
                    { updated: item.updated.toISOString() },
                    ...item.author.map(name => ({ author: [{ name: clean(name) }] })),
                    ...item.category.map(term => ({ category: { _attr: { term: clean(term) } } })),
                    ...(item.summary ? [{ summary: clean(item.summary) }] : [])
                ]
            }))
        ]
    }, { declaration: true });
}

export function toRss(feed: Feed): string {
    return xml({
        rss: [
            { _attr: { version: "2.0", "xmlns:atom": "http://www.w3.org/2005/Atom", "xmlns:dc": "http://purl.org/dc/elements/1.1/" } },
            {
                channel: [
                    { title: clean(feed.title) },
                    { link: feed.url },
                    { description: clean(feed.description || feed.title) },
                    { language: feed.language },
                    { lastBuildDate: feed.updated.toUTCString() },
                    { "atom:link": { _attr: { rel: "self", type: "application/rss+xml", href: feed.self } } },
                    ...feed.entry.map(item => ({
                        item: [
                            { title: clean(item.title) },
                            { link: item.url },
                            { guid: [{ _attr: { isPermaLink: "false" } }, item.id] },
                            { pubDate: item.published.toUTCString() },
                            ...item.author.map(name => ({ "dc:creator": clean(name) })),
                            ...item.category.map(term => ({ category: clean(term) })),
                            ...(item.summary ? [{ description: clean(item.summary) }] : [])
                        ]
                    }))
                ]
            }
        ]
    }, { declaration: true });
}

function getFeed(path: string, localeRequested: string, tagSlug: string | null): Feed | null {
    const setting = core.cache.core.get<Setting>("setting");
    const root = getRootUrl();
    const tag = tagSlug
        ? core.cache.core.get<Tag>("tag", localeRequested)?.find(item => item.slug === tagSlug && !item.internal) ?? null
        : null;
    if (tagSlug && !tag) {
        return null;
    }
    const isDefault = localeRequested === locale.request.getDefault();
    const isParameter = locale.request.getMethod() === "parameter";
    const localize = (url: string) => (isDefault || isParameter ? url : `${url}?${locale.request.localeQueryName}=${encodeURIComponent(localeRequested)}`);
    const entry = (core.cache.core.get<Post>("post", localeRequested) ?? [])
        .filter(item => !excludeFromSitemap(item) && (!tag || (item.tag as { uuid: string }[] | null)?.some(entryTag => entryTag.uuid === tag.uuid)))
        .map(function (item): FeedEntry {
            const published = new Date(item.published_at ?? item.created_at);
            const updated = new Date(item.updated_at ?? published);
            return {
                // stays when the address of the post changes
                id: `urn:uuid:${item.uuid}`,
                url: localize(`${root}${getUrl(item, localeRequested, "post")}`),
                title: toPlainText(item.title) || item.slug,
                summary: toPlainText(item.excerpt_html ?? item.meta_description) || null,
                author: ((item.author as { first_name?: string; last_name?: string }[] | null) ?? [])
                    .map(author => getPersonName(author))
                    .filter(Boolean),
                category: ((item.tag as { name?: string; internal?: boolean }[] | null) ?? [])
                    .flatMap(entryTag => (entryTag.name && !entryTag.internal ? [entryTag.name] : [])),
                published,
                updated: updated < published ? published : updated
            };
        })
        // a post dated ahead is on the website already - in the feed it would stay on top until then
        .filter(item => item.published.getTime() <= Date.now())
        .sort((a, b) => b.published.getTime() - a.published.getTime())
        .slice(0, entryMax);
    const query = new URLSearchParams([...(isDefault ? [] : [["locale", localeRequested]]), ...(tagSlug ? [["tag", tagSlug]] : [])] as [string, string][]).toString();
    const name = setting.core.link.root.name || root;
    return {
        title: tag ? `${name} - ${tag.name}` : name,
        description: toPlainText(setting.core.seo.ai?.llms?.summary),
        language: localeRequested,
        url: `${root}/`,
        self: `${root}${path}${query ? `?${query}` : ""}`,
        updated: new Date(Math.max(0, ...entry.map(item => item.updated.getTime()))),
        entry
    };
}

function handle(path: string, type: string, render: (feed: Feed) => string) {
    return function (req: HTTPRequest, res: HTTPResponse): void {
        const localeRequested = typeof req.query.locale === "string" ? req.query.locale : locale.request.getDefault();
        const feed = isFeedActive() && locale.request.isLocaleSupported(localeRequested)
            ? getFeed(path, localeRequested, typeof req.query.tag === "string" ? req.query.tag : null)
            : null;
        if (!feed) {
            res.sendStatus(404);
            return;
        }
        // express answers a reader that has the feed already with 304 (etag)
        res.set("Content-Type", `${type}; charset=utf-8`);
        // private mode set its own, see the routes of the website
        if (!isPrivateActive()) {
            res.set("Cache-Control", "public, max-age=300");
        }
        res.status(200).send(render(feed));
    };
}

router.get("/feed.xml", handle("/feed.xml", "application/atom+xml", toAtom));
router.get("/rss.xml", handle("/rss.xml", "application/rss+xml", toRss));

export default router;
