/**
 * the helpers of hubsome. every file says where its helper is available (`export const scope`, see HelperScope):
 * - helperBackend: every helper - the engine of the backend
 * - helperShared: the helpers marked `shared` - themes, the content of pages and email templates (the frontend engine)
 * a helper without the mark is one of the backend. the helpers of a theme are added to the frontend engine on top
 */
import type { HelperScope } from "@types";

import access, { scope as accessScope } from "./access.js";
import activeNavGroup, { scope as activeNavGroupScope } from "./active-nav-group.js";
import activeNavItem, { scope as activeNavItemScope } from "./active-nav-item.js";
import async, { scope as asyncScope } from "./async.js";
import aiAvailable, { scope as aiAvailableScope } from "./ai-available.js";
import api, { scope as apiScope } from "./api.js";
import array, { scope as arrayScope } from "./array.js";
import asset, { scope as assetScope } from "./asset.js";
import avatar, { scope as avatarScope } from "./avatar.js";
import calculate, { scope as calculateScope } from "./calculate.js";
import can, { scope as canScope } from "./can.js";
import concat, { scope as concatScope } from "./concat.js";
import countItems, { scope as countItemsScope } from "./count-items.js";
import date, { scope as dateScope } from "./date.js";
import debug, { scope as debugScope } from "./debug.js";
import exception, { scope as exceptionScope } from "./exception.js";
import extension, { scope as extensionScope } from "./extension.js";
import extendedFilter, { scope as extendedFilterScope } from "./extended-filter.js";
import fetch, { scope as fetchScope } from "./fetch.js";
import foreach, { scope as foreachScope } from "./foreach.js";
import format, { scope as formatScope } from "./format.js";
import filter, { scope as filterScope } from "./filter.js";
import get, { scope as getScope } from "./get.js";
import has, { scope as hasScope } from "./has.js";
import initializeState, { scope as initializeStateScope } from "./initialize-state.js";
import insert, { scope as insertScope } from "./insert.js";
import issuer, { scope as issuerScope } from "./issuer.js";
import instanceOf, { scope as instanceOfScope } from "./instance-of.js";
import itemUrl, { scope as itemUrlScope } from "./item-url.js";
import link, { scope as linkScope } from "./link.js";
import localize, { scope as localizeScope } from "./localize.js";
import lookupArray, { scope as lookupArrayScope } from "./lookup-array.js";
import math, { scope as mathScope } from "./math.js";
import media, { scope as mediaScope } from "./media.js";
import memberAccess, { scope as memberAccessScope } from "./member-access.js";
import object, { scope as objectScope } from "./object.js";
import on, { scope as onScope } from "./on.js";
import paginate, { scope as paginateScope } from "./paginate.js";
import parentOverwrite, { scope as parentOverwriteScope } from "./parent-overwrite.js";
import property, { scope as propertyScope } from "./property.js";
import readingTime, { scope as readingTimeScope } from "./reading-time.js";
import render, { scope as renderScope } from "./render.js";
import resourceIcon, { scope as resourceIconScope } from "./resource-icon.js";
import search, { scope as searchScope } from "./search.js";
import set, { scope as setScope } from "./set.js";
import sort, { scope as sortScope } from "./sort.js";
import string, { scope as stringScope } from "./string.js";
import terminology, { scope as terminologyScope } from "./terminology.js";
import ternary, { scope as ternaryScope } from "./ternary.js";
import themeOption, { scope as themeOptionScope } from "./theme-option.js";
import timeAgo, { scope as timeAgoScope } from "./time-ago.js";
import svg, { scope as svgScope } from "./svg.js";
import typeOf, { scope as typeOfScope } from "./type-of.js";
import urlPublic, { scope as urlPublicScope } from "./url-public.js";

type Helper = (...args: any[]) => any;

