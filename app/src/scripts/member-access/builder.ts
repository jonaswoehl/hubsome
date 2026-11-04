import type { MemberAccessAction, MemberAccessCondition, MemberAccessValue } from "@src/types/index.js";

/**
 * builders for member access rules - a way to write the tree of a rule, not code that runs: what they return is the
 * condition hubsome stores and evaluates. handed to extensions as `utility.memberAccess.builder`
 *
 * usage:
 *   const a = utility.memberAccess.builder;
 *   const collectionMember = a.or(a.field("collection", "owner").is(a.me), a.field("collection", "member").has(a.me));
 */
export const builder = {
    /** the member a request is made for */
    me: { me: true } as { me: true },
    always: true as MemberAccessCondition,
    never: false as MemberAccessCondition,
    and: (...condition: MemberAccessCondition[]): MemberAccessCondition => ({ and: condition }),
    or: (...condition: MemberAccessCondition[]): MemberAccessCondition => ({ or: condition }),
    not: (condition: MemberAccessCondition): MemberAccessCondition => ({ not: condition }),
    /** the rule of another action of the same resource */
    same: (action: MemberAccessAction): MemberAccessCondition => ({ ref: action }),
    /** the member is in a policy */
    inPolicy: (code: string): MemberAccessCondition => ({ policy: code }),
    /** the member is of a resource, e.g. "member" or a custom resource on the member template */
    meIs: (resource: string): MemberAccessCondition => ({ me_resource: resource }),
    /** an item of another resource that the member may read points here through the path */
    referencedBy: (resource: string, ...path: string[]): MemberAccessCondition => ({ referenced_by: { resource, path } }),
    /** a field, followed along relation fields */
    field: (...path: string[]) => ({
        is: (value: MemberAccessValue): MemberAccessCondition => ({ path, equals: value }),
        isNot: (value: MemberAccessValue): MemberAccessCondition => ({ path, not_equals: value }),
        has: (value: MemberAccessValue): MemberAccessCondition => ({ path, contains: value }),
        oneOf: (value: MemberAccessValue[]): MemberAccessCondition => ({ path, in: value })
    })
};

export type MemberAccessBuilder = typeof builder;