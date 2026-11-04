import type { MemberAccessMe } from "./evaluate.js";

/**
 * the code an extension adds to the member access of a resource - only ever stricter: it runs after the rules
 * allowed a write, may throw a status to turn it down (`utility.status(422, "<reason>", "<message>")`) and may
 * complete the data, but never opens anything. listed per resource in the backend, with the extension and what it checks
 */

export type MemberAccessValidatorWrite = (
    me: MemberAccessMe,
    /** the stored item - null on create */
    item: Record<string, unknown> | null,
    /** the data to store - on update the fields of the change only */
    data: Record<string, unknown>
) => Record<string, unknown> | void | Promise<Record<string, unknown> | void>;

export type MemberAccessValidator = {
    description: string;
    create?: MemberAccessValidatorWrite;
    update?: MemberAccessValidatorWrite;
    delete?: (me: MemberAccessMe, item: Record<string, unknown>) => void | Promise<void>;
};

const validatorRegistered = new Map<string, { extension_code: string; validator: MemberAccessValidator }[]>();

/**
 * 
 */
export function registerMemberAccessValidator(extensionCode: string, resource: string, validator: MemberAccessValidator): void {
    if (!validator.description) {
        throw `a validator of ${resource} needs a description - it is shown in the backend`;
    }
    const list = validatorRegistered.get(resource) ?? [];
    list.push({ extension_code: extensionCode, validator });
    validatorRegistered.set(resource, list);
}

/**
 * 
 */
export function clearMemberAccessValidator(): void {
    validatorRegistered.clear();
}

/**
 * 
 */
export function getMemberAccessValidator(resource: string): { extension_code: string; validator: MemberAccessValidator }[] {
    return validatorRegistered.get(resource) ?? [];
}

/** 
 * runs the validators of a write in order - each gets the data the one before returned 
 */
export async function runMemberAccessValidator(
    resource: string,
    action: "create" | "update",
    me: MemberAccessMe,
    item: Record<string, unknown> | null,
    data: Record<string, unknown>
): Promise<Record<string, unknown>> {
    let result = data;
    for (const { validator } of getMemberAccessValidator(resource)) {
        const write = validator[action];
        if (!write) {
            continue;
        }
        const completed = await write(me, item, result);
        if (completed && typeof completed === "object") {
            result = completed;
        }
    }
    return result;
}

/**
 * 
 */
export async function runMemberAccessValidatorDelete(resource: string, me: MemberAccessMe, item: Record<string, unknown>): Promise<void> {
    for (const { validator } of getMemberAccessValidator(resource)) {
        await validator.delete?.(me, item);
    }
}
