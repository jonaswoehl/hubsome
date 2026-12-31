/**
 * the member access rules (see docs/member-access.md): where the rules of a resource come from (member-access/rules.ts),
 * how a rule decides for an item and which items a member reads (member-access/evaluate.ts), and what a listener of an
 * extension under enforce may write (member-access/enforce.ts). run with `npm test` after a build (`node --test` on the
 * compiled files). the rules of an admin live in the database and are left out - those of an extension take their place
 */
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import assert from "node:assert/strict";

import type { Field, MemberAccess, SessionCache } from "@src/types/index.js";

import { builder as a } from "../scripts/member-access/builder.js";
import {
    clearMemberAccessExtension,
    getMemberAccess,
    isFieldAllowed,
    isMemberAccessOpenable,
    isMemberAccessWritable,
    registerMemberAccessExtension
} from "../scripts/member-access/rules.js";
import { createMemberAccessContext, evaluateAction, filterReadable, type MemberAccessMe } from "../scripts/member-access/evaluate.js";
import {
    checkCreate,
    checkDelete,
    checkUpdate,
    getChangedKeys,
    getEnforcedItems,
    getEnforcement,
    isExtensionEnforcing,
    runAsMember,
    runAsSystem,
    runAsSystemRecorded,
    runEnforced
} from "../scripts/member-access/enforce.js";
import { clearMemberAccessValidator, registerMemberAccessValidator } from "../scripts/member-access/validator.js";
import { applyMemberAccessToContext, clearMemberAccessContext } from "../scripts/member-access/context.js";
import { renameMemberAccessField, renameMemberAccessResource } from "../scripts/member-access/rename.js";
import { cache as cacheRef } from "../scripts/core/cache/core.js";
import { customResource, field, resetCache, seedCache } from "./support/cache.js";

const EXTENSION = "project_book";

const M1 = "11111111-1111-4111-8111-111111111111";
const M2 = "22222222-2222-4222-8222-222222222222";
const M3 = "33333333-3333-4333-8333-333333333333";
const C1 = "44444444-4444-4444-8444-444444444444";

const me1: MemberAccessMe = { resource: "member", uuid: M1 };
const me2: MemberAccessMe = { resource: "member", uuid: M2 };
const me3: MemberAccessMe = { resource: "member", uuid: M3 };

/** the collections of projects: M1 owns the first and shares it with M2, M3 owns the second alone */
const COL1 = "c0000000-0000-4000-8000-000000000001";
const COL2 = "c0000000-0000-4000-8000-000000000002";

/** public, private (of M3), shared (in the collection of M1) and a draft of M2 that is not published yet */
const R_PUBLIC = "r0000000-0000-4000-8000-000000000001";
const R_PRIVATE = "r0000000-0000-4000-8000-000000000002";
const R_SHARED = "r0000000-0000-4000-8000-000000000003";
const R_DRAFT = "r0000000-0000-4000-8000-000000000004";

const I1 = "i0000000-0000-4000-8000-000000000001";
const I2 = "i0000000-0000-4000-8000-000000000002";
const I3 = "i0000000-0000-4000-8000-000000000003";

/** the example of docs/member-access.md */
const collectionMember = a.or(
    a.field("collection", "owner").is(a.me),
    a.field("collection", "member").has(a.me)
);
const projectRule: MemberAccess = {
    read: a.or(a.field("public").is(true), collectionMember),
    create: collectionMember,
    update: a.same("create"),
    delete: a.field("collection", "owner").is(a.me),
    field: { internal_note: { read: false, create: false, update: false } }
};
const collectionRule: MemberAccess = {
    read: a.or(a.field("owner").is(a.me), a.field("member").has(a.me))
};
/** a material is read where a project the member reads uses it */
const materialRule: MemberAccess = {
    read: a.referencedBy("project", "material")
};

function project(uuid: string, data: Record<string, unknown>): Record<string, unknown> {
    return {
        uuid,
        title: uuid,
        public: false,
        internal_note: null,
        material: [],
        published: true,
        created_by: M3,
        ...data
    };
}

function seed(extra: Record<string, unknown> = {}): void {
    seedCache({
        resource: [customResource("project"), customResource("project_collection"), customResource("material"), customResource("customer", "member")],
        field: [
            field("project", "collection", "select", "project_collection"),
            field("project", "material", "multi_select", "material"),
            field("project", "public", "boolean"),
            field("project", "title"),
            field("project", "internal_note"),
            field("project_collection", "owner", "select", "member"),
            field("project_collection", "member", "multi_select", "member"),
            field("project_collection", "name"),
            field("material", "name")
        ],
        member: [
            { uuid: M1, first_name: "Ada", email: "ada@example.com", password: "hash-1" },
            { uuid: M2, first_name: "Bob", email: "bob@example.com", password: "hash-2" },
            { uuid: M3, first_name: "Cy", email: "cy@example.com", password: "hash-3" }
        ],
        customer: [{ uuid: C1, first_name: "Cu", password: "hash-c" }],
        project_collection: [
            { uuid: COL1, name: "Ada's", owner: M1, member: [{ uuid: M2 }], published: true, created_by: M1 },
            { uuid: COL2, name: "Cy's", owner: M3, member: [], published: true, created_by: M3 }
        ],
        project: [
            project(R_PUBLIC, { collection: COL2, public: true }),
            project(R_PRIVATE, { collection: COL2, material: [{ uuid: I2 }] }),
            project(R_SHARED, { collection: COL1, material: [{ uuid: I1 }], created_by: M1, internal_note: "secret sauce" }),
            project(R_DRAFT, { collection: COL1, published: false, created_by: M2 })
        ],
        material: [
            { uuid: I1, name: "salt", published: true },
            { uuid: I2, name: "saffron", published: true },
            { uuid: I3, name: "pepper", published: true }
        ],
        ...extra
    });
    registerMemberAccessExtension(EXTENSION, "project", projectRule, { custom: true });
    registerMemberAccessExtension(EXTENSION, "project_collection", collectionRule, { custom: true });
    registerMemberAccessExtension(EXTENSION, "material", materialRule, { custom: true });
}

function item(resource: string, uuid: string): Record<string, unknown> {
    const found = (seedCacheGet(resource) ?? []).find(entry => entry.uuid === uuid);
    assert.ok(found, `${resource} ${uuid} is in the cache`);
    return found;
}

function seedCacheGet(resource: string): Record<string, unknown>[] | null {
    return cacheRef.get(resource) ?? null;
}

function readable(resource: string, me: MemberAccessMe | null): string[] {
    return filterReadable(resource, seedCacheGet(resource) ?? [], createMemberAccessContext(me)).map(entry => String(entry.uuid));
}

