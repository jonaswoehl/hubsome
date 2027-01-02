import type { DatabaseTableDefinition } from "@types";

import { getColumnLength } from "@src/scripts/database/setup/utility.js";

/**
 * the values of the columns that hold `information` of the config.json of a theme or an extension. a config.json with
 * mistakes does not stop the boot (see `validateWith` of shared/config-schema.ts): what is missing or no text keeps its
 * current value, and a text that is longer than its column is cut
 */
export function getInformationColumn<Column extends string>(
    definition: Pick<DatabaseTableDefinition, "column">,
    column: readonly Column[],
    information: unknown,
    current: Record<Column, string>
): Record<Column, string> {
    const given = information as Record<string, unknown> | null | undefined;
    const result = {} as Record<Column, string>;
    for (const key of column) {
        const value = given?.[key];
        result[key] = typeof value === "string" ? value.slice(0, getColumnLength(definition, key)) : current[key];
    }
    return result;
}
