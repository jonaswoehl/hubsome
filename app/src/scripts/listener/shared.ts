import type { Context, ListenerTarget, Locale, LocaleUpdateData, ResourceIdentifier, ResourceUUID, Setting, Slug } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { verify } from "@src/scripts/shared/uuid.js";
import shared from "@src/scripts/shared/index.js";
import { toInputDate } from "@src/scripts/shared/date.js";
import { getErrorMessage } from "@src/scripts/shared/status.js";
import { toInteger, toNumber, toText } from "@src/scripts/shared/validate.js";

/**
 * the values of the inputs of a form by their name - an input without a name is left out
 */
export function getTargetValues(target: ListenerTarget[]): Record<string, unknown> {
    const value: Record<string, unknown> = {};
    for (const item of Array.isArray(target) ? target : []) {
        if (item.attributes.name) {
            value[item.attributes.name] = item.value;
        }
    }
    return value;
}

/**
 * the value of the input of a form by its name - undefined if the form has none of the name (e.g. a section left out)
 */
export function getTargetValue(target: ListenerTarget[], name: string): ListenerTarget["value"] | undefined {
    return target.find(item => item.attributes.name === name)?.value;
}

/**
 * the text of an input, trimmed - null for an empty one or one the form does not carry (`toText`)
 */
export function readTargetText(target: ListenerTarget[], name: string): string | null {
    return toText(getTargetValue(target, name), name);
}

/**
 * the number of an input, a decimal comma as well - null for an empty one or one the form does not carry (`toNumber`)
 */
export function readTargetNumber(target: ListenerTarget[], name: string): number | null {
    return toNumber(getTargetValue(target, name), name);
}

/**
 * the whole number of an input - null for an empty one or one the form does not carry (`toInteger`)
 */
export function readTargetInteger(target: ListenerTarget[], name: string): number | null {
    return toInteger(getTargetValue(target, name), name);
}

type StatusOptions = {
    /** renders the view anew before the message - false for a listener that reloads the page or only downloads */
    refresh?: boolean;
    /** further values of the error text besides `{error}` */
    errorValue?: Record<string, string>;
};

/**
 * runs the step of a listener of the backend with the loading overlay and a status message: the message is what the
 * step returns, none (null) shows no success overlay - e.g. before a reload or a download. an error goes to the error
 * text as `{error}` and is thrown again, like the other listeners of the backend do
 */
export async function runWithStatus(utility: Context, action: () => Promise<string | null>, errorText: string, statusOptions: StatusOptions = {}): Promise<void> {
    const { client, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const message = await action();
        if (statusOptions.refresh !== false) {
            await client.refresh();
        }
        client.execute("toggleLoadingOverlay", false);
        if (message !== null) {
            client.execute("displayStatusOverlay", "#overlay-status-success", message);
        }
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute("displayStatusOverlay", "#overlay-status-error", locale.translate(errorText, { ...statusOptions.errorValue, error: getErrorMessage(error) }));
        throw error;
    }
}

/**
 * completes the creation of a resource from the overlay of the partial resource-list (`#overlay-{resource}-create`):
 * renders the view anew - header, kpis and list, or the empty state, which the first item replaces - and then closes
 * the overlay and resets its form, so it is empty the next time. the overlays lie outside of the refreshed main,
 * so they stay open without this
 *
 * on an error the overlay is left open, so the input can be corrected
 */
export async function completeCreate(client: Context["client"], resource: string): Promise<void> {
    await client.refresh();
    client.execute("toggleOverlay", `#overlay-${resource}-create`, false, true);
}

/**
 * completes the deletion of a resource from its confirmation (partial resource-delete, a popover of the class
 * `overlay-confirm`): closes the confirmation and renders the view anew. the confirmation has a different id in the
 * list (`#overlay-{resource}-delete-{uuid}`, in the row) and on the detail page (`#overlay-{resource}-delete`, outside
 * of main), so it is found as the open one - before the refresh, which removes the one of the row
 */
export async function completeDelete(client: Context["client"]): Promise<void> {
    client.execute("toggleOverlay", ".overlay-confirm:popover-open", false);
    await client.refresh();
}

/**
 * a free address for the copy of an item whose email is unique (a member, a user), e.g. from the duplicate listeners:
 * the local part gets the addition "+copy" ("+copy-2", "+copy-3", …), so the address is unique but still reaches the
 * same mailbox with most providers - `isTaken` tells whether an address is already in use
 */