/** whether an action is allowed, on a fresh context */
function can(resource: string, action: "read" | "create" | "update" | "delete", data: Record<string, unknown>, me: MemberAccessMe | null): boolean {
    return evaluateAction(resource, action, data, createMemberAccessContext(me));
}

function reset(): void {
    resetCache();
    clearMemberAccessExtension();
    clearMemberAccessValidator();
    clearMemberAccessContext();
}

beforeEach(() => reset());
afterEach(() => reset());

describe("builder", function () {
    it("writes the conditions as the data hubsome stores", function () {
        assert.deepEqual(a.me, { me: true });
        assert.equal(a.always, true);
        assert.equal(a.never, false);
        assert.deepEqual(a.and(true, false), { and: [true, false] });
        assert.deepEqual(a.or(true), { or: [true] });
        assert.deepEqual(a.not(true), { not: true });
        assert.deepEqual(a.same("read"), { ref: "read" });
        assert.deepEqual(a.inPolicy("vip"), { policy: "vip" });
        assert.deepEqual(a.meIs("customer"), { me_resource: "customer" });
        assert.deepEqual(a.referencedBy("project", "collection", "owner"), { referenced_by: { resource: "project", path: ["collection", "owner"] } });
        assert.deepEqual(a.field("collection", "owner").is(a.me), { path: ["collection", "owner"], equals: { me: true } });
        assert.deepEqual(a.field("public").isNot(false), { path: ["public"], not_equals: false });
        assert.deepEqual(a.field("member").has(a.me), { path: ["member"], contains: { me: true } });
        assert.deepEqual(a.field("title").oneOf(["a", null]), { path: ["title"], in: ["a", null] });
    });
});

describe("where the rules come from", function () {
    it("gives member and the resources on the member template themselves only, without their secrets", function () {
        seed();
        for (const resource of ["member", "customer"]) {
            const { rule, source } = getMemberAccess(resource);
            assert.equal(source, "hubsome");
            assert.deepEqual(rule?.read, { path: ["uuid"], equals: { me: true } });
            assert.equal(rule?.create, undefined);
            assert.equal(rule?.delete, undefined);
        }
        assert.deepEqual(readable("member", me1), [M1]);
        assert.deepEqual(readable("member", null), []);
        assert.deepEqual(readable("customer", { resource: "customer", uuid: C1 }), [C1]);
        // the same uuid on another resource is someone else
        assert.deepEqual(readable("customer", { resource: "member", uuid: C1 }), []);
    });

    it("opens the resources of hubsome with a visibility for reading, nothing else", function () {
        const { rule, source } = getMemberAccess("gender");
        assert.equal(source, "hubsome");
        assert.deepEqual(rule, { read: true });
    });

    it("keeps a resource that only allows rules closed until it has some", function () {
        assert.equal(isMemberAccessOpenable("tag"), true);
        assert.deepEqual(getMemberAccess("tag"), { rule: null, source: "none" });
        registerMemberAccessExtension(EXTENSION, "tag", { read: true });
        assert.equal(getMemberAccess("tag").source, "extension");
    });

    it("keeps a custom resource without rules closed", function () {
        seed();
        assert.deepEqual(getMemberAccess("unknown_custom"), { rule: null, source: "none" });
        seedCache({ resource: [customResource("note")] });
        assert.deepEqual(getMemberAccess("note"), { rule: null, source: "none" });
        assert.equal(can("note", "read", { uuid: "n1", published: true }, me1), false);
    });

    it("refuses rules on a resource that holds data of the system", function () {
        for (const resource of ["user", "token", "api", "setting", "webhook", "two_factor", "passkey", "session"]) {
            assert.equal(isMemberAccessOpenable(resource), false, resource);
            assert.throws(() => registerMemberAccessExtension(EXTENSION, resource, { read: true }), /can not open/, resource);
            assert.deepEqual(getMemberAccess(resource), { rule: null, source: "none" }, resource);
            assert.equal(can(resource, "read", { uuid: "x" }, me1), false, resource);
        }
    });

    it("refuses rules that are not of a shape hubsome knows", function () {
        assert.throws(() => registerMemberAccessExtension(EXTENSION, "gender", { read: "yes" } as never));
        assert.throws(() => registerMemberAccessExtension(EXTENSION, "gender", { reed: true } as never));
        assert.throws(() => registerMemberAccessExtension(EXTENSION, "gender", { read: { or: [] } } as never));
        assert.throws(() => registerMemberAccessExtension(EXTENSION, "gender", { read: { path: ["Owner"], equals: 1 } } as never));
        assert.throws(() => registerMemberAccessExtension(EXTENSION, "gender", { read: { path: ["owner"], equals: { me: true, x: 1 } } } as never));
        assert.throws(() => registerMemberAccessExtension(EXTENSION, "gender", { read: { ref: "update" }, update: { ref: "read" } }));
        assert.throws(() => registerMemberAccessExtension(EXTENSION, "gender", { field: { name: { read: "no" } } } as never));
        assert.equal(getMemberAccess("gender").source, "hubsome");
    });

    it("closes a resource on purpose with false, and lets the later extension win", function (t) {
        const warn = t.mock.method(console, "warn", () => {});
        seed();
        registerMemberAccessExtension("other", "project", false, { custom: true });
        assert.equal(warn.mock.callCount(), 1);
        assert.deepEqual(getMemberAccess("project"), { rule: null, source: "extension" });
        assert.deepEqual(readable("project", me1), []);
    });

    it("takes the rules of the extensions away when they are cleared", function () {
        seed();
        assert.equal(getMemberAccess("project").source, "extension");
        clearMemberAccessExtension();
        assert.equal(getMemberAccess("project").source, "none");
    });
});

describe("the new id of a field", function () {
    beforeEach(() => seed());

    it("is taken over in the settings of the field and in every path through it", function () {
        const hidden = renameMemberAccessField("project", projectRule, "project", "internal_note", "remark");
        assert.deepEqual(hidden.field, { remark: { read: false, create: false, update: false } });
        const renamed = renameMemberAccessField("project", projectRule, "project", "collection", "book");
        assert.deepEqual(renamed.delete, a.field("book", "owner").is(a.me));
        assert.deepEqual(renamed.update, projectRule.update);
        assert.deepEqual(renameMemberAccessField("project", projectRule, "project_collection", "owner", "editor").delete, a.field("collection", "editor").is(a.me));
        assert.deepEqual(renameMemberAccessField("material", materialRule, "project", "material", "part").read, a.referencedBy("project", "part"));
    });

    it("leaves rules alone that do not name it, and a field of the same id on another resource", function () {
        assert.equal(renameMemberAccessField("project", projectRule, "project", "title", "name"), projectRule);
        assert.equal(renameMemberAccessField("collection", collectionRule, "project", "owner", "editor"), collectionRule);
        assert.equal(renameMemberAccessField("project", false, "project", "title", "name"), false);
    });
});

