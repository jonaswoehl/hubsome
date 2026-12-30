import type { Page, Post, ResourceUUID } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";

import { metaDescriptionLength, metaTitleLength } from "./seo.js";

export type SeoIssue = "title_missing" | "title_long" | "title_duplicate" | "description_missing" | "description_long" | "description_duplicate";

export interface SeoAuditRow {
    resource: "page" | "post";
    uuid: ResourceUUID;
    title: string;
    slug: string;
    published: boolean;
    meta_title: string;
    meta_description: string;
    issue: SeoIssue[];
}

/** a suggestion of the seo background job for one item, waiting to be applied */
export interface SeoTaskResult {
    resource: "page" | "post";
    uuid: ResourceUUID;
    meta_title: string;
    meta_description: string;
}

/** the english name of an issue - translated by the view */
export const seoIssueLabel: Record<SeoIssue, string> = {
    title_missing: "No meta title",
    title_long: "Meta title too long",
    title_duplicate: "Meta title used twice",
    description_missing: "No meta description",
    description_long: "Meta description too long",
    description_duplicate: "Meta description used twice"
};

/**
 * the meta data of every page and post with what is wrong with it: missing, longer than search engines show, or
 * the same as that of another item. checked by rules, without the ai - it only makes the suggestions
 */
export function getSeoAudit(): SeoAuditRow[] {
    const row: SeoAuditRow[] = [];
    for (const resource of ["page", "post"] as const) {
        for (const item of core.cache.core.get<Page | Post>(resource) ?? []) {
            row.push({
                resource,
                uuid: item.uuid,
                title: item.title ?? "",
                slug: item.slug ?? "",
                published: Boolean(item.published),
                meta_title: (item.meta_title ?? "").trim(),
                meta_description: (item.meta_description ?? "").trim(),
                issue: []
            });
        }
    }
    const count = function (key: "meta_title" | "meta_description"): Map<string, number> {
        const result = new Map<string, number>();
        for (const item of row) {
            const value = item[key].toLowerCase();
            if (value) {
                result.set(value, (result.get(value) ?? 0) + 1);
            }
        }
        return result;
    };
    const titleCount = count("meta_title");
    const descriptionCount = count("meta_description");
    for (const item of row) {
        if (!item.meta_title) {
            item.issue.push("title_missing");
        } else {
            if (item.meta_title.length > metaTitleLength) {
                item.issue.push("title_long");
            }
            if ((titleCount.get(item.meta_title.toLowerCase()) ?? 0) > 1) {
                item.issue.push("title_duplicate");
            }
        }
        if (!item.meta_description) {
            item.issue.push("description_missing");
        } else {
            if (item.meta_description.length > metaDescriptionLength) {
                item.issue.push("description_long");
            }
            if ((descriptionCount.get(item.meta_description.toLowerCase()) ?? 0) > 1) {
                item.issue.push("description_duplicate");
            }
        }
    }
    return row.sort((a, b) => Number(b.published) - Number(a.published) || b.issue.length - a.issue.length || a.title.localeCompare(b.title));
}
