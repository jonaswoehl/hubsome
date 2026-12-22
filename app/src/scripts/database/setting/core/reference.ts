import type {
    ReferenceKind,
    ReferenceNormalized,
    ReferencePreview,
    Setting,
    SettingCoreOrderReset,
    SettingCoreOrderVariables,
    SettingReference
} from "@types";

import connection, { type Queryable } from "@src/scripts/database/setup/connection.js";
import * as config from "@src/config.js";
import { StatusError, getErrorMessage } from "@src/scripts/shared/status.js";
import { getDateParts, validateTimezone } from "@src/scripts/shared/date.js";

/**
 * the sequences of numbers of the settings `core.order` and `core.invoice` (their `reference`): a pattern with
 * variables, the next number, its digits and when it starts at 1 again. each setting counts for itself
 */

const referenceInit = (): SettingReference => ({ pattern: "", next: 1, digits: 5, reset: "never", period: null });

export { referenceInit };

/** 
 * a number filled up with zeros to the digits (at most 20), e.g. `00042` 
 */
export function padReferenceNumber(number: number, digits: unknown): string {
    const length = Math.min(Math.max(Math.trunc(Number(digits) || 0), 0), 20);
    return String(Math.trunc(number)).padStart(length, "0");
}

/**
 * whether the pattern places the number itself - `{{number}}` (or a block that uses it), otherwise it is put at the end
 */
export function hasNumberVariable(pattern: string): boolean {
    return /\{\{[^}]*\bnumber\b[^}]*\}\}/.test(pattern);
}

/**
 * a number as it is shown: the pattern with its variables filled in - the date of the order or invoice and `number`,
 * the number padded to the digits. a pattern without `{{number}}` gets the number at its end (`SHOP-` gives `SHOP-00042`),
 * one without `{{` is taken as it is. rendered by the frontend engine like a template of the website
 */
export async function renderReferenceNumber(
    pattern: string | null | undefined,
    number: number,
    digits: unknown,
    variables: SettingCoreOrderVariables
): Promise<string> {
    const template = pattern ?? "";
    const numberPadded = padReferenceNumber(number, digits);
    if (!template.includes("{{")) {
        return `${template}${numberPadded}`;
    }
    const { default: core } = await import("@src/scripts/core/index.js");
    const rendered = (await core.engine.frontend.renderString(template, {
        ...variables,
        number: numberPadded,
        layout: false,
        prevent_callback: true
    })).trim();
    return hasNumberVariable(template) ? rendered : `${rendered}${numberPadded}`;
}

/**
 * the variables of the pattern of the numbers for a date: `year`, `year_short`, `month`, `day`, `quarter`,
 * `week` and `week_year` (the calendar week after ISO 8601 and its year) - as texts, padded with zeros
 */
export function getReferenceVariables(date: Date = new Date(), timeZone: string = config.app.timezone): SettingCoreOrderVariables {
    // a time zone the runtime does not know counts in UTC
    const parts = getDateParts(date, validateTimezone(timeZone) ?? "UTC");
    const [year, month, day] = [Number(parts.year), Number(parts.month), Number(parts.day)];
    // the thursday of the week decides its year and number
    const weekDate = new Date(Date.UTC(year, month - 1, day));
    const weekday = weekDate.getUTCDay() || 7;
    weekDate.setUTCDate(weekDate.getUTCDate() + 4 - weekday);
    const weekYear = weekDate.getUTCFullYear();
    const week = Math.ceil(((weekDate.getTime() - Date.UTC(weekYear, 0, 1)) / 86400000 + 1) / 7);
    const pad = (value: number) => String(value).padStart(2, "0");
    return {
        year: String(year),
        year_short: pad(year % 100),
        month: pad(month),
        day: pad(day),
        quarter: String(Math.ceil(month / 3)),
        week: pad(week),
        week_year: String(weekYear)
    };
}

/**
 * the period the number counts in for a date: the year (`2026`) or the month (`2026-12`) - `null` for a number that
 * never starts again
 */
export function getReferencePeriod(reset: SettingReference["reset"], variables: SettingCoreOrderVariables): string | null {
    switch (reset) {
        case "year":
            return variables.year;
        case "month":
            return `${variables.year}-${variables.month}`;
        default:
            return null;
    }
}

/**
 * the settings of the numbers as they hold now: a counter of a year or month that is over starts at 1 again - the way
 * `takeReference` counts, so the settings show (and a form posts back) the next number of the current period
 */
