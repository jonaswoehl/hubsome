import type { EventRaw, Guest, Member, Page, Post, ResourceUUID, Session, User } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import { format } from "@src/scripts/shared/date.js";
import * as config from "@src/config.js";

/** how many days the "new" figures of the tiles look back */
const days = 30;

/** the periods the activity chart can show, in days - limited by how long the events are kept */
const chartRange = [7, 30, 90];

const chartRangeDefault = 30;

/** from how many days on the chart sums up weeks instead of days, so the line does not get too busy */
const chartWeeklyFrom = 60;

/** the events that change contents, shown as a line of the chart */
const eventChange = ["create", "update", "delete"];

/** the resources whose changes count as contents - the ones without a group of their own count as "other" */
const resourceContent = ["page", "post", "article", "collection", "navigation", "template", "file"];

/** the resources the changes are broken down into in the tooltip */
const changeGroup = ["page", "post", "article", "other"] as const;
type ChangeGroup = (typeof changeGroup)[number];

const DAY = 24 * 60 * 60 * 1000;

export type DashboardSession = {
    /** a guest is a visitor of the frontend that is not signed in */
    resource: "user" | "member" | "guest";
    uuid: ResourceUUID;
    /** empty for a guest that did not leave a name, e.g. in a checkout */
    first_name: string;
    last_name: string;
    /** the role of a user, the email of a member or guest */
    description: string;
    created_at: Date;
    updated_at: Date;
    /** whether the session is the one of the viewer */
    own: boolean;
    /** active within the last five minutes */
    live: boolean;
};

export type DashboardHistory = {
    event: string;
    resource: string;
    resource_uuid: ResourceUUID;
    /** the name of the item the event happened to, null if it no longer exists */
    label: string | null;
    created_at: Date;
    created_by: ResourceUUID | null;
    created_by_resource: string | null;
    /** the name of an icon in icons/ */
    icon: string;
};

export type DashboardPublication = {
    resource: "page" | "post";
    uuid: ResourceUUID;
    title: string;
};

/**
 * the periods the chart can show: the ones the events are kept for (`EVENT_RETENTION_days`, 0 keeps every one) -
 * the period of the retention itself if it is shorter than every one of them
 */
export function getChartRanges(): number[] {
    const retention = config.database.event.retention_days;
    const range = chartRange.filter(days => retention === 0 || days <= retention);
    return range.length > 0 ? range : [retention];
}

/** the period of the chart asked for in the query, if it is one of the possible ones */
export function getChartRange(value: unknown): number {
    const range = getChartRanges();
    const days = Number(value);
    if (range.includes(days)) {
        return days;
    }
    return range.includes(chartRangeDefault) ? chartRangeDefault : range[range.length - 1]!;
}

/** the change from the previous to the current figure in percent - null without a previous figure */
function trend(current: number, previous: number): number | null {
    return previous > 0 ? Math.round(((current - previous) / previous) * 100) : null;
}

/** the resources that sign in to the frontend: members and custom resources built on the member template */
function isSigninMember(resource: string): boolean {
    return resource !== "user";
}

function getChangeGroup(resource: string): ChangeGroup {
    return (changeGroup as readonly string[]).includes(resource) ? (resource as ChangeGroup) : "other";
}

/**
 * whether an event published a page or a post: an update that set `published` - or the creation of one that is
 * published now, as a create records no changes
 */
function isPublication(event: EventRaw): boolean {
    if (event.resource !== "page" && event.resource !== "post") {
        return false;
    }
    if (event.event === "update") {
        return event.data?.change?.published?.to === true;
    }
    if (event.event === "create") {
        return core.cache.core.findResourceByKey<Page | Post>(event.resource, "uuid", event.resource_uuid)?.published === true;
    }
    return false;
}

function list<T>(resource: string): T[] {
    const items = core.cache.core.get<T>(resource);
    return Array.isArray(items) ? items : [];
}

function percent(part: number, total: number): number {
    return total > 0 ? Math.round((part / total) * 100) : 0;
}

function getLabel(resource: string, uuid: ResourceUUID): string | null {
    const item = core.cache.core.findResourceByKey<Record<string, any>>(resource, "uuid", uuid);
    if (!item) {
        return null;
    }
    if (item.first_name || item.last_name) {
        return `${item.first_name ?? ""} ${item.last_name ?? ""}`.trim();
    }
    return item.title ?? item.name ?? item.code ?? item.slug ?? null;
}

function getIcon(event: string): string {
    switch (event) {
        case "signin":
        case "signup":
            return "how-to-reg";
        case "create":
        case "media/create":
            return "add";
        case "delete":
        case "media/delete":
        case "token/delete":
        case "share/delete":
            return "delete";
        case "share/create":
        case "share/update":
            return "link";
        case "token/create":
            return "passkey";
        case "restore":
            return "history";
        default:
            return "edit";
    }
}

