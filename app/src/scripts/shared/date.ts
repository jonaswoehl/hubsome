import * as config from "@src/config.js";

export type GroupByValid = "day";

export function group<T extends Record<string, any>>(
    results: (T extends void ? Record<string, any> : T)[],
    groupBy: GroupByValid
): Record<string, (T extends void ? Record<string, any> : T)[]> {
    switch (groupBy) {
        case "day":
            // initialize the necessary variables
            const dayObject: Record<string, any[]> = {};

            /**
             * gets the amount of days in a given year and month (1-12)
             */
            function getDaysInMonth(year: number, month: number) {
                return new Date(Date.UTC(year, month, 0)).getUTCDate();
            }
            // extract the first entry of the results and set it as the basis for the sorting
            if (!results[0]) {
                throw "unable to find root date";
            }
            // the month of the first item as it reads in the time zone of hubsome - the same the days below are keyed in
            const rootParts = getDateParts(new Date(results[0].created_at), config.app.timezone);
            const rootYear = parseInt(rootParts.year);
            const rootMonth = parseInt(rootParts.month);
            const rootMonthDayCount = getDaysInMonth(rootYear, rootMonth);
            // write all days of the current month into the object and initialize the array that will hold the events of each day
            for (let i = 1; i <= rootMonthDayCount; i++) {
                dayObject[`${rootParts.year}-${rootParts.month}-${String(i).padStart(2, "0")}`] = [];
            }
            for (const resultItem of results) {
                // construct the string that will be the name of the date
                let dateString: string = format(
                    resultItem.created_at,
                    "yyyy-mm-dd"
                );
                if (dayObject[dateString]) {
                    // push the current event item to the object
                    dayObject[dateString].push(resultItem);
                }
            }
            return dayObject;
            break;
    }
}

export type SortToDateInput = {
    total?: number;
    value?: number;
    created_at: string;
    [additionalProperties: string]: any;
};

export type SortToDateDataset = {
    date: Date;
    value: number;
    value_average: number;
    amount: number;
};

/**
 * calculates sums and averages of the resource dataset input per date of the given date list
 */
export function sortToDate(results: SortToDateInput[], dateArray: Date[]) {
    const result = [];
    for (const date of dateArray) {
        const resultItem = {
            date: date,
            value: 0,
            value_average: 0,
            amount: 0
        };
        for (const item of results) {
            if (!item.total) {
                continue;
            }
            if (
                new Date(date).toDateString() ===
                new Date(item.created_at).toDateString()
            ) {
                resultItem.value += item.total;
                resultItem.amount++;
            }
        }
        result.push(resultItem);
    }
    for (const resultItem of result) {
        ((resultItem.value = parseFloat(resultItem.value.toFixed(2))),
            (resultItem.value_average = resultItem.amount > 0
                ? parseFloat((resultItem.value / resultItem.amount).toFixed(2))
                : 0));
    }
    sortAscending(result);

    function sortAscending(result: SortToDateDataset[]) {
        // sort by ascending date
        result.sort(function (a, b) {
            if (new Date(a.date) > new Date(b.date)) {
                return 1;
            } else {
                return -1;
            }
        });
    }
    return result;
}

/**
 * gets all dates between a start and end date by the defined granularity
 */
export function getDateSteps(
    dateStart: Date | string,
    dateEnd: Date | string,
    granularity?: "day"
): Date[] {
    const label: Date[] = [];
    switch (granularity) {
        case "day":
        default:
            getDays(new Date(dateStart), new Date(dateEnd));

            /**
             * iterates one step for every day between the start and end date and fills the label array
             */
            function getDays(dateStart: Date, dateEnd: Date) {
                let currentDate = dateStart;
                while (currentDate <= dateEnd) {
                    label.push(currentDate);
                    currentDate = new Date(currentDate);
                    currentDate = new Date(
                        currentDate.setDate(currentDate.getDate() + 1)
                    );
                }
            }
            break;
    }
    return label;
}

type FormatOptions = {
    year?: number;
    month?: number;
    output?: "word";
    locale?: string;
    /** the iana time zone the date is shown in (e.g. `Europe/Berlin`), defaults to `config.app.timezone` */
    timezone?: string | null;
};

/**
 * the time zone if it is a valid iana time zone, null otherwise
 */
export function validateTimezone(timezone: unknown): string | null {
    if (typeof timezone !== "string" || timezone.length === 0 || timezone.length > 64) {
        return null;
    }
    try {
        return new Intl.DateTimeFormat("en-US", { timeZone: timezone }).resolvedOptions().timeZone;
    } catch {
        return null;
    }
}

/**
 * the calendar and clock values of a date as they read in a time zone, as texts padded with zeros - throws for a time
 * zone the runtime does not know, see `validateTimezone`
 */
export function getDateParts(date: Date, timezone: string) {
    const parts = Object.fromEntries(
        new Intl.DateTimeFormat("en-US", {
            timeZone: timezone,
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            hourCycle: "h23"
        })
            .formatToParts(date)
            .map(item => [item.type, item.value])
    );
    return {
        year: parts.year ?? "0000",
        month: parts.month ?? "00",
        day: parts.day ?? "00",
        hour: parts.hour ?? "00",
        minute: parts.minute ?? "00",
        second: parts.second ?? "00"
    };
}

/**
 * a date as it is entered: a text without a zone (an input `datetime-local`, `2026-12-24T18:00`) read in the time zone
 * given, any other text, a number or a date as it is - null for none or an empty text
 * @throws for a value that is no date
 */
