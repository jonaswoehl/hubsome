/**
 * the rules that keep an api key within its rights (see api/guard.ts and docs/api.md): which resources and actions it
 * reaches, which items (published, entity scope, filter query), what it reads of them (no secrets) and writes, and what
 * a key may hand on to the keys it manages. run with `npm test` after a build (`node --test` on the compiled files)
 */
import { afterEach, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";

import type { API, APIConfigPermission, APIConfigResource, APIUpdate } from "@src/types/index.js";

import {
    assertApiFieldWritable,
    assertApiMember,
    assertApiNativeAccess,
    assertApiResourceAccess,
    assertApiTarget,
    assertApiWithin,
    assertMemberEmailKept,
    filterApiReachable,
    getApiMember,
    getApiScope,
    isApiUnpublishedReachable,
    stripSecret,
    toApiItem,
    toUserCreate,
    toUserUpdate,
    toWritable
} from "../scripts/api/guard.js";
import { getApiNativeResource, type ApiNativeResource } from "../scripts/api/native.js";
import { customResource, field, resetCache, seedCache } from "./support/cache.js";

type DeepPartial<T> = { [K in keyof T]?: T[K] extends object ? DeepPartial<T[K]> : T[K] };

const none: APIConfigPermission = { create: false, read: false, update: false, delete: false };

function resource(permission: Partial<APIConfigPermission> = {}, data: DeepPartial<APIConfigResource> = {}): APIConfigResource {
    return {
        active: data.active ?? true,
        filter: { query: data.filter?.query ?? null },
        property: { mode: data.property?.mode ?? null, key: (data.property?.key as string[] | undefined) ?? null },
        permission: { ...none, ...permission }
    };
}

/** an api key that reads pages - every other right is to be given */
function api(data: Partial<Omit<API, "config">> & { config?: DeepPartial<API["config"]> } = {}): API {
    const { config, ...rest } = data;
    return {
        uuid: "api-own",
        resource: null,
        resource_uuid: null,
        name: "key",
        description: null,
        rate_limit: null,
        active: true,
        created_at: new Date(0),
        created_by: "user-1",
        updated_at: null,
        updated_by: null,
        _resource: "api",
        token: [],
        ...rest,
        config: {
            access: { permission: { ...none, read: true, ...config?.access?.permission }, ...(config?.access?.admin !== undefined ? { admin: config.access.admin } : {}), ...(config?.access?.unpublished !== undefined ? { unpublished: config.access.unpublished } : {}) },
            property: { mode: config?.property?.mode ?? "exclude", key: (config?.property?.key as string[] | undefined) ?? null },
            resource: (config?.resource as Record<string, APIConfigResource> | undefined) ?? { page: resource({ read: true }) }
        }
    } as unknown as API;
}

/** a key to create, as `requested` of `assertApiWithin` */
function update(data: Partial<Omit<APIUpdate, "config">> & { config?: DeepPartial<API["config"]> } = {}): APIUpdate {
    const { uuid: _uuid, config, ...rest } = api(data as never);
    return { uuid: "api-new", ...rest, config, ...(data.rate_limit !== undefined ? { rate_limit: data.rate_limit } : {}) } as unknown as APIUpdate;
}

function native(code: string): ApiNativeResource {
    const found = getApiNativeResource(code);
    assert.ok(found, code);
    return found;
}

beforeEach(() => resetCache());
afterEach(() => resetCache());

describe("assertApiResourceAccess", function () {
    it("lets a key take an action it has globally and on the resource", function () {
        assertApiResourceAccess(api(), "page", "read");
    });

    it("refuses a resource that is not switched on for the key", function () {
        assert.throws(() => assertApiResourceAccess(api(), "post", "read"), { code: 403, reason: "resource_not_active" });
        const key = api({ config: { resource: { page: resource({ read: true }, { active: false }) } } });
        assert.throws(() => assertApiResourceAccess(key, "page", "read"), { code: 403, reason: "resource_not_active" });
    });

    it("refuses an action the key lacks on the resource or globally", function () {
        assert.throws(() => assertApiResourceAccess(api(), "page", "update"), { code: 403, reason: "permission_missing" });
        // on the resource, not globally
        const local = api({ config: { access: { permission: { read: false } }, resource: { page: resource({ read: true }) } } });
        assert.throws(() => assertApiResourceAccess(local, "page", "read"), { code: 403, reason: "permission_missing" });
        // globally, not on the resource
        const global = api({ config: { access: { permission: { delete: true } }, resource: { page: resource({ read: true }) } } });
        assert.throws(() => assertApiResourceAccess(global, "page", "delete"), { code: 403, reason: "permission_missing" });
    });

    it("does not take a resource from the prototype of the config", function () {
        assert.throws(() => assertApiResourceAccess(api(), "constructor", "read"), { code: 403 });
        assert.throws(() => assertApiResourceAccess(api(), "__proto__", "read"), { code: 403 });
    });
});

describe("assertApiNativeAccess", function () {
    it("refuses an action the endpoint does not offer, whatever the key may", function () {
        const key = api({ config: { access: { permission: { create: true } }, resource: { order: resource({ create: true, read: true }) } } });
        assert.throws(() => assertApiNativeAccess(key, native("order"), "create"), { code: 405, reason: "action_not_offered" });
        assertApiNativeAccess(key, native("order"), "read");
    });

    it("keeps the administration to admin keys", function () {
        const key = api({ config: { access: { permission: { update: true } }, resource: { user: resource({ read: true, update: true }), api: resource({ read: true }) } } });
        for (const code of ["user", "api", "role", "policy", "webhook", "payment_method", "template", "script", "setting"]) {
            assert.throws(() => assertApiNativeAccess(key, native(code), "read"), { code: 403, reason: "admin_required" }, code);
        }
        const admin = api({ config: { access: { admin: true, permission: { update: true } }, resource: { user: resource({ read: true, update: true }) } } });
        assertApiNativeAccess(admin, native("user"), "update");
    });

    it("holds an admin key to its resources and permissions as well", function () {
        const admin = api({ config: { access: { admin: true }, resource: { user: resource({ read: true }) } } });
        assert.throws(() => assertApiNativeAccess(admin, native("role"), "read"), { code: 403, reason: "resource_not_active" });
        assert.throws(() => assertApiNativeAccess(admin, native("user"), "delete"), { code: 403, reason: "permission_missing" });
    });
});

describe("published and unpublished items", function () {
    it("reaches the unpublished items only when the key is set to on purpose", function () {
        assert.equal(isApiUnpublishedReachable(api({ config: { access: { unpublished: true } } })), true);
        assert.equal(isApiUnpublishedReachable(api({ config: { access: { unpublished: false } } })), false);
        assert.equal(isApiUnpublishedReachable(api()), false);
        assert.equal(isApiUnpublishedReachable({ config: { access: { unpublished: "true" } } } as never), false);
        assert.equal(isApiUnpublishedReachable({ config: { access: { unpublished: 1 } } } as never), false);
        assert.equal(isApiUnpublishedReachable(null), false);
        assert.equal(isApiUnpublishedReachable(undefined), false);
        assert.equal(isApiUnpublishedReachable({} as never), false);
    });
});

describe("filterApiReachable", function () {
    const page = [
        { uuid: "p1", name: "Alpha", published: true },
        { uuid: "p2", name: "Beta", published: false },
        { uuid: "p3", name: "Gamma", published: 1 },
        { uuid: "p4", name: "Delta" }
    ];
    const uuids = (items: { uuid: unknown }[]) => items.map(item => item.uuid);

    it("leaves out what is not published", function () {
        assert.deepEqual(uuids(filterApiReachable(api(), "page", page)), ["p1", "p3"]);
    });

    it("keeps everything for a key that reaches the unpublished items", function () {
        assert.deepEqual(uuids(filterApiReachable(api({ config: { access: { unpublished: true } } }), "page", page)), ["p1", "p2", "p3", "p4"]);
    });

    it("keeps the items of a resource without publication", function () {
        const gender = [{ uuid: "g1" }, { uuid: "g2", published: false }];
        assert.deepEqual(uuids(filterApiReachable(api(), "gender", gender)), ["g1", "g2"]);
    });

    it("leaves out the unpublished items of a custom resource on a template with publication", function () {
        seedCache({ resource: [customResource("project")] });
        const project = [{ uuid: "r1", published: true }, { uuid: "r2", published: false }];
        assert.deepEqual(uuids(filterApiReachable(api(), "project", project)), ["r1"]);
    });

    it("keeps a key to its entity scope", function () {
        const key = api({ config: { access: { unpublished: true } } }) as API & Record<string, unknown>;
        (key as unknown as Record<string, unknown>).page = [{ uuid: "p2" }, { uuid: "p4" }];
        assert.deepEqual(uuids(filterApiReachable(key, "page", page)), ["p2", "p4"]);
        // the scope and publication together
        const published = api() as API & Record<string, unknown>;
        (published as unknown as Record<string, unknown>).page = ["p2", "p3"];
        assert.deepEqual(uuids(filterApiReachable(published, "page", page)), ["p3"]);
    });

    it("keeps a key to its filter query, and to nothing when nothing matches", function () {
        const key = api({ config: { resource: { page: resource({ read: true }, { filter: { query: "name:Alpha" } }) } } });
        assert.deepEqual(uuids(filterApiReachable(key, "page", page)), ["p1"]);
        const nothing = api({ config: { resource: { page: resource({ read: true }, { filter: { query: "name:Zeta" } }) } } });
        assert.deepEqual(filterApiReachable(nothing, "page", page), []);
    });

    it("does not change the list it is given", function () {
        const copy = structuredClone(page);
        filterApiReachable(api({ config: { resource: { page: resource({ read: true }, { filter: { query: "name:Alpha" } }) } } }), "page", page);
        assert.deepEqual(page, copy);
    });
});

describe("getApiScope", function () {
    it("names the uuids a key is limited to, by resource - empty for no limit", function () {
        seedCache({ resource: [customResource("project")] });
        const key = { ...api(), article: [{ uuid: "a1" }, { uuid: "a2" }], page: ["p1"], project: ["r1"], user: null } as unknown as API;
        const scope = getApiScope(key);
        assert.deepEqual(scope.article, ["a1", "a2"]);
        assert.deepEqual(scope.page, ["p1"]);
        assert.deepEqual(scope.project, ["r1"]);
        assert.deepEqual(scope.user, []);
        assert.deepEqual(scope.member, []);
    });

    it("skips an entry without a uuid", function () {
        const scope = getApiScope({ article: [{ uuid: "a1" }, {}, ""] } as unknown as API);
        assert.deepEqual(scope.article, ["a1"]);
    });

    it("skips an empty entry of a body instead of failing on it", function () {
        // the body of a request that creates an api key goes in as it is sent (routes/api/native.ts)
        const scope = getApiScope({ article: [{ uuid: "a1" }, null] } as unknown as API);
        assert.deepEqual(scope.article, ["a1"]);
    });
});

describe("a key acting for a member", function () {
    it("names the member a key acts for, or nobody", function () {
        assert.deepEqual(getApiMember({ resource: "member", resource_uuid: "m1" }), { resource: "member", uuid: "m1" });
        assert.equal(getApiMember({ resource: null, resource_uuid: null }), null);
        assert.equal(getApiMember({ resource: "member", resource_uuid: null }), null);
        assert.equal(getApiMember({ resource: null, resource_uuid: "m1" }), null);
    });

    it("acts for a member or an account on the member template only", function () {
        seedCache({ resource: [customResource("customer", "member"), customResource("project")] });
        assertApiMember({});
        assertApiMember({ resource: null, resource_uuid: null });
        assertApiMember({ resource: "member", resource_uuid: "m1" });
        assertApiMember({ resource: "customer", resource_uuid: "c1" });
        assert.throws(() => assertApiMember({ resource: "member", resource_uuid: null }), { code: 422, reason: "member_incomplete" });
        assert.throws(() => assertApiMember({ resource: null, resource_uuid: "m1" }), { code: 422, reason: "member_incomplete" });
        for (const code of ["user", "project", "api"]) {
            assert.throws(() => assertApiMember({ resource: code, resource_uuid: "x" }), { code: 422, reason: "member_resource_invalid" }, code);
        }
    });

    it("never narrows an admin key to a member", function () {
        const admin = api({ config: { access: { admin: true } } });
        assert.throws(() => assertApiMember({ resource: "member", resource_uuid: "m1", config: admin.config }), { code: 422, reason: "member_admin" });
        assertApiMember({ resource: "member", resource_uuid: "m1", config: api().config });
    });
});

describe("stripSecret", function () {
    it("leaves out what holds a secret, on every level", function () {
        const data = {
            uuid: "u1",
            name: "Ada",
            password: "hash",
            password_hash: "hash",
            token: "t",
            access_token: "t",
            refreshToken: "t",
            client_secret: "s",
            webhook_secret: "s",
            secret_key: "sk",
            apiKey: "k",
            api_key: "k",
            privateKey: "k",
            credential: "c",
            salt: "s",
            otp: "123456",
            config: { stripe: { secret_key: "sk", publishable_key: "pk", currency: "eur" }, nested: [{ password: "p", label: "x" }] }
        };
        assert.deepEqual(stripSecret(data), {
            uuid: "u1",
            name: "Ada",
            config: { stripe: { publishable_key: "pk", currency: "eur" }, nested: [{ label: "x" }] }
        });
    });

    it("keeps a key that is no secret", function () {
        const data = { key: "translation.title", keyword: "website", publishable_key: "pk", public_key: "pub" };
        const result = stripSecret(data);
        assert.equal(result.key, "translation.title");
        assert.equal(result.keyword, "website");
        assert.equal(result.publishable_key, "pk");
        assert.equal(result.public_key, "pub");
    });

    it("strips every item of a list, and keeps values and dates as they are", function () {
        const date = new Date(0);
        assert.deepEqual(stripSecret([{ uuid: "a", secret: "x" }, { uuid: "b", created_at: date }]), [{ uuid: "a" }, { uuid: "b", created_at: date }]);
        assert.equal((stripSecret({ created_at: date }) as { created_at: Date }).created_at, date);
        assert.equal(stripSecret(null), null);
        assert.equal(stripSecret("password"), "password");
        assert.equal(stripSecret(5), 5);
    });

    it("does not change what it is given", function () {
        const data = { uuid: "a", password: "hash", config: { secret: "s" } };
        stripSecret(data);
        assert.deepEqual(data, { uuid: "a", password: "hash", config: { secret: "s" } });
    });
});

describe("toApiItem", function () {
    it("leaves out the internal properties, who wrote it and the secrets", function () {
        const member = { uuid: "m1", id: 4, _resource: "member", email: "ada@example.com", password: "hash", has_password: true, created_by: "u1", updated_by: "u1", created_at: "2026-01-01" };
        assert.deepEqual(toApiItem(api(), "member", member), { uuid: "m1", email: "ada@example.com", created_at: "2026-01-01" });
    });

    it("hands out an encrypted global without its value", function () {
        const global = [
            { uuid: "g1", code: "smtp_password_value", value: "plain", encrypt: false },
            { uuid: "g2", code: "stripe", value: "sk_live_x", encrypt: true }
        ];
        assert.deepEqual(toApiItem(api(), "global", global), [
            { uuid: "g1", code: "smtp_password_value", value: "plain", encrypt: false },
            { uuid: "g2", code: "stripe", encrypt: true }
        ]);
        assert.deepEqual(toApiItem(api(), "global", global[1]), { uuid: "g2", code: "stripe", encrypt: true });
        // only a global loses its value
        assert.deepEqual(toApiItem(api(), "page", { uuid: "p1", value: "v", encrypt: true }), { uuid: "p1", value: "v", encrypt: true });
    });

    it("leaves out the properties the key is kept from", function () {
        const key = api({ config: { property: { mode: "exclude", key: ["email"] } } });
        assert.deepEqual(toApiItem(key, "member", { uuid: "m1", email: "x", name: "Ada", business: { uuid: "b1", email: "y" } }), { uuid: "m1", name: "Ada", business: { uuid: "b1" } });
        const include = api({ config: { resource: { member: resource({ read: true }, { property: { mode: "include", key: ["name"] } }) } } });
        assert.deepEqual(toApiItem(include, "member", [{ uuid: "m1", email: "x", name: "Ada" }]), [{ name: "Ada" }]);
    });

    it("filters an item that two items of a list share like any other", function () {
        const key = api({ config: { property: { mode: "exclude", key: ["email"] } } });
        // the cache resolves a relation to the same object for every item that points at it
        const author = { uuid: "m1", id: 4, email: "ada@example.com", name: "Ada", created_by: "u1" };
        const result = toApiItem(key, "post", [{ uuid: "a", author }, { uuid: "b", author }]) as { author: Record<string, unknown> }[];
        assert.deepEqual(result[0]!.author, { uuid: "m1", name: "Ada" });
        assert.deepEqual(result[1]!.author, { uuid: "m1", name: "Ada" });
    });

    it("never hands out a secret, even of an object shared by two items", function () {
        const shared = { uuid: "pm1", secret_key: "sk", name: "stripe" };
        const result = toApiItem(api(), "order", [{ uuid: "a", method: shared }, { uuid: "b", method: shared }]) as { method: Record<string, unknown> }[];
        assert.equal("secret_key" in result[0]!.method, false);
        assert.equal("secret_key" in result[1]!.method, false);
    });
});

describe("fields excluded from the api", function () {
    /** a custom resource with an excluded text and editor field, and a page with an excluded custom field */
    function seedExcluded(): void {
        const hidden = { ...field("project", "internal_note"), api_exclude: true };
        const draft = { ...field("project", "draft", "editor"), api_exclude: true };
        const title = { ...field("project", "title"), api_exclude: false };
        const pageNote = { ...field("page", "note"), api_exclude: true };
        seedCache({
            resource: [{ ...customResource("project"), field: [hidden, draft, title] }],
            field: [hidden, draft, title, pageNote]
        });
    }

    it("leaves out an excluded field, and the html, css and js of an excluded editor field", function () {
        seedExcluded();
        const project = { uuid: "r1", title: "Website", internal_note: "x", draft: [], draft_html: "<p></p>", draft_css: "p {}", draft_js: "x()" };
        assert.deepEqual(toApiItem(api(), "project", project), { uuid: "r1", title: "Website" });
        assert.deepEqual(toApiItem(api(), "project", [project]), [{ uuid: "r1", title: "Website" }]);
        // the custom fields of a resource of hubsome as well
        assert.deepEqual(toApiItem(api(), "page", { uuid: "p1", title: "Home", note: "x" }), { uuid: "p1", title: "Home" });
    });

    it("keeps a field with the name of the css of an excluded editor field", function () {
        const draft = { ...field("project", "draft", "editor"), api_exclude: true };
        seedCache({ resource: [{ ...customResource("project"), field: [draft, { ...field("project", "draft_css"), api_exclude: false }] }] });
        assert.deepEqual(toApiItem(api(), "project", { uuid: "r1", draft_html: "<p></p>", draft_css: "mine", draft_js: null }), { uuid: "r1", draft_css: "mine" });
    });

    it("leaves out the css and js of an html the key does not get", function () {
        const key = api();
        key.config.property = { mode: "exclude", key: ["description_html"] };
        const item = { uuid: "t1", description_html: "<p></p>", description_css: "p {}", description_js: "x()", css: "a {}", _inject: { css: "a {}" } };
        assert.deepEqual(toApiItem(key, "tag", item), { uuid: "t1", css: "a {}" });
    });

    it("refuses a write of an excluded field", function () {
        seedExcluded();
        assert.throws(() => assertApiFieldWritable("project", { title: "Website", internal_note: "x" }), { code: 422, reason: "field_not_writable" });
        assert.throws(() => assertApiFieldWritable("project", { draft_html: "<p></p>" }), { code: 422, reason: "field_not_writable" });
        assert.throws(() => assertApiFieldWritable("page", { note: "x" }), { code: 422, reason: "field_not_writable" });
        assert.doesNotThrow(() => assertApiFieldWritable("project", { title: "Website" }));
        assert.doesNotThrow(() => assertApiFieldWritable("article", { name: "Mug" }));
    });
});

describe("toWritable", function () {
    it("drops the bookkeeping of the record, keeps the rest", function () {
        const body = {
            uuid: "p1",
            name: "Page",
            id: 7,
            _resource: "user",
            _resource_alias: "x",
            created_by: "someone",
            created_by_resource: "user",
            updated_by: "someone",
            updated_by_resource: "user",
            created_at: "2020-01-01",
            updated_at: "2020-01-01"
        };
        assert.deepEqual(toWritable(body), { uuid: "p1", name: "Page" });
    });

    it("refuses a body that is no json object", function () {
        for (const body of [null, undefined, [], [{ name: "x" }], "name", 5, true]) {
            assert.throws(() => toWritable(body), { code: 400, reason: "invalid_body" }, JSON.stringify(body));
        }
    });
});

describe("users and members written by a key", function () {
    it("creates a user with an email and a role, never with a password", function () {
        const body = { email: "ada@example.com", role_uuid: "r1", first_name: "Ada" };
        assert.equal(toUserCreate(body), body);
        assert.throws(() => toUserCreate({ ...body, password: "secret" }), { code: 422, reason: "field_not_writable" });
        assert.throws(() => toUserCreate({ ...body, two_factor: true }), { code: 422, reason: "field_not_writable" });
        assert.throws(() => toUserCreate({ ...body, email: "nobody" }), { code: 422, reason: "invalid_email" });
        assert.throws(() => toUserCreate({ role_uuid: "r1" }), { code: 422, reason: "invalid_email" });
        assert.throws(() => toUserCreate({ email: "ada@example.com" }), { code: 422, reason: "role_missing" });
    });

    it("keeps the email and the password of a user on update", function () {
        assert.deepEqual(toUserUpdate({ uuid: "u1", first_name: "Ada", active: false }), { uuid: "u1", first_name: "Ada", active: false });
        for (const key of ["email", "password", "id", "created_by"]) {
            assert.throws(() => toUserUpdate({ uuid: "u1", [key]: "x" }), { code: 422, reason: "field_not_writable" }, key);
        }
    });

    it("keeps the email of a member to a key with admin rights", function () {
        seedCache({
            resource: [customResource("customer", "member"), customResource("project")],
            member: [{ uuid: "m1", email: "ada@example.com" }, { uuid: "m2", email: null }],
            customer: [{ uuid: "c1", email: "cu@example.com" }]
        });
        const key = api();
        assertMemberEmailKept(key, "member", "m1", { first_name: "Ada" });
        // sent as it is
        assertMemberEmailKept(key, "member", "m1", { email: "ada@example.com" });
        assertMemberEmailKept(key, "member", "m2", { email: null });
        assert.throws(() => assertMemberEmailKept(key, "member", "m1", { email: "eve@example.com" }), { code: 403, reason: "field_not_writable" });
        assert.throws(() => assertMemberEmailKept(key, "member", "m1", { email: null }), { code: 403, reason: "field_not_writable" });
        assert.throws(() => assertMemberEmailKept(key, "customer", "c1", { email: "eve@example.com" }), { code: 403, reason: "field_not_writable" });
        assertMemberEmailKept(api({ config: { access: { admin: true } } }), "member", "m1", { email: "eve@example.com" });
        // an email of something else is no account
        assertMemberEmailKept(key, "project", "r1", { email: "eve@example.com" });
    });
});

describe("assertApiTarget", function () {
    it("answers not found for a key that is not there", function () {
        assert.throws(() => assertApiTarget(api(), null), { code: 404, reason: "not_found" });
    });

    it("never lets a key change itself", function () {
        assert.throws(() => assertApiTarget(api(), api()), { code: 403, reason: "own_api" });
    });

    it("never lets a key change an admin key, not even an admin key", function () {
        const target = api({ uuid: "api-admin", config: { access: { admin: true } } });
        assert.throws(() => assertApiTarget(api(), target), { code: 403, reason: "admin_api" });
        assert.throws(() => assertApiTarget(api({ config: { access: { admin: true } } }), target), { code: 403, reason: "admin_api" });
    });

    it("lets a key change another plain key", function () {
        assertApiTarget(api(), api({ uuid: "api-other" }));
    });
});

describe("assertApiWithin", function () {
    const own = () => api({
        rate_limit: 100,
        config: {
            access: { permission: { read: true, update: true } },
            resource: { page: resource({ read: true, update: true }), post: resource({ read: true }) }
        }
    });
    const within = (requested: APIUpdate) => assertApiWithin(own(), requested);
    const refused = (requested: APIUpdate, message?: RegExp) => assert.throws(() => within(requested), (error: { code: number; reason: string; message: string }) => {
        assert.equal(error.code, 403);
        assert.equal(error.reason, "rights_exceeded");
        if (message) {
            assert.match(error.message, message);
        }
        return true;
    });

    it("hands on the same rights or fewer", function () {
        within(update({ rate_limit: 100, config: { access: { permission: { read: true, update: true } }, resource: { page: resource({ read: true, update: true }), post: resource({ read: true }) } } }));
        within(update({ rate_limit: 10, config: { access: { permission: { read: true } }, resource: { page: resource({ read: true }) } } }));
        // a resource handed on switched off and without rights is no right
        within(update({ rate_limit: 10, config: { resource: { user: resource({}, { active: false }) } } }));
    });

    it("never creates an admin key", function () {
        refused(update({ rate_limit: 10, config: { access: { admin: true } } }), /admin/);
        assert.throws(() => assertApiWithin(api({ config: { access: { admin: true } } }), update({ config: { access: { admin: true } } })), { reason: "rights_exceeded" });
    });

    it("hands on no global permission the key lacks", function () {
        refused(update({ rate_limit: 10, config: { access: { permission: { delete: true } } } }), /delete/);
        refused(update({ rate_limit: 10, config: { access: { permission: { create: true } } } }), /create/);
    });

    it("hands on no resource the key has no access to", function () {
        refused(update({ rate_limit: 10, config: { resource: { user: resource({ read: true }) } } }), /user/);
        // switched on without a right is access as well
        refused(update({ rate_limit: 10, config: { resource: { user: resource({}) } } }), /user/);
        // switched off but with a right
        refused(update({ rate_limit: 10, config: { resource: { user: resource({ read: true }, { active: false }) } } }), /user/);
        const off = api({ rate_limit: 100, config: { resource: { page: resource({ read: true }, { active: false }) } } });
        assert.throws(() => assertApiWithin(off, update({ rate_limit: 10, config: { resource: { page: resource({ read: true }) } } })), { reason: "rights_exceeded" });
    });

    it("hands on no permission on a resource the key lacks there", function () {
        refused(update({ rate_limit: 10, config: { resource: { post: resource({ read: true, update: true }) } } }), /update/);
    });

    it("hands on the filter query of a resource as it is", function () {
        const filtered = api({ rate_limit: 100, config: { resource: { page: resource({ read: true }, { filter: { query: "name:Alpha" } }) } } });
        assertApiWithin(filtered, update({ rate_limit: 10, config: { resource: { page: resource({ read: true }, { filter: { query: "name:Alpha" } }) } } }));
        for (const query of [null, "name:Beta", "name:Alpha, name:Beta"]) {
            assert.throws(() => assertApiWithin(filtered, update({ rate_limit: 10, config: { resource: { page: resource({ read: true }, { filter: { query } }) } } })), { reason: "rights_exceeded" }, String(query));
        }
    });

    it("hands on the property settings the key is bound to as they are", function () {
        const bound = api({ rate_limit: 100, config: { property: { mode: "exclude", key: ["email"] } } });
        assertApiWithin(bound, update({ rate_limit: 10, config: { property: { mode: "exclude", key: ["email"] } } }));
        assert.throws(() => assertApiWithin(bound, update({ rate_limit: 10, config: { property: { mode: "exclude", key: null } } })), { reason: "rights_exceeded" });
        assert.throws(() => assertApiWithin(bound, update({ rate_limit: 10, config: { property: { mode: "include", key: ["email"] } } })), { reason: "rights_exceeded" });
        const boundResource = api({ rate_limit: 100, config: { resource: { page: resource({ read: true }, { property: { mode: "include", key: ["name"] } }) } } });
        assertApiWithin(boundResource, update({ rate_limit: 10, config: { resource: { page: resource({ read: true }, { property: { mode: "include", key: ["name"] } }) } } }));
        assert.throws(() => assertApiWithin(boundResource, update({ rate_limit: 10, config: { resource: { page: resource({ read: true }) } } })), { reason: "rights_exceeded" });
    });

    it("hands on no unpublished items the key does not reach", function () {
        refused(update({ rate_limit: 10, config: { access: { unpublished: true } } }), /unpublished/);
        const reaching = api({ rate_limit: 100, config: { access: { unpublished: true } } });
        assertApiWithin(reaching, update({ rate_limit: 10, config: { access: { unpublished: true } } }));
        assertApiWithin(reaching, update({ rate_limit: 10 }));
    });

    it("limits a key it creates to its entity scope or less", function () {
        seedCache({ resource: [customResource("project")] });
        const scoped = { ...api({ rate_limit: 100 }), page: [{ uuid: "p1" }, { uuid: "p2" }], project: ["r1"] } as unknown as API;
        const request = (page: unknown, project: unknown = ["r1"]) => ({ ...update({ rate_limit: 10 }), page, project }) as APIUpdate;
        assertApiWithin(scoped, request(["p1", "p2"]));
        assertApiWithin(scoped, request(["p2"]));
        for (const page of [[], null, undefined, ["p3"], ["p1", "p3"]]) {
            assert.throws(() => assertApiWithin(scoped, request(page)), { reason: "rights_exceeded" }, JSON.stringify(page));
        }
        assert.throws(() => assertApiWithin(scoped, request(["p1"], [])), { reason: "rights_exceeded" });
        assert.throws(() => assertApiWithin(scoped, request(["p1"], ["r2"])), { reason: "rights_exceeded" });
        // a key without a scope may hand one on
        assertApiWithin(api({ rate_limit: 100 }), request(["p9"], ["r9"]));
    });

    it("hands on no rate limit above its own, and none for a key that has one", function () {
        within(update({ rate_limit: 100 }));
        within(update({ rate_limit: 1 }));
        refused(update({ rate_limit: 101 }), /rate limit/);
        refused(update({ rate_limit: null }), /rate limit/);
        const request = update({ rate_limit: 10 });
        delete (request as Partial<APIUpdate>).rate_limit;
        refused(request, /rate limit/);
        // a key without a limit hands on any
        assertApiWithin(api({ rate_limit: null }), update({ rate_limit: null }));
    });
});
