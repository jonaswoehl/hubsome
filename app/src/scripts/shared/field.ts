import { recordMetaProperty } from "../hook/utility/filter-internal-property.js";
const fieldDefault = [
    ...recordMetaProperty,
    "uuid",
    "code",
    "config",
    "data"
];

export function validate(name: string): void {
    if (!name) {
        throw "no identifier provided";
    }
    if (fieldDefault.includes(name)) {
        throw "identifier is reserved";
    }
    if (name.startsWith("_")) {
        throw "only internal fields may start with _"
    }
    if (/\s/gm.test(name)) {
        throw "field may not include whitespaces"
    }
}