const helperAll: Record<string, { helper: Helper; scope: HelperScope }> = {
    access: { helper: access, scope: accessScope },
    activeNavGroup: { helper: activeNavGroup, scope: activeNavGroupScope },
    activeNavItem: { helper: activeNavItem, scope: activeNavItemScope },
    aiAvailable: { helper: aiAvailable, scope: aiAvailableScope },
    async: { helper: async, scope: asyncScope },
    api: { helper: api, scope: apiScope },
    array: { helper: array, scope: arrayScope },
    asset: { helper: asset, scope: assetScope },
    avatar: { helper: avatar, scope: avatarScope },
    calculate: { helper: calculate, scope: calculateScope },
    can: { helper: can, scope: canScope },
    concat: { helper: concat, scope: concatScope },
    countItems: { helper: countItems, scope: countItemsScope },
    date: { helper: date, scope: dateScope },
    debug: { helper: debug, scope: debugScope },
    exception: { helper: exception, scope: exceptionScope },
    extension: { helper: extension, scope: extensionScope },
    extendedFilter: { helper: extendedFilter, scope: extendedFilterScope },
    fetch: { helper: fetch, scope: fetchScope },
    foreach: { helper: foreach, scope: foreachScope },
    format: { helper: format, scope: formatScope },
    filter: { helper: filter, scope: filterScope },
    get: { helper: get, scope: getScope },
    has: { helper: has, scope: hasScope },
    initializeState: { helper: initializeState, scope: initializeStateScope },
    insert: { helper: insert, scope: insertScope },
    issuer: { helper: issuer, scope: issuerScope },
    instanceOf: { helper: instanceOf, scope: instanceOfScope },
    itemUrl: { helper: itemUrl, scope: itemUrlScope },
    link: { helper: link, scope: linkScope },
    localize: { helper: localize, scope: localizeScope },
    lookupArray: { helper: lookupArray, scope: lookupArrayScope },
    math: { helper: math, scope: mathScope },
    media: { helper: media, scope: mediaScope },
    memberAccess: { helper: memberAccess, scope: memberAccessScope },
    object: { helper: object, scope: objectScope },
    on: { helper: on, scope: onScope },
    paginate: { helper: paginate, scope: paginateScope },
    parentOverwrite: { helper: parentOverwrite, scope: parentOverwriteScope },
    property: { helper: property, scope: propertyScope },
    readingTime: { helper: readingTime, scope: readingTimeScope },
    render: { helper: render, scope: renderScope },
    resourceIcon: { helper: resourceIcon, scope: resourceIconScope },
    search: { helper: search, scope: searchScope },
    set: { helper: set, scope: setScope },
    sort: { helper: sort, scope: sortScope },
    string: { helper: string, scope: stringScope },
    terminology: { helper: terminology, scope: terminologyScope },
    ternary: { helper: ternary, scope: ternaryScope },
    themeOption: { helper: themeOption, scope: themeOptionScope },
    timeAgo: { helper: timeAgo, scope: timeAgoScope },
    svg: { helper: svg, scope: svgScope },
    typeOf: { helper: typeOf, scope: typeOfScope },
    urlPublic: { helper: urlPublic, scope: urlPublicScope }
};

export const helperBackend: Record<string, Helper> = Object.fromEntries(
    Object.entries(helperAll).map(([name, item]) => [name, item.helper])
);

export const helperShared: Record<string, Helper> = Object.fromEntries(
    Object.entries(helperAll)
        .filter(([, item]) => item.scope === "shared")
        .map(([name, item]) => [name, item.helper])
);

/** the helpers of the backend that a theme reached before they were marked - warned about once each */
const helperBackendWarned = new Set<string>();

/**
 * the helpers of the frontend engine: the shared ones - and, for a transition, the ones of the backend as well, which
 * still work but log a warning the first time a theme, a page or an email template uses them. they will be removed
 * from the frontend engine
 */
export const helperFrontendDefault: Record<string, Helper> = {
    ...Object.fromEntries(
        Object.entries(helperAll)
            .filter(([, item]) => item.scope === "backend")
            .map(([name, item]) => [name, function (this: unknown, ...args: unknown[]) {
                if (!helperBackendWarned.has(name)) {
                    helperBackendWarned.add(name);
                    console.warn(`the helper "${name}" is one of the backend - themes, pages and email templates will not get it anymore`);
                }
                return item.helper.apply(this, args);
            }])
    ),
    ...helperShared
};

export {
    access,
    activeNavGroup,
    activeNavItem,
    aiAvailable,
    async,
    api,
    array,
    asset,
    avatar,
    calculate,
    can,
    concat,
    countItems,
    date,
    debug,
    exception,
    extension,
    extendedFilter,
    fetch,
    foreach,
    format,
    filter,
    get,
    has,
    initializeState,
    insert,
    issuer,
    instanceOf,
    link,
    localize,
    lookupArray,
    math,
    media,
    memberAccess,
    object,
    on,
    paginate,
    parentOverwrite,
    property,
    readingTime,
    render,
    search,
    set,
    sort,
    string,
    terminology,
    ternary,
    themeOption,
    timeAgo,
    svg,
    typeOf,
    urlPublic
};