describe("the new code of a resource", function () {
    it("is taken over wherever the rules name it, within and, or and not", function () {
        const rule: MemberAccess = { read: { or: [{ me_resource: "member" }, { not: { referenced_by: { resource: "member", path: ["owner"] } } }] } };
        assert.deepEqual(renameMemberAccessResource(rule, "member", "customer").read, { or: [{ me_resource: "customer" }, { not: { referenced_by: { resource: "customer", path: ["owner"] } } }] });
    });

    it("leaves rules alone that do not name it", function () {
        const rule: MemberAccess = { read: { and: [true, { me_resource: "member" }] } };
        assert.equal(renameMemberAccessResource(rule, "author", "writer"), rule);
        assert.equal(renameMemberAccessResource(false, "member", "customer"), false);
    });
});

describe("which fields a member reads and writes", function () {
    const rule: MemberAccess = { read: true, field: { note: { read: false }, title: { update: false } }, field_default: {} };

    it("allows no field without a rule", function () {
        assert.equal(isFieldAllowed("project", null, "title", "read"), false);
        assert.equal(isFieldAllowed("project", null, "title", "update"), false);
    });

    it("never opens password and data of a member, whatever the rule says", function () {
        seed();
        const open: MemberAccess = { read: true, field: { password: { read: true, update: true }, data: { read: true, update: true } }, field_default: { read: true, update: true } };
        for (const resource of ["member", "customer"]) {
            for (const kind of ["read", "create", "update"] as const) {
                assert.equal(isFieldAllowed(resource, open, "password", kind), false);
                assert.equal(isFieldAllowed(resource, open, "data", kind), false);
            }
        }
        // only for an account: a field `data` of a project is a field like any other
        assert.equal(isFieldAllowed("project", open, "data", "read"), true);
    });

    it("lets a member read every field but those a rule closes", function () {
        seed();
        assert.equal(isFieldAllowed("project", rule, "title", "read"), true);
        assert.equal(isFieldAllowed("project", rule, "note", "read"), false);
        // the html of an editor field is read as the field, its css and js as the html
        const html = { read: true, field: { text_html: { read: false }, note: { read: false }, note_js: { read: true } } };
        assert.deepEqual(["text_css", "text_js", "note_css", "note_js", "other_css"].map(field => isFieldAllowed("project", html, field, "read")), [false, false, false, true, true]);
        assert.deepEqual(["note_html", "text", "other_html"].map(field => isFieldAllowed("project", html, field, "read")), [false, true, true]);
        const htmlOnly = { read: true, field: { note: { read: false }, note_html: { read: true } } };
        assert.deepEqual(["note", "note_html", "note_css", "note_js"].map(field => isFieldAllowed("project", htmlOnly, field, "read")), [false, true, true, true]);
        assert.equal(isFieldAllowed("project", { read: true, field_default: { read: false }, field: { title: { read: true } } }, "other", "read"), false);
        assert.equal(isFieldAllowed("project", { read: true, field_default: { read: false }, field: { title: { read: true } } }, "title", "read"), true);
    });

    it("lets a member write the fields of a custom resource unless a rule closes them", function () {
        seed();
        assert.equal(isFieldAllowed("project", rule, "note", "create"), true);
        assert.equal(isFieldAllowed("project", rule, "title", "create"), true);
        assert.equal(isFieldAllowed("project", rule, "title", "update"), false);
        assert.equal(isFieldAllowed("project", { read: true, field_default: { update: false } }, "note", "update"), false);
    });

    it("lets a member write a resource of hubsome only in the fields a rule names", function () {
        const article: MemberAccess = { read: true, create: true, field: { name: { create: true, update: true } }, field_default: {} };
        assert.equal(isFieldAllowed("article", article, "name", "create"), true);
        assert.equal(isFieldAllowed("article", article, "price", "create"), false);
        assert.equal(isFieldAllowed("article", article, "stock", "update"), false);
        assert.equal(isFieldAllowed("article", article, "price", "read"), true);
    });

    it("refuses published unless a rule names it - field_default does not open it", function () {
        seed();
        const open: MemberAccess = { read: true, field_default: { create: true, update: true } };
        for (const resource of ["project", "article", "page"]) {
            assert.equal(isFieldAllowed(resource, open, "published", "create"), false, resource);
            assert.equal(isFieldAllowed(resource, open, "published", "update"), false, resource);
            assert.equal(isFieldAllowed(resource, open, "published", "read"), true, resource);
        }
        const named: MemberAccess = { read: true, field: { published: { update: true } } };
        assert.equal(isFieldAllowed("project", named, "published", "update"), true);
        assert.equal(isFieldAllowed("project", named, "published", "create"), false);
    });

    it("keeps the profile of a member writable, the rest of it not", function () {
        seed();
        const { rule: member } = getMemberAccess("member");
        for (const code of ["first_name", "last_name", "gender_uuid"]) {
            assert.equal(isFieldAllowed("member", member, code, "update"), true, code);
            assert.equal(isFieldAllowed("member", member, code, "create"), false, code);
        }
        for (const code of ["email", "active", "business_uuid", "membership_uuid"]) {
            assert.equal(isFieldAllowed("member", member, code, "update"), false, code);
        }
        assert.equal(isFieldAllowed("member", member, "email", "read"), true);
    });
});

describe("what the hooks may write for a member", function () {
    it("writes custom resources fully, accounts only by update", function () {
        seed();
        for (const action of ["create", "update", "delete"] as const) {
            assert.equal(isMemberAccessWritable("project", action), true);
        }
        assert.equal(isMemberAccessWritable("member", "update"), true);
        assert.equal(isMemberAccessWritable("member", "create"), false);
        assert.equal(isMemberAccessWritable("member", "delete"), false);
        assert.equal(isMemberAccessWritable("customer", "create"), false);
        assert.equal(isMemberAccessWritable("customer", "delete"), false);
    });

    it("writes a resource of hubsome as far as the api offers it, never the administration", function () {
        assert.equal(isMemberAccessWritable("article", "create"), true);
        assert.equal(isMemberAccessWritable("tag", "delete"), true);
        assert.equal(isMemberAccessWritable("order", "create"), false);
        assert.equal(isMemberAccessWritable("file", "update"), false);
        for (const resource of ["user", "role", "api", "payment_method", "setting", "webhook", "template", "navigation"]) {
            assert.equal(isMemberAccessWritable(resource, "update"), false, resource);
        }
    });
});

