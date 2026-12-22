import type { SettingCoreBackup } from "@types";

import { format, parseLocal } from "@src/scripts/shared/date.js";
import * as config from "@src/config.js";

type Schedule = SettingCoreBackup["schedule"];

/** 
 * the day some days from a moment, as it is at the instance - at noon, so a change of the clock does not skip one #
 */
function getDay(from: Date, days: number, timezone: string): string {
    const today = format(from, "yyyy-mm-dd", { timezone });
    const date = new Date(`${today}T12:00:00Z`);
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
}

/** 
 * whether a backup is made on a day (`yyyy-mm-dd`) 
 */
function isDay(schedule: Schedule, day: string): boolean {
    const date = new Date(`${day}T12:00:00Z`);
    switch (schedule.interval) {
        case "weekly":
            // 1 is monday, as the setting counts
            return (date.getUTCDay() || 7) === schedule.weekday;
        case "monthly":
            return date.getUTCDate() === schedule.day;
        default:
            return true;
    }
}

function find(schedule: Schedule, now: Date, direction: 1 | -1, timezone: string): Date | null {
    for (let days = 0; days <= 62; days++) {
        const day = getDay(now, days * direction, timezone);
        if (!isDay(schedule, day)) {
            continue;
        }
        const moment = parseLocal(`${day}T${schedule.time}`, timezone);
        if (moment && (direction === 1 ? moment > now : moment <= now)) {
            return moment;
        }
    }
    return null;
}

/** 
 * the time the last backup was due - in the time zone of the instance 
 */
export function getLastDue(schedule: Schedule, now: Date = new Date(), timezone: string = config.app.timezone): Date | null {
    return find(schedule, now, -1, timezone);
}

/** 
 * the time the next backup is due 
 */
export function getNextDue(schedule: Schedule, now: Date = new Date(), timezone: string = config.app.timezone): Date | null {
    return find(schedule, now, 1, timezone);
}

/**
 * whether a backup is to be made now: one was due since the last run - also when the instance was down at that time. a
 * schedule that was just switched on waits for its next time (`since`)
 */
export function isDue(setting: SettingCoreBackup, now: Date = new Date(), timezone: string = config.app.timezone): boolean {
    if (!setting.active) {
        return false;
    }
    const due = getLastDue(setting.schedule, now, timezone);
    const last = Math.max(new Date(setting.last?.at ?? 0).getTime(), new Date(setting.since ?? 0).getTime());
    return !!due && due.getTime() > last;
}