export function getEmailCopy(email: string, isTaken: (email: string) => boolean): string {
    const separator = email.lastIndexOf("@");
    if (separator < 1) {
        throw `invalid email ${email}`;
    }
    const local = email.slice(0, separator);
    const domain = email.slice(separator);
    for (let index = 1; index < 1000; index++) {
        const emailCopy = `${local}+${index === 1 ? "copy" : `copy-${index}`}${domain}`;
        if (!isTaken(emailCopy)) {
            return emailCopy;
        }
    }
    throw `no free email for a copy of ${email}`;
}

/**
 * the inputs of the translations within the form of a resource (partial locale-tab) are named
 * `locale:{locale}:{uuid of the locale record}` - so they are saved with the resource and are no fields of it
 */
const localeTargetPrefix = "locale:";

export function isLocaleTarget(name: string | null | undefined): name is string {
    return typeof name === "string" && name.startsWith(localeTargetPrefix);
}

/**
 * the changed translations among the inputs of a form - only of the given resource, only in the languages available
 * besides the default one (its column holds the source terms), and only if the value differs from the cached one, so
 * an unchanged save does not rebuild the locale cache
 */
export function getLocaleUpdate(target: ListenerTarget[], resourceUuid: ResourceUUID): LocaleUpdateData[] {
    const setting = core.cache.core.get<Setting>("setting");
    const [languageDefault, ...languageOther] = setting.core.language.available ?? [];
    if (!languageDefault) {
        return [];
    }
    const localeValid = new Set(languageOther.map(item => item.locale));
    const localeRecord = new Map<ResourceUUID, Locale>();
    for (const item of core.cache.core.get<Locale>("locale") ?? []) {
        if (item.resource_uuid === resourceUuid) {
            localeRecord.set(item.uuid, item);
        }
    }
    const update: LocaleUpdateData[] = [];
    for (const item of target) {
        const name = item.attributes.name;
        if (!isLocaleTarget(name)) {
            continue;
        }
        const [locale, uuid] = name.slice(localeTargetPrefix.length).split(":");
        const record = localeRecord.get(uuid as ResourceUUID);
        if (!locale || !localeValid.has(locale) || !verify(uuid) || !record) {
            continue;
        }
        // an empty input removes the translation - the source term is shown then, an empty string would replace the
        // term with nothing
        const value = typeof item.value === "string" && item.value !== "" ? item.value : null;
        if ((record[locale] ?? null) === value) {
            continue;
        }
        update.push({ uuid: record.uuid, locale, value });
    }
    return update;
}

type SlugValidationOptions = {
    /** the item being updated - its current slug is free for it, just like in the form (partial input/slug, whitelist) */
    uuid?: ResourceUUID | undefined;
    /** an empty slug is valid - e.g. an article, business, member or item of a custom resource, which has no page of its own without one */
    optional?: boolean | undefined;
};

/**
 * validates the slug of a resource before it is saved - the same check the form does while typing (partial
 * input/slug, listener shared/slug/validate), so a request that skips the form can not save a slug that is invalid,
 * reserved or already taken by a page, post or item. throws on an invalid slug
 */
export function validateSlug(slug: Slug | null | undefined, resource: ResourceIdentifier, options: SlugValidationOptions = {}): void {
    if (options.optional && !slug) {
        return;
    }
    if (typeof slug !== "string") {
        throw `slug must be of type string but is ${slug === null ? "null" : typeof slug}`;
    }
    const slugCurrent = options.uuid
        ? core.cache.core.findResourceByKey<{ slug?: Slug | null }>(resource, "uuid", options.uuid)?.slug
        : null;
    try {
        shared.slug.validate(slug, slugCurrent ? [slugCurrent] : undefined);
    } catch (error) {
        throw `invalid slug '${slug}': ${error}`;
    }
}

/**
 * validates the slug of a collection before it is saved: like `validateSlug`, and - as collections are neither in the
 * site map nor in the alias map - not used by another collection (the slug of a collection is unique)
 */
export function validateCollectionSlug(slug: Slug | null | undefined, uuid?: ResourceUUID): void {
    validateSlug(slug, "collection", { uuid });
    const collection = core.cache.core.findResourceByKey<{ uuid: ResourceUUID }>("collection", "slug", slug);
    if (collection && collection.uuid !== uuid) {
        throw `invalid slug '${slug}': collection with slug '${slug}' already exists`;
    }
}

/**
 * the value of an input `datetime-local` as a date. the backend shows dates in the time zone of the browser (helper
 * `format`), so what is entered is read in it as well - read as the server's, a date would move with every save. null for
 * an empty input
 */
export function toSessionDate(value: unknown, sessionId: string): Date | null {
    if (typeof value !== "string") {
        return null;
    }
    const timezone = (core.cache.session.get(sessionId, "backend") as { session?: { timezone?: string } } | null)?.session?.timezone ?? null;
    return toInputDate(value, timezone);
}