describe("evaluateAction and filterReadable", function () {
    it("reads what is public, what is in a collection of the member and their own drafts", function () {
        seed();
        assert.deepEqual(readable("project", me1), [R_PUBLIC, R_SHARED]);
        assert.deepEqual(readable("project", me2), [R_PUBLIC, R_SHARED, R_DRAFT]);
        assert.deepEqual(readable("project", me3), [R_PUBLIC, R_PRIVATE]);
    });

    it("gives a guest only what holds for everybody", function () {
        seed();
        assert.deepEqual(readable("project", null), [R_PUBLIC]);
        assert.deepEqual(readable("project_collection", null), []);
    });

    it("leaves an item out that is not published, but for its author", function () {
        seed();
        // M1 owns the collection, but the draft is M2's
        assert.equal(can("project", "read", item("project", R_DRAFT), me1), false);
        assert.equal(can("project", "update", item("project", R_DRAFT), me1), false);
        assert.equal(can("project", "read", item("project", R_DRAFT), me2), true);
        assert.equal(can("project", "read", { ...item("project", R_PUBLIC), published: false }, null), false);
        assert.equal(can("project", "read", { ...item("project", R_PUBLIC), published: 1 }, null), true);
        assert.equal(can("project", "read", { ...item("project", R_PUBLIC), published: "true" }, null), false);
    });

    it("lets the rule alone decide on an item to create", function () {
        seed();
        const data = { collection: COL1, published: false, title: "new" };
        assert.equal(can("project", "create", data, me2), true);
        assert.equal(can("project", "create", data, me3), false);
        assert.equal(can("project", "create", data, null), false);
    });

    it("refuses an action without a condition", function () {
        seed();
        registerMemberAccessExtension(EXTENSION, "project", { read: true }, { custom: true });
        assert.equal(can("project", "read", item("project", R_PUBLIC), me1), true);
        for (const action of ["create", "update", "delete"] as const) {
            assert.equal(can("project", action, item("project", R_PUBLIC), me1), false, action);
        }
    });

    it("follows a relation the cache resolved to an object as well as a uuid", function () {
        seed();
        const resolved = { ...item("project", R_SHARED), collection: { uuid: COL1, owner: { uuid: M1 }, member: [{ uuid: M2 }] } };
        assert.equal(can("project", "update", resolved, me1), true);
        assert.equal(can("project", "update", resolved, me2), true);
        assert.equal(can("project", "update", resolved, me3), false);
        // a uuid the cache does not know leads nowhere
        assert.equal(can("project", "update", { ...item("project", R_SHARED), collection: "c0000000-0000-4000-8000-00000000dead" }, me1), false);
        assert.equal(can("project", "update", { ...item("project", R_SHARED), collection: null }, me1), false);
    });

    it("matches me in a relation only on the resource of the member", function () {
        seed();
        // a customer with the uuid of the owner is no member
        const customer: MemberAccessMe = { resource: "customer", uuid: M1 };
        assert.equal(can("project", "update", item("project", R_SHARED), customer), false);
        // a plain column holds no resource - the uuid alone counts
        registerMemberAccessExtension(EXTENSION, "project", { read: a.field("created_by").is(a.me) }, { custom: true });
        assert.equal(can("project", "read", item("project", R_SHARED), customer), true);
        assert.equal(can("project", "read", item("project", R_SHARED), null), false);
    });

    it("never matches me for a guest, so isNot holds for one", function () {
        seed();
        registerMemberAccessExtension(EXTENSION, "project", {
            read: true,
            update: a.field("created_by").is(a.me),
            delete: a.field("created_by").isNot(a.me)
        }, { custom: true });
        assert.equal(can("project", "update", item("project", R_PUBLIC), null), false);
        assert.equal(can("project", "delete", item("project", R_PUBLIC), null), true);
        assert.equal(can("project", "delete", item("project", R_PUBLIC), me3), false);
    });

    it("compares values with equals, not_equals, in and contains", function () {
        seed();
        const data = item("project", R_PUBLIC);
        const check = (condition: NonNullable<MemberAccess["read"]>) => {
            registerMemberAccessExtension(EXTENSION, "project", { read: true, update: condition }, { custom: true });
            return can("project", "update", data, me1);
        };
        assert.equal(check(a.field("title").is(R_PUBLIC)), true);
        assert.equal(check(a.field("title").is("other")), false);
        assert.equal(check(a.field("title").oneOf(["x", R_PUBLIC])), true);
        assert.equal(check(a.field("title").oneOf(["x", "y"])), false);
        assert.equal(check(a.field("public").isNot(false)), true);
        // a missing value equals null
        assert.equal(check(a.field("internal_note").is(null)), true);
        assert.equal(check(a.field("internal_note").isNot(null)), false);
        // a boolean is no string
        assert.equal(check(a.field("public").is("true")), false);
        assert.equal(check(a.field("material").has(I1)), false);
        assert.equal(check(a.and(true, a.not(false))), true);
        assert.equal(check(a.and(true, false)), false);
        assert.equal(check(a.or(false, a.never)), false);
    });

    it("holds contains on a relation to many, also on the way through one", function () {
        seed();
        registerMemberAccessExtension(EXTENSION, "project", { read: true, update: a.field("material").has(I1), delete: a.field("collection", "member").has(a.me) }, { custom: true });
        assert.equal(can("project", "update", item("project", R_SHARED), me1), true);
        assert.equal(can("project", "update", item("project", R_PRIVATE), me1), false);
        assert.equal(can("project", "delete", item("project", R_SHARED), me2), true);
        assert.equal(can("project", "delete", item("project", R_SHARED), me1), false);
    });

    it("decides by the type of the member", function () {
        seed();
        registerMemberAccessExtension(EXTENSION, "project", { read: a.meIs("customer") }, { custom: true });
        assert.equal(can("project", "read", item("project", R_PUBLIC), { resource: "customer", uuid: C1 }), true);
        assert.equal(can("project", "read", item("project", R_PUBLIC), me1), false);
        assert.equal(can("project", "read", item("project", R_PUBLIC), null), false);
    });

    it("lets a member in through an active policy only", function () {
        const policy = (active: boolean) => ({ uuid: "p1", code: "vip", active, inverse: null, item: { member: [{ uuid: M1 }], business: [], membership: [] } });
        seed({ policy: [policy(true)] });
        registerMemberAccessExtension(EXTENSION, "project", { read: a.inPolicy("vip") }, { custom: true });
        assert.equal(can("project", "read", item("project", R_PUBLIC), me1), true);
        assert.equal(can("project", "read", item("project", R_PUBLIC), me2), false);
        assert.equal(can("project", "read", item("project", R_PUBLIC), null), false);
        // a member that is not in the cache is nobody
        assert.equal(can("project", "read", item("project", R_PUBLIC), { resource: "member", uuid: "gone" }), false);
        seedCache({ policy: [policy(false)] });
        assert.equal(can("project", "read", item("project", R_PUBLIC), me1), false);
    });

    it("reads an item that a readable item of another resource points at", function () {
        seed();
        assert.deepEqual(readable("material", me1), [I1]);
        assert.deepEqual(readable("material", me3), [I2]);
        assert.deepEqual(readable("material", null), []);
    });

    it("ends a loop of rules instead of running forever", function () {
        seed({
            resource: [customResource("loop_a"), customResource("loop_b")],
            field: [field("loop_a", "b", "select", "loop_b"), field("loop_b", "a", "select", "loop_a")],
            loop_a: [{ uuid: "a1", b: "b1", published: true }],
            loop_b: [{ uuid: "b1", a: "a1", published: true }]
        });
        registerMemberAccessExtension(EXTENSION, "loop_a", { read: a.referencedBy("loop_b", "a") }, { custom: true });
        registerMemberAccessExtension(EXTENSION, "loop_b", { read: a.referencedBy("loop_a", "b") }, { custom: true });
        assert.deepEqual(readable("loop_a", me1), []);
        assert.deepEqual(readable("loop_b", me1), []);
    });

    it("keeps a resource closed whose rules have a broken path", function (t) {
        const warn = t.mock.method(console, "warn", () => {});
        seed();
        const broken: MemberAccess[] = [
            { read: true, update: a.field("missing").is(true) },
            // not a relation, the path can not go on
            { read: true, update: a.field("title", "owner").is(a.me) },
            // contains on a relation to one
            { read: true, update: a.field("collection").has(COL1) },
            // never the id, never the secrets of a member
            { read: true, update: a.field("id").is(1) },
            { read: true, update: a.field("collection", "owner", "password").is("hash-1") },
            { read: true, update: a.inPolicy("no_such_policy") },
            { read: true, update: a.referencedBy("no_such_resource", "x") }
        ];
        for (const rule of broken) {
            registerMemberAccessExtension(EXTENSION, "project", rule, { custom: true });
            assert.equal(can("project", "read", item("project", R_PUBLIC), me1), false, JSON.stringify(rule));
            assert.equal(can("project", "update", item("project", R_PUBLIC), me1), false, JSON.stringify(rule));
        }
        assert.ok(warn.mock.callCount() >= broken.length);
    });

    it("ends a path at a column of the resource", function () {
        seed();
        registerMemberAccessExtension(EXTENSION, "project", { read: a.field("collection", "created_by").is(a.me) }, { custom: true });
        assert.equal(can("project", "read", item("project", R_SHARED), me1), true);
        assert.equal(can("project", "read", item("project", R_SHARED), me2), false);
    });

    it("never shows more of a resource of hubsome than its visibility allows", function () {
        seed({
            global: [{ uuid: "g1", code: "plain", encrypt: false }, { uuid: "g2", code: "secret", encrypt: true }],
            gender: [{ uuid: "x1" }, { uuid: "x2" }]
        });
        assert.deepEqual(readable("gender", null), ["x1", "x2"]);
        assert.deepEqual(readable("global", null), ["g1"]);
        registerMemberAccessExtension(EXTENSION, "global", { read: true });
        assert.deepEqual(readable("global", me1), ["g1"]);
        // a rule only narrows it
        registerMemberAccessExtension(EXTENSION, "gender", { read: a.field("uuid").is("x2") });
        assert.deepEqual(readable("gender", null), ["x2"]);
    });

    it("shows a page to the members its policy lets in only", function () {
        const policy = { uuid: "p1", code: "vip", active: true, inverse: null, item: { member: [{ uuid: M1 }], business: [], membership: [] } };
        seed({
            page: [
                { uuid: "open", published: true, policy: [] },
                { uuid: "vip", published: true, policy: [policy] },
                { uuid: "draft", published: false, policy: [] },
                { uuid: "mine", published: false, policy: [], created_by: M2 }
            ]
        });
        assert.deepEqual(readable("page", me1), ["open", "vip"]);
        assert.deepEqual(readable("page", me2), ["open", "mine"]);
        assert.deepEqual(readable("page", null), ["open"]);
        registerMemberAccessExtension(EXTENSION, "page", { read: true });
        assert.deepEqual(readable("page", me2), ["open", "mine"]);
    });

    it("reads a resource of hubsome that allows rules in its published items only", function () {
        seed({ tag: [{ uuid: "t1", published: true }, { uuid: "t2", published: false }, { uuid: "t3", published: false, created_by: M1 }] });
        assert.deepEqual(readable("tag", me1), []);
        registerMemberAccessExtension(EXTENSION, "tag", { read: true });
        assert.deepEqual(readable("tag", me1), ["t1", "t3"]);
        assert.deepEqual(readable("tag", null), ["t1"]);
    });
});

