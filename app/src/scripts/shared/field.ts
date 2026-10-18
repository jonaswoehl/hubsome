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
}