export function toInputDate(value: unknown, timezone?: string | null): Date | null {
    if (value === null || value === undefined || (typeof value === "string" && !value.trim())) {
        return null;
    }
    const date = typeof value === "string" ? parseLocal(value, timezone) ?? new Date(value) : new Date(value as Date | number);
    if (Number.isNaN(date.getTime())) {
        throw `${String(value)} is not a date`;
    }
    return date;
}

/**
 * a date and time without a zone (what an input `datetime-local` gives, `2026-12-24T18:00`) as the moment it is in a
 * time zone - null for a text that is none. an hour the change to summer time skips is taken an hour later
 */
export function parseLocal(value: string, timezone?: string | null): Date | null {
    const match = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(value.trim());
    if (!match) {
        return null;
    }
    const [year, month, day, hour = 0, minute = 0, second = 0] = match.slice(1).map(item => (item === undefined ? undefined : Number(item))) as number[];
    const wall = Date.UTC(year!, month! - 1, day!, hour, minute, second);
    const check = new Date(wall);
    if (check.getUTCMonth() !== month! - 1 || check.getUTCDate() !== day || check.getUTCHours() !== hour || check.getUTCMinutes() !== minute) {
        return null;
    }
    const zone = validateTimezone(timezone) ?? config.app.timezone;
    const offset = (moment: number) => {
        const part = getDateParts(new Date(moment), zone);
        return Date.UTC(+part.year, +part.month - 1, +part.day, +part.hour, +part.minute, +part.second) - moment;
    };
    // the offset at the moment itself, not at the same numbers in UTC - they differ around a change of the clock
    const first = wall - offset(wall);
    const second_ = wall - offset(first);
    return new Date(offset(second_) === wall - second_ ? second_ : Math.max(first, second_));
}

export type DateFormat =
    | "dd"
    | "mm"
    | "yyyy"
    | "dd.mm."
    | "dd.mm.yyyy"
    | "dd.mm.yyyy hh:mm"
    | "yyyy-mm-dd"
    | "yy-mm-dd_hh-mm-ss"
    | "yyyy-mm-dd hh:mm:ss"
    | "hh-mm-ss"
    | "hh:mm:ss"
    | "hh-mm"
    | "hh:mm"
    | "day_name"
    | "original";

export function format(
    value: Date | string,
    format: "original",
    options?: FormatOptions
): Date;
export function format(
    value: Date | string,
    format: DateFormat,
    options?: FormatOptions
): string;
export function format(
    value: Date | string,
    format?: DateFormat,
    options?: FormatOptions
): Date | Date[] | string {
    let result;
    let date;
    switch (typeof value) {
        case "string":
            switch (value) {
                case "now":
                    date = new Date();
                    break;
                case "month":
                    if (!options?.year) {
                        throw "missing year option";
                    }
                    if (!options?.month) {
                        throw "missing month option";
                    }
                    const monthDate = new Date(
                        options.year,
                        options.month - 1,
                        1
                    );
                    const monthCurrentDayCount = new Date(
                        monthDate.getFullYear(),
                        monthDate.getMonth() + 1,
                        0
                    ).getDate();
                    const resultArray = [];
                    let i = 1;
                    while (i <= monthCurrentDayCount) {
                        resultArray.push(
                            new Date(
                                monthDate.getFullYear(),
                                monthDate.getMonth(),
                                i
                            )
                        );
                        i++;
                    }
                    return resultArray;
                default:
                    date = new Date(value);
                    break;
            }
            break;
        case "object":
            date = new Date(value);
            break;
        default:
            throw `invalid input format ${typeof value}`;
    }
    if (isNaN(date.getTime())) {
        throw `invalid date ${value}`;
    }
    // extract the individual information as it reads in the time zone it is shown in
    const timezone = validateTimezone(options?.timezone) ?? config.app.timezone;
    const { year, day, hour, minute, second, month: monthNumeric } = getDateParts(date, timezone);
    let month = monthNumeric;

    switch (options?.output) {
        case "word":
            month = date.toLocaleString("default", {
                month: "short",
                timeZone: timezone
            });
            break;
    }

    switch (format) {
        case "dd":
            result = day;
            break;
        case "mm":
            result = month;
            break;
        case "yyyy":
            result = year;
            break;
        case "dd.mm.":
            result = `${day}.${month}.`;
            break;
        case "dd.mm.yyyy":
            result = `${day}.${month}.${year}`;
            break;
        case "dd.mm.yyyy hh:mm":
            result = `${day}.${month}.${year} ${hour}:${minute}`;
            break;
        case "yyyy-mm-dd":
            result = `${year}-${month}-${day}`;
            break;
        case "yy-mm-dd_hh-mm-ss":
            result = `${year}-${month}-${day}_${hour}-${minute}-${second}`;
            break;
        case "yyyy-mm-dd hh:mm:ss":
            result = `${year}-${month}-${day} ${hour}:${minute}:${second}`;
            break;
        case "hh-mm-ss":
            result = `${hour}-${minute}-${second}`;
            break;
        case "hh:mm:ss":
            result = `${hour}:${minute}:${second}`;
            break;
        case "hh-mm":
            result = `${hour}-${minute}`;
            break;
        case "hh:mm":
            result = `${hour}:${minute}`;
            break;
        case "day_name":
            const localeString = options?.locale ?? "de-DE";
            result = date.toLocaleDateString(localeString, {
                weekday: "long",
                timeZone: timezone
            });
            break;
        case "original":
            result = date;
            break;
        default:
            result = `${day}.${month}.${year}, ${hour}:${minute}:${second}`;
            break;
    }
    return result;
}