describe("getChangedKeys", function () {
    it("names the keys whose value differs from the item", function () {
        seed();
        const current = item("project", R_SHARED);
        assert.deepEqual(getChangedKeys("project", current, { title: R_SHARED, public: false, internal_note: "secret sauce" }), []);
        assert.deepEqual(getChangedKeys("project", current, { title: "new", public: true }), ["title", "public"]);
        assert.deepEqual(getChangedKeys("project", current, { unknown: "x" }), ["unknown"]);
    });

    it("compares a relation by its uuids, in any order and shape", function () {
        seed();
        const current = { ...item("project", R_SHARED), collection: { uuid: COL1, name: "Ada's" }, material: [{ uuid: I1, field_data: {} }, { uuid: I2 }] };
        assert.deepEqual(getChangedKeys("project", current, { collection: COL1, material: [I2, I1] }), []);
        assert.deepEqual(getChangedKeys("project", current, { collection: COL2 }), ["collection"]);
        assert.deepEqual(getChangedKeys("project", current, { material: [{ uuid: I1 }] }), ["material"]);
        assert.deepEqual(getChangedKeys("project", current, { material: [I1, I2, I3] }), ["material"]);
    });

    it("treats null, undefined and an empty string alike", function () {
        seed();
        const current = { uuid: "x", title: null, internal_note: "", collection: null, material: [] };
        assert.deepEqual(getChangedKeys("project", current, { title: "", internal_note: null, collection: "", material: null, missing: undefined }), []);
    });

    it("takes a date sent back as it was read as unchanged", function () {
        seed();
        const created = new Date("2026-01-02T03:04:05.000Z");
        const current = { ...item("project", R_SHARED), created_at: created };
        // what the member api hands out (json) and the app sends back as it is
        const sentBack = JSON.parse(JSON.stringify({ created_at: created })) as Record<string, unknown>;
        assert.deepEqual(getChangedKeys("project", current, sentBack), []);
    });
});