export function getReferenceCurrent<T extends SettingReference>(reference: T, variables: SettingCoreOrderVariables = getReferenceVariables()): T {
    const period = getReferencePeriod(reference.reset, variables);
    return period !== null && reference.period !== period ? { ...reference, next: 1, period } : reference;
}

/**
 * the next number to save: the one given - unless it is the number the settings showed for a year or month that is
 * over (they were read before it ended), which would carry the old counter on. then it starts at 1 again
 * @param shown the settings the number was read from, e.g. those of the core cache
 */
export function getNextToSave(next: number, shown: SettingReference | null | undefined, variables: SettingCoreOrderVariables = getReferenceVariables()): number {
    if (!shown || getReferenceCurrent(shown, variables) === shown) {
        return next;
    }
    return next === Number(shown.next) ? 1 : next;
}

const referenceResetValid: SettingCoreOrderReset[] = ["never", "year", "month"];

/**
 * checks the settings of the numbers - the pattern is rendered with the date given and the next number, so a
 * template that does not work is refused when it is saved (or previewed), not at the next order
 * @throws a `StatusError` 422: `order_pattern_invalid`, `order_reset_invalid`, `order_next_invalid`,
 * `order_digits_invalid` - for the invoices `invoice_…`
 * @returns the values to save, and the next number as the pattern gives it
 */
export async function normalizeReference(
    reference: Partial<Record<keyof SettingReference, unknown>>,
    variables: SettingCoreOrderVariables = getReferenceVariables(),
    kind: ReferenceKind = "order"
): Promise<{ reference: ReferenceNormalized; number: string }> {
    const pattern = reference.pattern ?? "";
    if (typeof pattern !== "string" || pattern.length > 200) {
        throw new StatusError(422, `${kind}_pattern_invalid`, `the pattern of the ${kind} numbers is a text of at most 200 characters`);
    }
    const reset = (reference.reset ?? "never") as SettingCoreOrderReset;
    if (!referenceResetValid.includes(reset)) {
        throw new StatusError(422, `${kind}_reset_invalid`, "reset is never, year or month");
    }
    const next = Number(reference.next);
    if (!Number.isInteger(next) || next < 1) {
        throw new StatusError(422, `${kind}_next_invalid`, `the next ${kind} number is a whole number from 1`);
    }
    const digits = Number(reference.digits);
    if (!Number.isInteger(digits) || digits < 0 || digits > 20) {
        throw new StatusError(422, `${kind}_digits_invalid`, `the digits of the ${kind} numbers are a whole number from 0 to 20`);
    }
    let number: string;
    try {
        number = await renderReferenceNumber(pattern, next, digits, variables);
    } catch (error) {
        // the first line of the error of the template engine is enough - the rest is the parser's view of the input
        const reason = getErrorMessage(error).split("\n")[0];
        throw new StatusError(422, `${kind}_pattern_invalid`, `the pattern of the ${kind} numbers can not be rendered: ${reason}`);
    }
    if (!number || number.length > 80 || /\s/.test(number)) {
        throw new StatusError(422, `${kind}_pattern_invalid`, `the pattern of the ${kind} numbers gives a text of at most 80 characters without spaces`);
    }
    return { reference: { pattern, next, digits, reset }, number };
}

/**
 * the settings of the numbers as they are saved: checked (see `normalizeReference`, the pattern rendered with today),
 * the next number for the period they are saved in (see `getNextToSave`) and that period
 * @throws like `normalizeReference`
 */
export async function prepareReference(
    reference: Partial<Record<keyof SettingReference, unknown>>,
    kind: ReferenceKind
): Promise<SettingReference> {
    const variables = getReferenceVariables();
    const { reference: normalized } = await normalizeReference(reference, variables, kind);
    const { default: core } = await import("@src/scripts/core/index.js");
    const shown = core.cache.core.get<Setting>("setting")?.core?.[kind]?.reference;
    return {
        ...normalized,
        // the number given holds for the period it is saved in - the next one starts at 1 again
        next: getNextToSave(normalized.next, shown, variables),
        period: getReferencePeriod(normalized.reset, variables)
    };
}

/**
 * what settings of the numbers that are not saved yet would give: the next number, and with a
 * reset the first one of the next year or month - for the preview in the backend
 * @throws like `normalizeReference`
 */