/**
 * the figures of the dashboard - what can not be read from the cached resources in the
 * template: the sessions, the events and the sums over them
 */
export async function getDashboard(sessionId: string | undefined, chartDays: number = chartRangeDefault) {
    const now = new Date();
    const since = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);

    // the team: the users and who of them is signed in right now
    const user = list<User>("user");
    const member = list<Member>("member");
    const userByUuid = new Map(user.map(item => [item.uuid, item]));
    const memberByUuid = new Map(member.map(item => [item.uuid, item]));
    const guestByUuid = new Map(list<Guest>("guest").map(item => [item.uuid, item]));
    const sessionAll: Session[] = (await database.session.all.get()) ?? [];
    const sessionByIssuer = new Map<string, DashboardSession>();
    for (const session of sessionAll) {
        if (typeof session.expires_at === "number" && session.expires_at < now.getTime()) {
            continue;
        }
        for (const resource of ["user", "member", "guest"] as const) {
            const uuid = session.data?.[resource]?.uuid;
            // a session that is signed in to the frontend is no guest anymore, even if it still holds one
            if (!uuid || (resource === "guest" && session.data?.member?.uuid)) {
                continue;
            }
            const item = resource === "user"
                ? userByUuid.get(uuid)
                : resource === "member"
                    ? memberByUuid.get(uuid)
                    : guestByUuid.get(uuid);
            if (!item) {
                continue;
            }
            const updated_at = new Date(session.updated_at ?? session.created_at);
            const key = `${resource}:${uuid}`;
            const known = sessionByIssuer.get(key);
            if (known && known.updated_at >= updated_at) {
                known.own ||= session.session_id === sessionId;
                continue;
            }
            sessionByIssuer.set(key, {
                resource,
                uuid,
                first_name: item.first_name ?? "",
                last_name: item.last_name ?? "",
                description: resource === "user" ? ((item as User).role?.name ?? "") : (item.email ?? ""),
                created_at: new Date(session.created_at),
                updated_at,
                own: (known?.own ?? false) || session.session_id === sessionId,
                live: now.getTime() - updated_at.getTime() < 5 * 60 * 1000
            });
        }
    }
    // the signed in ones first, the guests after them - each the latest activity first
    const session = [...sessionByIssuer.values()].sort((a, b) =>
        Number(a.resource === "guest") - Number(b.resource === "guest") || b.updated_at.getTime() - a.updated_at.getTime()
    );
    const userOnline = session.filter(item => item.resource === "user");
    const guestOnline = session.filter(item => item.resource === "guest");
    const sessionLive = session.filter(item => item.live).length;

    const page = list<Page>("page");
    const post = list<Post>("post");
    const pagePublished = page.filter(item => item.published).length;
    const siteLatest = [...page, ...post]
        .map(item => new Date(item.updated_at ?? item.created_at))
        .sort((a, b) => b.getTime() - a.getTime())[0] ?? null;

    const memberActive = member.filter(item => item.active).length;
    const memberNew = member.filter(item => new Date(item.created_at) >= since).length;

    // the activity of the chosen period: signins, signups and changes of contents per day - or per week for long
    // periods. the period before it is read as well, if the events reach back that far, to compare against
    const weekly = chartDays >= chartWeeklyFrom;
    const size = weekly ? 7 : 1;
    const bucketCount = Math.ceil(chartDays / size);
    const span = bucketCount * size;
    const oldest = await database.event.all.getOldest();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const previousAvailable = oldest !== null && new Date(oldest).getTime() <= today.getTime() - (2 * span - 1) * DAY;
    const event: EventRaw[] = await database.event.all.getSince(previousAvailable ? 2 * span : span);

    // the offset in days from today of every day of both periods, by its key
    const offsetByKey = new Map<string, number>();
    for (let offset = 0; offset < 2 * span; offset++) {
        offsetByKey.set(format(new Date(today.getTime() - offset * DAY), "yyyy-mm-dd"), offset);
    }
    const bucket = Array.from({ length: bucketCount }, (_, index) => {
        const end = new Date(today.getTime() - (bucketCount - 1 - index) * size * DAY);
        const start = new Date(end.getTime() - (size - 1) * DAY);
        return {
            label: format(start, "dd.mm."),
            range: weekly ? `${format(start, "dd.mm.")} – ${format(end, "dd.mm.")}` : format(start, "dd.mm.yyyy"),
            signin_user: 0,
            signin_member: 0,
            signup: 0,
            change: 0,
            change_by: Object.fromEntries(changeGroup.map(group => [group, 0])) as Record<ChangeGroup, number>,
            publication: [] as DashboardPublication[]
        };
    });
    const previous = Array.from({ length: bucketCount }, () => ({ signin: 0, change: 0 }));
    for (const item of event) {
        const offset = offsetByKey.get(format(item.created_at, "yyyy-mm-dd"));
        if (offset === undefined) {
            continue;
        }
        const isChange = eventChange.includes(item.event) && resourceContent.includes(item.resource);
        if (offset >= span) {
            const entry = previous[bucketCount - 1 - Math.floor((offset - span) / size)]!;
            entry.signin += item.event === "signin" ? 1 : 0;
            entry.change += isChange ? 1 : 0;
            continue;
        }
        const entry = bucket[bucketCount - 1 - Math.floor(offset / size)]!;
        if (item.event === "signin") {
            isSigninMember(item.resource) ? entry.signin_member++ : entry.signin_user++;
        }
        if (item.event === "signup") {
            entry.signup++;
        }
        if (isChange) {
            entry.change++;
            entry.change_by[getChangeGroup(item.resource)]++;
        }
        if (isPublication(item) && !entry.publication.some(publication => publication.uuid === item.resource_uuid)) {
            entry.publication.push({
                resource: item.resource as DashboardPublication["resource"],
                uuid: item.resource_uuid,
                title: getLabel(item.resource, item.resource_uuid) ?? ""
            });
        }
    }
    const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
    const total = {
        signin: sum(bucket.map(item => item.signin_user + item.signin_member)),
        signin_user: sum(bucket.map(item => item.signin_user)),
        signin_member: sum(bucket.map(item => item.signin_member)),
        signup: sum(bucket.map(item => item.signup)),
        change: sum(bucket.map(item => item.change)),
        publication: sum(bucket.map(item => item.publication.length))
    };
    const totalPrevious = {
        signin: sum(previous.map(item => item.signin)),
        change: sum(previous.map(item => item.change))
    };
    const peak = bucket.reduce((best, item) => {
        const value = item.signin_user + item.signin_member + item.change;
        return value > best.value ? { label: item.range, value } : best;
    }, { label: "", value: 0 });

    // the calls of the ai are recorded as events as well - there are many, and they are no changes to show here
    const history: DashboardHistory[] = (await database.event.all.getLatest(60))
        .filter(item => !(item.resource === "ai_instance" && item.event === "request"))
        .slice(0, 6)
        .map(item => ({
        event: item.event,
        resource: item.resource,
        resource_uuid: item.resource_uuid,
        label: getLabel(item.resource, item.resource_uuid),
        created_at: item.created_at,
        created_by: item.created_by,
        created_by_resource: item.created_by_resource ?? null,
        icon: getIcon(item.event)
    }));

    return {
        days: days,
        team: {
            total: user.length,
            online: userOnline.length,
            names: user.slice(0, 4).map(item => item.first_name),
            percent: percent(userOnline.length, user.length)
        },
        site: {
            total: page.length + post.length,
            page: page.length,
            post: post.length,
            published: pagePublished,
            percent: percent(pagePublished, page.length),
            latest: siteLatest
        },
        member: {
            total: member.length,
            active: memberActive,
            new: memberNew,
            percent: percent(memberActive, member.length)
        },
        /** the figures of the sessions - the list below shows the latest of them */
        sessions: {
            total: session.length,
            user: userOnline.length,
            member: session.length - userOnline.length - guestOnline.length,
            guest: guestOnline.length,
            live: sessionLive,
            percent: percent(sessionLive, session.length)
        },
        chart: {
            days: chartDays,
            ranges: getChartRanges(),
            unit: weekly ? "week" : "day",
            label: bucket.map(item => item.label),
            range: bucket.map(item => item.range),
            signin_user: bucket.map(item => item.signin_user),
            signin_member: bucket.map(item => item.signin_member),
            signup: bucket.map(item => item.signup),
            change: bucket.map(item => item.change),
            change_by: bucket.map(item => item.change_by),
            publication: bucket.map(item => item.publication),
            total,
            /** the period before, null if the events do not reach back that far */
            previous: previousAvailable
                ? {
                    signin: previous.map(item => item.signin),
                    change: previous.map(item => item.change),
                    total: totalPrevious,
                    trend: {
                        signin: trend(total.signin, totalPrevious.signin),
                        change: trend(total.change, totalPrevious.change)
                    }
                }
                : null,
            peak: peak.value > 0 ? { label: peak.label, total: peak.value } : null
        },
        session: session.slice(0, 4),
        history
    };
}