describe("checkCreate", function () {
    it("refuses a resource without rules", async function () {
        seed({ resource: [customResource("note")] });
        await assert.rejects(checkCreate("note", { title: "x" }, me1), { code: 403, reason: "no_rule" });
        await assert.rejects(checkCreate("user", { email: "x@example.com" }, me1), { code: 403, reason: "no_rule" });
    });

    it("refuses to create a member or an account of the member template", async function () {
        seed();
        registerMemberAccessExtension(EXTENSION, "customer", { read: true, create: true });
        await assert.rejects(checkCreate("member", { first_name: "Eve" }, me1), { code: 403, reason: "not_creatable" });
        await assert.rejects(checkCreate("customer", { first_name: "Eve" }, me1), { code: 403, reason: "not_creatable" });
    });

    it("creates where the rule allows and hands the data on", async function () {
        seed();
        const data = { title: "Website", collection: COL1, material: [I1] };
        assert.deepEqual(await checkCreate("project", data, me2), data);
    });

    it("refuses where the rule does not allow", async function () {
        seed();
        await assert.rejects(checkCreate("project", { title: "Website", collection: COL2 }, me1), { code: 403, reason: "not_allowed" });
        await assert.rejects(checkCreate("project", { title: "Website" }, me1), { code: 403, reason: "not_allowed" });
    });

    it("refuses a field the member may not write", async function () {
        seed();
        await assert.rejects(checkCreate("project", { title: "Website", collection: COL1, internal_note: "x" }, me1), { code: 403, reason: "field_not_writable" });
        // sent empty, it writes nothing
        assert.ok(await checkCreate("project", { title: "Website", collection: COL1, internal_note: null }, me1));
    });

    it("refuses a relation to an item the member can not read or that does not exist", async function () {
        seed();
        // I2 is used by a private project of M3 only
        await assert.rejects(checkCreate("project", { title: "Website", collection: COL1, material: [I1, I2] }, me1), { code: 403, reason: "reference_not_visible" });
        await assert.rejects(checkCreate("project", { title: "Website", collection: COL1, material: ["i-gone"] }, me1), { code: 403, reason: "reference_not_visible" });
    });

    it("refuses a relation in a field the rule does not look at", async function () {
        seed();
        seedCache({ field: [...(cacheRef.get("field") as unknown[]), field("project", "related", "select", "project_collection")] });
        await assert.rejects(checkCreate("project", { title: "Website", collection: COL1, related: COL2 }, me1), { code: 403, reason: "reference_not_visible" });
        assert.ok(await checkCreate("project", { title: "Website", collection: COL1, related: COL1 }, me1));
    });

    it("runs the validators in order, each on the data the one before returned", async function () {
        seed();
        const seen: unknown[] = [];
        registerMemberAccessValidator(EXTENSION, "project", {
            description: "adds a slug",
            create: (_me, current, data) => {
                seen.push(current);
                return { ...data, slug: String(data.title).toLowerCase() };
            }
        });
        registerMemberAccessValidator(EXTENSION, "project", {
            description: "sees the slug",
            create: (me, _current, data) => {
                seen.push(data.slug, me.uuid);
            }
        });
        assert.deepEqual(await checkCreate("project", { title: "Website", collection: COL1 }, me1), { title: "Website", collection: COL1, slug: "website" });
        assert.deepEqual(seen, [null, "website", M1]);
    });

    it("lets a validator refuse a write, never open one", async function () {
        seed();
        let called = false;
        registerMemberAccessValidator(EXTENSION, "project", {
            description: "no website",
            create: (_me, _current, data) => {
                called = true;
                if (data.title === "Website") {
                    throw { code: 422, reason: "no_website" };
                }
            }
        });
        await assert.rejects(checkCreate("project", { title: "Website", collection: COL1 }, me1), { reason: "no_website" });
        called = false;
        await assert.rejects(checkCreate("project", { title: "Stew", collection: COL2 }, me1), { reason: "not_allowed" });
        assert.equal(called, false);
    });

    it("refuses an item in the name of another member", async function () {
        seed();
        await assert.rejects(checkCreate("project", { title: "Website", collection: COL1, created_by: M2 }, me1), { code: 403 });
    });
});