export async function getReferencePreview(
    reference: Partial<Record<keyof SettingReference, unknown>>,
    date: Date = new Date(),
    timeZone: string = config.app.timezone,
    kind: ReferenceKind = "order"
): Promise<ReferencePreview> {
    const variables = getReferenceVariables(date, timeZone);
    const { reference: normalized, number } = await normalizeReference(reference, variables, kind);
    if (normalized.reset === "never") {
        return { number, reset: null };
    }
    // the first day of the next period - at noon, so it is that day in every time zone
    const year = Number(variables.year);
    const month = Number(variables.month);
    const start = normalized.reset === "year"
        ? new Date(Date.UTC(year + 1, 0, 1, 12))
        : new Date(Date.UTC(year, month, 1, 12));
    const variablesNext = getReferenceVariables(start, "UTC");
    return {
        number,
        reset: {
            from: `${variablesNext.year}-${variablesNext.month}-${variablesNext.day}`,
            number: await renderReferenceNumber(normalized.pattern, 1, normalized.digits, variablesNext)
        }
    };
}

/**
 * the number the next order (or invoice) gets, as it is shown - without taking it, e.g. for the message after saving
 */
export async function getNextReferenceNumber(
    reference: SettingReference,
    date: Date = new Date()
): Promise<string> {
    const variables = getReferenceVariables(date);
    const next = Number(getReferenceCurrent(reference, variables).next) || 1;
    return await renderReferenceNumber(reference.pattern, next, reference.digits, variables);
}

/** 
 * the settings in the core cache show the next number as it is now - they are not rebuilt for every order 
 */
async function keepNextCached(kind: ReferenceKind, reference: SettingReference) {
    try {
        const { default: core } = await import("@src/scripts/core/index.js");
        const cached = core.cache.core.get<Setting>("setting")?.core?.[kind]?.reference;
        if (cached) {
            cached.next = Number(reference.next);
            cached.period = reference.period ?? null;
        }
    } catch {
        // the cache is not built yet - it reads the setting when it is
    }
}

/**
 * takes the next number of a sequence and counts it up in the same statement - the row is locked meanwhile (within a
 * transaction until it ends), so two at the same time never get the same number, and one that is rolled back gives its
 * number back. with `reset` the number starts at 1 again in a new year or month (`period`). a number that is taken
 * already (the counter was set back) is skipped
 * @returns the number taken, the pattern rendered with it
 */
export async function takeReference(kind: ReferenceKind, option: {
    /** whether a number was given out before */
    isTaken: (number: string) => Promise<boolean>;
    /** creates the setting with its defaults, if the instance has none yet */
    createDefault: () => Promise<unknown>;
    date?: Date;
    /** a client that runs a transaction, the pool by default */
    client?: Queryable;
}): Promise<string> {
    const client = option.client ?? connection;
    const variables = getReferenceVariables(option.date ?? new Date());
    for (let attempt = 0; attempt < 1000; attempt++) {
        // the period of the reset of the setting, by the date given - the same expression for the check and the
        // value written
        const period = `(CASE data->'reference'->>'reset' WHEN 'year' THEN $1::text WHEN 'month' THEN $2::text ELSE NULL END)`;
        const result = await client.query<{ reference: SettingReference | null }>(
            `UPDATE setting
            SET data = jsonb_set(
                jsonb_set(
                    data,
                    '{reference,next}',
                    to_jsonb(CASE
                        WHEN ${period} IS NOT NULL AND (data->'reference'->>'period') IS DISTINCT FROM ${period} THEN 2
                        ELSE COALESCE((data->'reference'->>'next')::bigint, 1) + 1
                    END)
                ),
                '{reference,period}',
                COALESCE(to_jsonb(${period}), 'null'::jsonb)
            )
            WHERE kind = 'core' AND type = $3
            RETURNING data->'reference' AS reference`,
            [variables.year, `${variables.year}-${variables.month}`, kind]
        );
        const reference = result.rows.at(0)?.reference;
        if (!reference) {
            // the setting is missing - created with its defaults, then the number is taken again
            if (attempt === 0) {
                await option.createDefault();
                continue;
            }
            throw `can not take a number - the setting core.${kind} is missing`;
        }
        await keepNextCached(kind, reference);
        const number = await renderReferenceNumber(reference.pattern, Number(reference.next) - 1, reference.digits, variables);
        if (!await option.isTaken(number)) {
            return number;
        }
    }
    throw "can not take a number - the next 1000 numbers are taken";
}
