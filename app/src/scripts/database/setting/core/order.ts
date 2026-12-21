import type { ResourceUUID, Setting, SettingCoreOrder, SettingCoreOrderReset, SettingCoreOrderVariables, SettingRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import { resolve } from "@src/scripts/shared/issuer.js";
import * as config from "@src/config.js";
import { StatusError } from "@src/scripts/shared/status.js";

export class Init implements SettingCoreOrder {
    reference: SettingCoreOrder["reference"];
    mail: SettingCoreOrder["mail"];
    constructor() {
        this.reference = {
            pattern: "",
            next: 1,
            digits: 5,
            reset: "never",
            period: null
        };
        this.mail = {
            customer: true,
            notify: null
        };
    }
}

/**
 * the settings of the orders - created with their defaults if the instance has none yet (an instance updated without
 * `database:prepare`, which adds the settings of an update)
 */
export async function get(): Promise<SettingCoreOrder> {
    const result = await connection.query<SettingRaw>(
        "SELECT * FROM setting WHERE kind = $1 AND type = $2",
        ["core", "order"]
    );
    const settingRow = result.rows.at(0);
    if (!settingRow) {
        return await createDefault();
    }
    if (!settingRow.data || settingRow.type !== "order") {
        throw "can not find setting data";
    }
    return settingRow.data;
}

/** inserts the setting with its defaults, unless it exists - safe when two starts run at the same time */
async function createDefault(): Promise<SettingCoreOrder> {
    const data = { ...new Init() };
    await connection.query(
        `INSERT INTO setting (kind, type, data)
        SELECT $1::varchar, $2::varchar, $3::jsonb
        WHERE NOT EXISTS (SELECT 1 FROM setting WHERE kind = $1::varchar AND type = $2::varchar)`,
        ["core", "order", JSON.stringify(data)]
    );
    console.log("[database/setting/core/order] created setting 'core/order' with its defaults");
    const result = await connection.query<SettingRaw>(
        "SELECT * FROM setting WHERE kind = $1 AND type = $2",
        ["core", "order"]
    );
    return (result.rows.at(0)?.data as SettingCoreOrder | undefined) ?? data;
}

export async function update(
    data: SettingCoreOrder,
    userUuid?: ResourceUUID | null
): Promise<void> {
    userUuid = resolve(userUuid, "updated_by");
    await connection.query(
        "UPDATE setting SET data = $1, updated_by = $2 WHERE kind = $3 AND type = $4",
        [data, userUuid, "core", "order"]
    );
}

/** the number of an order filled up with zeros to the digits (at most 20), e.g. `00042` */
export function padReferenceNumber(number: number, digits: unknown): string {
    const length = Math.min(Math.max(Math.trunc(Number(digits) || 0), 0), 20);
    return String(Math.trunc(number)).padStart(length, "0");
}

/** whether the pattern places the number itself - `{{number}}` (or a block that uses it), otherwise it is put at the end */
export function hasNumberVariable(pattern: string): boolean {
    return /\{\{[^}]*\bnumber\b[^}]*\}\}/.test(pattern);
}

/**
 * an order number as it is shown: the pattern with its variables filled in - the date of the order and `number`, the
 * number padded to the digits. a pattern without `{{number}}` gets the number at its end (`SHOP-` gives `SHOP-00042`),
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

/** the parts of a date in a time zone - the one of the instance (`APP_TIMEZONE`) by default */
function getDateParts(date: Date, timeZone: string): { year: number; month: number; day: number } {
    let parts: Intl.DateTimeFormatPart[];
    try {
        parts = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "numeric", day: "numeric" })
            .formatToParts(date);
    } catch {
        // a time zone the runtime does not know
        parts = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", year: "numeric", month: "numeric", day: "numeric" })
            .formatToParts(date);
    }
    const value = (type: string) => Number(parts.find(part => part.type === type)?.value);
    return { year: value("year"), month: value("month"), day: value("day") };
}

/**
 * the variables of the pattern of the order numbers for a date: `year`, `year_short`, `month`, `day`, `quarter`,
 * `week` and `week_year` (the calendar week after ISO 8601 and its year) - as texts, padded with zeros
 */