describe("checkUpdate", function () {
    it("answers not found for an item the member can not read - or that is not there", async function () {
        seed();
        await assert.rejects(checkUpdate("project", R_PRIVATE, { title: "x" }, me1), { code: 404, reason: "not_found" });
        await assert.rejects(checkUpdate("project", R_DRAFT, { title: "x" }, me1), { code: 404, reason: "not_found" });
        await assert.rejects(checkUpdate("project", "gone", { title: "x" }, me1), { code: 404, reason: "not_found" });
    });

    it("refuses an item the member reads but may not change", async function () {
        seed();
        await assert.rejects(checkUpdate("project", R_PUBLIC, { title: "x" }, me1), { code: 403, reason: "not_allowed" });
    });

    it("changes an item where the rule allows and keeps every field sent", async function () {
        seed();
        const data = { uuid: R_SHARED, title: "Better", collection: COL1, internal_note: "secret sauce", public: false };
        assert.deepEqual(await checkUpdate("project", R_SHARED, data, me2), data);
    });

    it("checks only what changes - a field the member can not write may be sent as it is", async function () {
        seed();
        assert.ok(await checkUpdate("project", R_SHARED, { title: "Better", internal_note: "secret sauce" }, me1));
        await assert.rejects(checkUpdate("project", R_SHARED, { internal_note: "leaked" }, me1), { code: 403, reason: "field_not_writable" });
        await assert.rejects(checkUpdate("project", R_SHARED, { internal_note: null }, me1), { code: 403, reason: "field_not_writable" });
    });

    it("refuses to move an item to where the member could not change it", async function () {
        seed();
        await assert.rejects(checkUpdate("project", R_SHARED, { collection: COL2 }, me2), { code: 403, reason: "not_allowed" });
        await assert.rejects(checkUpdate("project", R_SHARED, { collection: null }, me1), { code: 403, reason: "not_allowed" });
    });

    it("refuses a set-once field after it was created", async function () {
        seed();
        registerMemberAccessExtension(EXTENSION, "project", { ...projectRule, field: { collection: { create: true, update: false } } }, { custom: true });
        seedCache({ project_collection: [...(cacheRef.get("project_collection") as unknown[]), { uuid: "c3", owner: M1, member: [], published: true }] });
        await assert.rejects(checkUpdate("project", R_SHARED, { collection: "c3" }, me1), { code: 403, reason: "field_not_writable" });
        assert.ok(await checkUpdate("project", R_SHARED, { collection: COL1, title: "x" }, me1));
    });

    it("refuses a new relation to an unreadable item, keeps one that was there", async function () {
        seed();
        // M1 does not read I2, but the stored project of M3 points at it already
        seedCache({ field: [...(cacheRef.get("field") as unknown[]), field("project", "related", "multi_select", "project_collection")] });
        await assert.rejects(checkUpdate("project", R_SHARED, { material: [I1, I2] }, me1), { code: 403, reason: "reference_not_visible" });
        // the project pointed at the collection of M3 before M1 got to change it
        item("project", R_SHARED).related = [COL2];
        assert.ok(await checkUpdate("project", R_SHARED, { related: [COL2], title: "x" }, me1));
        assert.ok(await checkUpdate("project", R_SHARED, { related: [COL1, COL2] }, me1));
    });

    it("hands the validators only what changes", async function () {
        seed();
        const seen: unknown[] = [];
        registerMemberAccessValidator(EXTENSION, "project", {
            description: "records",
            update: (_me, current, data) => {
                seen.push(current?.uuid, data);
                return { ...data, title: "Checked" };
            }
        });
        const result = await checkUpdate("project", R_SHARED, { uuid: R_SHARED, title: "New", public: false, collection: COL1 }, me1);
        assert.deepEqual(seen, [R_SHARED, { title: "New" }]);
        assert.deepEqual(result, { uuid: R_SHARED, title: "Checked", public: false, collection: COL1 });
    });

    it("lets a member change their profile, nothing else of their account", async function () {
        seed();
        assert.ok(await checkUpdate("member", M1, { first_name: "Ada L." }, me1));
        await assert.rejects(checkUpdate("member", M2, { first_name: "x" }, me1), { code: 404 });
    });

    it("refuses to unpublish an item of someone else", async function () {
        seed();
        // M2 may change the projects of the collection of M1 - the item as it would be is not visible to them
        await assert.rejects(checkUpdate("project", R_SHARED, { published: false }, me2), { code: 403 });
    });

    it("refuses to publish or unpublish an own item unless a rule names published", async function () {
        seed();
        // M2 publishes their draft, M1 takes their project offline - neither rule names published
        await assert.rejects(checkUpdate("project", R_DRAFT, { published: true }, me2), { code: 403, reason: "field_not_writable" });
        await assert.rejects(checkUpdate("project", R_SHARED, { published: false }, me1), { code: 403, reason: "field_not_writable" });
    });
});

describe("checkDelete", function () {
    it("deletes where the rule allows", async function () {
        seed();
        await checkDelete("project", R_SHARED, me1);
    });

    it("refuses who may read but not delete", async function () {
        seed();
        await assert.rejects(checkDelete("project", R_SHARED, me2), { code: 403, reason: "not_allowed" });
        await assert.rejects(checkDelete("project", R_PUBLIC, me1), { code: 403, reason: "not_allowed" });
    });

    it("answers not found for what the member can not read", async function () {
        seed();
        await assert.rejects(checkDelete("project", R_PRIVATE, me1), { code: 404, reason: "not_found" });
        await assert.rejects(checkDelete("project", "gone", me1), { code: 404, reason: "not_found" });
    });

    it("never deletes an account or a resource without rules", async function () {
        seed();
        await assert.rejects(checkDelete("member", M1, me1), { code: 403, reason: "not_deletable" });
        await assert.rejects(checkDelete("user", "u1", me1), { code: 403, reason: "no_rule" });
    });

    it("runs the validators of a delete", async function () {
        seed();
        registerMemberAccessValidator(EXTENSION, "project", {
            description: "keeps shared projects",
            delete: (_me, current) => {
                if (current.uuid === R_SHARED) {
                    throw { code: 422, reason: "in_use" };
                }
            }
        });
        await assert.rejects(checkDelete("project", R_SHARED, me1), { reason: "in_use" });
    });
});

