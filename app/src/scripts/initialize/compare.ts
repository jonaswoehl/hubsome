import type { InitializeAdapter, InitializeCompare, InitializeCompareLine, InitializeCompareRow, InitializePresentation, ResourceUUID } from "@src/types/index.js";

import * as state from "./state.js";
import { collapse, diffLines, toSplit } from "./diff.js";

/** a single line up to this length is shown as a value, not compared line by line */
const valueLength = 120;

/** how a value is shown when the adapter has no presentation of its own for the property */
export function presentValue(value: unknown): InitializePresentation {
    if (value === null || value === undefined || value === "") {
        return { type: "value", text: null };
    }
    if (typeof value === "boolean") {
        return { type: "value", text: value ? "On" : "Off", translate: true };
    }
    if (typeof value === "number") {
        return { type: "value", text: String(value) };
    }
    if (typeof value === "string") {
        return !value.includes("\n") && value.length <= valueLength
            ? { type: "value", text: value }
            : { type: "lines", line: value.split(/\r?\n/) };
    }
    if (Array.isArray(value)) {
        return { type: "lines", line: value.flatMap((item) => (typeof item === "string" ? [item] : JSON.stringify(item, null, 2).split("\n"))) };
    }
    return { type: "lines", line: JSON.stringify(value, null, 2).split("\n") };
}

function lines(presentation: InitializePresentation): string[] {
    if (presentation.type === "lines") {
        return presentation.line;
    }
    return presentation.text === null ? [] : [presentation.text];
}

/**
 * what an item holds now next to the version of the extension, for one of its properties - what "Take over" would
 * write, line by line where it is longer
 */
export function compare(adapter: InitializeAdapter, uuid: ResourceUUID, property: string): InitializeCompare {
    const record = state.get(adapter.resource, uuid);
    const current = adapter.snapshot(uuid);
    if (!record || !current) {
        throw `${adapter.resource} ${uuid} is not kept by an extension`;
    }
    if (!(property in record.delivered)) {
        throw `the property ${property} is not kept by an extension`;
    }
    const present = (value: unknown) => adapter.present?.(property, value) ?? presentValue(value);
    const left = present(current[property]);
    const right = present(record.delivered[property]);
    const result: InitializeCompare = {
        resource: adapter.resource,
        uuid,
        property,
        label: adapter.property[property] ?? property,
        source: record.source,
        update: property in record.seen && !state.equal(record.seen[property], record.delivered[property]),
        type: "value",
        current: null,
        delivered: null,
        translate: false,
        unified: [],
        split: [],
        added: 0,
        removed: 0
    };
    if (left.type === "value" && right.type === "value") {
        return { ...result, current: left.text, delivered: right.text, translate: !!(left.translate || right.translate) };
    }
    const line = diffLines(lines(left), lines(right));
    return {
        ...result,
        type: "lines",
        added: line.filter((item) => item.type === "added").length,
        removed: line.filter((item) => item.type === "removed").length,
        unified: collapse<InitializeCompareLine>(line, (count) => ({
            type: "skip",
            sign: "",
            text: "",
            count,
            number_current: null,
            number_delivered: null
        })),
        split: collapse<InitializeCompareRow>(toSplit(line), (count) => ({
            type: "skip",
            current: null,
            delivered: null,
            count
        }))
    };
}