export function getReferenceVariables(date: Date = new Date(), timeZone: string = config.app.timezone): SettingCoreOrderVariables {
    const { year, month, day } = getDateParts(date, timeZone);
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
export function getReferencePeriod(reset: SettingCoreOrder["reference"]["reset"], variables: SettingCoreOrderVariables): string | null {
    switch (reset) {
        case "year":
            return variables.year;
        case "month":
            return `${variables.year}-${variables.month}`;
        default:
            return null;
    }
}

/** the order numbers as they are saved, checked - see `normalizeReference` */
export interface ReferenceNormalized {
    pattern: string;
    next: number;
    digits: number;
    reset: SettingCoreOrderReset;
}

const referenceResetValid: SettingCoreOrderReset[] = ["never", "year", "month"];

/**
 * checks the settings of the order numbers - the pattern is rendered with the date given and the next number, so a
 * template that does not work is refused when it is saved (or previewed), not at the next order
 * @throws a `StatusError` 422: `order_pattern_invalid`, `order_reset_invalid`, `order_next_invalid`, `order_digits_invalid`
 * @returns the values to save, and the number of the next order as the pattern gives it
 */
export async function normalizeReference(
    reference: Partial<Record<keyof SettingCoreOrder["reference"], unknown>>,
    variables: SettingCoreOrderVariables = getReferenceVariables()
): Promise<{ reference: ReferenceNormalized; number: string }> {
    const pattern = reference.pattern ?? "";
    if (typeof pattern !== "string" || pattern.length > 200) {
        throw new StatusError(422, "order_pattern_invalid", "the pattern of the order numbers is a text of at most 200 characters");
    }
    const reset = (reference.reset ?? "never") as SettingCoreOrderReset;
    if (!referenceResetValid.includes(reset)) {
        throw new StatusError(422, "order_reset_invalid", "reset is never, year or month");
    }
    const next = Number(reference.next);
    if (!Number.isInteger(next) || next < 1) {
        throw new StatusError(422, "order_next_invalid", "the next order number is a whole number from 1");
    }
    const digits = Number(reference.digits);
    if (!Number.isInteger(digits) || digits < 0 || digits > 20) {
        throw new StatusError(422, "order_digits_invalid", "the digits of the order numbers are a whole number from 0 to 20");
    }
    let number: string;
    try {
        number = await renderReferenceNumber(pattern, next, digits, variables);
    } catch (error) {
        // the first line of the error of the template engine is enough - the rest is the parser's view of the input
        const reason = String(error instanceof Error ? error.message : error).split("\n")[0];
        throw new StatusError(422, "order_pattern_invalid", `the pattern of the order numbers can not be rendered: ${reason}`);
    }
    if (!number || number.length > 80 || /\s/.test(number)) {
        throw new StatusError(422, "order_pattern_invalid", "the pattern of the order numbers gives a text of at most 80 characters without spaces");
    }
    return { reference: { pattern, next, digits, reset }, number };
}

/** what the settings of the order numbers give - see `getReferencePreview` */
export interface ReferencePreview {
    /** the number of the next order once the settings are saved */
    number: string;
    /** with `reset`: the first number of the next year or month and the day it starts with (`yyyy-mm-dd`) */
    reset: { from: string; number: string } | null;
}

/**
 * what settings of the order numbers that are not saved yet would give: the number of the next order, and with a
 * reset the first one of the next year or month - for the preview in the backend
 * @throws like `normalizeReference`
 */
export async function getReferencePreview(
    reference: Partial<Record<keyof SettingCoreOrder["reference"], unknown>>,
    date: Date = new Date(),
    timeZone: string = config.app.timezone
): Promise<ReferencePreview> {
    const variables = getReferenceVariables(date, timeZone);
    const { reference: normalized, number } = await normalizeReference(reference, variables);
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
 * the number the next order gets, as it is shown - without taking it, e.g. for the message after saving
 */
export async function getNextReferenceNumber(
    reference: SettingCoreOrder["reference"],
    date: Date = new Date()
): Promise<string> {
    const variables = getReferenceVariables(date);
    const period = getReferencePeriod(reference.reset, variables);
    const next = period !== null && reference.period !== period ? 1 : Number(reference.next) || 1;
    return await renderReferenceNumber(reference.pattern, next, reference.digits, variables);
}

/** the settings in the core cache show the next order number as it is now - they are not rebuilt for every order */
async function keepNextCached(reference: SettingCoreOrder["reference"]) {
    try {
        const { default: core } = await import("@src/scripts/core/index.js");
        const setting = core.cache.core.get<Setting>("setting");
        if (setting?.core?.order?.reference) {
            setting.core.order.reference.next = Number(reference.next);
            setting.core.order.reference.period = reference.period ?? null;
        }
    } catch {
        // the cache is not built yet - it reads the setting when it is
    }
}

/**
 * takes the next order number and counts it up in the same statement - the row is locked meanwhile, so two orders
 * created at the same time never get the same number. with `reset` the number starts at 1 again in a new year or
 * month (`period`). a number an order already has (the counter was set back) is skipped
 * @returns the order number taken, the pattern rendered with it
 */
export async function takeReferenceNumber(date: Date = new Date()): Promise<string> {
    const variables = getReferenceVariables(date);
    for (let attempt = 0; attempt < 1000; attempt++) {
        // the period of the reset of the setting, by the date of the order - the same expression for the check and the
        // value written
        const period = `(CASE data->'reference'->>'reset' WHEN 'year' THEN $1::text WHEN 'month' THEN $2::text ELSE NULL END)`;
        const result = await connection.query<{ reference: SettingCoreOrder["reference"] | null }>(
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
            WHERE kind = 'core' AND type = 'order'
            RETURNING data->'reference' AS reference`,
            [variables.year, `${variables.year}-${variables.month}`]
        );
        const reference = result.rows.at(0)?.reference;
        if (!reference) {
            // the setting is missing - created with its defaults, then the number is taken again
            if (attempt === 0) {
                await createDefault();
                continue;
            }
            throw "can not take an order number - the setting core.order is missing";
        }
        await keepNextCached(reference);
        const referenceNumber = await renderReferenceNumber(reference.pattern, Number(reference.next) - 1, reference.digits, variables);
        const taken = await connection.query('SELECT 1 FROM "order" WHERE reference_number = $1', [referenceNumber]);
        if (!taken.rowCount) {
            return referenceNumber;
        }
    }
    throw "can not take an order number - the next 1000 numbers are taken";
}