describe("listeners under enforce", function () {
    it("runs as nobody outside a listener, as the member inside and as the system in a system call", async function () {
        assert.equal(getEnforcement(), null);
        await runAsMember(me1, EXTENSION, async () => {
            assert.deepEqual(getEnforcement(), { me: me1, extension_code: EXTENSION });
            await Promise.resolve();
            assert.deepEqual(getEnforcement()?.me, me1);
            runAsSystem(() => assert.equal(getEnforcement(), null));
            await runAsSystemRecorded(async () => assert.equal(getEnforcement(), null));
            assert.deepEqual(getEnforcement()?.me, me1);
        });
        runAsMember(null, EXTENSION, () => assert.deepEqual(getEnforcement(), { me: null, extension_code: EXTENSION }));
        assert.equal(getEnforcement(), null);
    });

    it("keeps two listeners apart", async function () {
        const seen: (string | undefined)[] = [];
        await Promise.all([
            runAsMember(me1, EXTENSION, async () => {
                await new Promise(resolve => setTimeout(resolve, 5));
                seen.push(getEnforcement()?.me?.uuid);
            }),
            runAsMember(me2, EXTENSION, async () => {
                seen.push(getEnforcement()?.me?.uuid);
            })
        ]);
        assert.deepEqual(seen, [M2, M1]);
    });

    it("writes without a check outside a listener", async function () {
        let checked = false;
        assert.equal(await runEnforced(false, async () => { checked = true; }, async () => "written"), "written");
        assert.equal(checked, false);
    });

    it("refuses a guest any write", async function () {
        let written = false;
        await runAsMember(null, EXTENSION, async () => {
            await assert.rejects(runEnforced(false, async () => {}, async () => { written = true; }), { code: 403, reason: "not_signed_in" });
        });
        assert.equal(written, false);
    });

    it("checks the write as the member, then writes as the system", async function () {
        const order: string[] = [];
        await runAsMember(me1, EXTENSION, async () => {
            await runEnforced(false, async me => {
                order.push(`check ${me.uuid}`);
            }, async () => {
                order.push(`write ${getEnforcement() === null ? "system" : "member"}`);
            });
        });
        assert.deepEqual(order, [`check ${M1}`, "write system"]);
    });

    it("does not write when the check refuses", async function () {
        let written = false;
        await runAsMember(me1, EXTENSION, async () => {
            await assert.rejects(runEnforced(false, async () => { throw { code: 403, reason: "not_allowed" }; }, async () => { written = true; }), { reason: "not_allowed" });
        });
        assert.equal(written, false);
    });

    it("skips the check for { as: \"system\" }", async function () {
        let checked = false;
        await runAsMember(null, EXTENSION, async () => {
            assert.equal(await runEnforced(true, async () => { checked = true; }, async () => getEnforcement()), null);
        });
        assert.equal(checked, false);
    });

    it("enforces only for an extension that opts in with true", function () {
        seedCache({
            extension: [
                { code: "strict", config: { member_access: { enforce: true } } },
                { code: "loose", config: { member_access: { enforce: "true" } } },
                { code: "plain", config: {} }
            ]
        });
        assert.equal(isExtensionEnforcing("strict"), true);
        assert.equal(isExtensionEnforcing("loose"), false);
        assert.equal(isExtensionEnforcing("plain"), false);
        assert.equal(isExtensionEnforcing("unknown"), false);
        assert.equal(isExtensionEnforcing(null), false);
    });

    it("hands a listener the items the member reads, without the fields they may not read", function () {
        seed();
        const projects = cacheRef.get("project") as Record<string, unknown>[];
        const members = cacheRef.get("member") as Record<string, unknown>[];
        assert.equal(getEnforcedItems("project", projects), projects);
        runAsMember(me1, EXTENSION, () => {
            const result = getEnforcedItems("project", projects)!;
            assert.deepEqual(result.map(entry => entry.uuid), [R_PUBLIC, R_SHARED]);
            assert.ok(result.every(entry => !("internal_note" in entry)));
            const self = getEnforcedItems("member", members)!;
            assert.deepEqual(self.map(entry => entry.uuid), [M1]);
            assert.equal("password" in self[0]!, false);
            assert.equal(getEnforcedItems("project", null), null);
            runAsSystem(() => assert.equal(getEnforcedItems("project", projects), projects));
        });
        // the cache itself keeps everything
        assert.equal((cacheRef.get("project") as Record<string, unknown>[]).find(entry => entry.uuid === R_SHARED)?.internal_note, "secret sauce");
    });

    it("hides the html, css and js of an editor field the member may not read as well", function () {
        seed();
        const fields = (cacheRef.get("field") as Field[]).filter(entry => entry.code !== "internal_note");
        seedCache({ field: [...fields, field("project", "internal_note", "editor"), field("project", "text", "editor")] });
        const output = (code: string) => ({ [code]: [], [`${code}_html`]: "<p></p>", [`${code}_css`]: "p {}", [`${code}_js`]: "run();" });
        const items = [project(R_PUBLIC, { public: true, ...output("internal_note"), ...output("text") })];
        seedCache({ project: items });
        runAsMember(me1, EXTENSION, () => {
            const [item] = getEnforcedItems("project", items)!;
            assert.ok(item);
            assert.deepEqual(Object.keys(item).filter(key => key.startsWith("internal_note")), []);
            assert.deepEqual(Object.keys(item).filter(key => key.startsWith("text")), ["text", "text_html", "text_css", "text_js"]);
        });
    });

    it("hides a column of hubsome a rule closes by name - in the context, the lists of the member and for a listener", function () {
        seed();
        const article = () => ({
            uuid: R_PUBLIC, name: "Chair", price: 10, stock: 1, own: "x", published: true,
            description: [], description_html: "<p></p>", description_css: "p {}", description_js: "run();"
        });
        const fields = cacheRef.get("field") as Field[];
        seedCache({ field: [...fields, field("article", "own")], article: [article()] });
        const read = (rule: MemberAccess) => {
            registerMemberAccessExtension(EXTENSION, "article", rule);
            clearMemberAccessContext();
            const member = { uuid: M1, article: [article()] };
            const context = { article: [article()], session: { member } } as unknown as SessionCache;
            applyMemberAccessToContext(context, me1);
            const target = context as unknown as { article: object[]; session: { member: { article: object[] } } };
            const keys = [target.article, target.session.member.article, runAsMember(me1, EXTENSION, () => getEnforcedItems("article", [article()])!)]
                .map(items => Object.keys(items[0]!));
            assert.deepEqual(keys[1], keys[0]);
            assert.deepEqual(keys[2], keys[0]);
            // the lists of the member in the cache stay as they are
            assert.deepEqual(Object.keys(member.article[0]!), Object.keys(article()));
            return keys[0];
        };
        const closed = { read: false };
        assert.deepEqual(read({ read: true, field: { uuid: closed, price: closed, description: closed, own: closed } }), ["uuid", "name", "stock", "published"]);
        assert.deepEqual(read({ read: true, field: { description_html: closed } }), ["uuid", "name", "price", "stock", "own", "published", "description"]);
        assert.deepEqual(read({ read: true, field: { price: { update: false } } }), Object.keys(article()));
        // `field_default` closes the custom fields, not the columns a page needs
        assert.deepEqual(read({ read: true, field_default: closed }), Object.keys(article()).filter(key => key !== "own"));
    });

    it("leaves out of the lists of the member the items the rules close, policies or not", function () {
        const article = (uuid: string, name: string) => ({ uuid, name, published: true });
        const items = [article(R_PUBLIC, "Chair"), article(R_PRIVATE, "Table")];
        seed({ article: items });
        const read = (rule: MemberAccess | false, listed = items) => {
            registerMemberAccessExtension(EXTENSION, "article", rule);
            clearMemberAccessContext();
            const member = { uuid: M1, article: listed, page: null };
            const context = { article: items, session: { member } } as unknown as SessionCache;
            applyMemberAccessToContext(context, me1);
            assert.equal(member.article, listed);
            const session = context.session as unknown as { member: { article: { name: string }[]; page: null } };
            assert.equal(session.member.page, null);
            return session.member.article.map(entry => entry.name);
        };
        assert.deepEqual(read({ read: true }), ["Chair", "Table"]);
        assert.deepEqual(read({ read: a.field("name").is("Chair") }), ["Chair"]);
        assert.deepEqual(read(false), []);
        // what the policies do not open stays out, also where the rule opens it
        assert.deepEqual(read({ read: true }, items.slice(1)), ["Table"]);
    });

    it("hands a listener a resource without rules as it is", function () {
        seed({ user: [{ uuid: "u1", email: "admin@example.com" }] });
        const users = cacheRef.get("user") as Record<string, unknown>[];
        runAsMember(me1, EXTENSION, () => assert.equal(getEnforcedItems("user", users), users));
    });
});

// a mock left over by a failed test would silence the next one
afterEach(() => mock.restoreAll());
