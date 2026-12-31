/**
 * what a user of the backend may do by the permissions of their role (scripts/session/backend-access.ts): which pages
 * and listeners each action opens, and what they may grant to another role. run with `npm test` after a build
 * (`node --test` on the compiled files)
 */
import { beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";

// the hooks only load after the core (circular imports)
import "../scripts/core/index.js";
import type { APIConfigPermission, HelperOptions } from "@src/types/index.js";
import listenerAll from "../scripts/listener/index.js";
import on from "../scripts/helper/on.js";
import { getUserActor } from "../scripts/ai/assistant.js";
import { toComponentPermission } from "../scripts/shared/permission.js";
import { assertRoleManageable, getListenerRequirement, isBackendListenerAllowed, isBackendPageAllowed } from "../scripts/session/backend-access.js";
import { customResource, mediaFile, resetCache, seedCache, setting } from "./support/cache.js";

function permission(...action: (keyof APIConfigPermission)[]): APIConfigPermission {
    return { read: true, create: action.includes("create"), update: action.includes("update"), delete: action.includes("delete") };
}

function component(code: string, given: APIConfigPermission | null = null) {
    return { uuid: `component-${code}`, code, permission: given };
}

const pageFile = mediaFile({ name: "a", extension: "png", path: "/page/page-1/cover" });

beforeEach(function () {
    resetCache();
    const role = {
        admin: { administrator: true, component: null },
        // a role from before there were permissions: the link holds none
        full: { administrator: false, component: [{ uuid: "component-page", code: "page" }] },
        read: { administrator: false, component: [component("page", permission()), component("order", permission()), component("file", permission()), component("content", permission())] },
        update: { administrator: false, component: [component("page", permission("update")), component("post", permission())] },
        create: { administrator: false, component: [component("page", permission("create"))] },
        manager: { administrator: false, component: [component("setting"), component("setting_role"), component("page", permission("update"))] },
        ai: { administrator: false, component: [component("ai"), component("page", permission())] }
    };
    seedCache({
        setting: setting({ core: { status: { setup: { complete: true } } } }),
        listener: listenerAll,
        role: Object.entries(role).map(([key, item]) => ({ uuid: `role-${key}`, ...item })),
        user: Object.keys(role).map(key => ({ uuid: key, role_uuid: `role-${key}` })),
        component: ["page", "post", "setting", "setting_role"].map(code => component(code)),
        resource: [{ ...customResource("project"), backend_component_type: "content" }],
        file: [pageFile, { uuid: "file-1", kind: "file", type: "file", path: "/", name: "b", extension: "pdf" }],
        token: [{ uuid: "token-1", resource: "page", resource_uuid: "page-1" }]
    });
});

describe("the listeners of the backend", function () {
    it("are all known to the access of the backend", function () {
        const unknown = Object.keys(listenerAll).filter(name =>
            !name.startsWith("ai/") && !name.startsWith("setup/") && getListenerRequirement(name, { resource: "page" }) === null
        );
        assert.deepEqual(unknown, []);
    });

    it("are refused to all but the administration when they are not known", function () {
        assert.equal(isBackendListenerAllowed("full", "page/explode", null), false);
        assert.equal(isBackendListenerAllowed("admin", "page/explode", null), true);
    });
});

describe("the permission of a role on a component", function () {
    it("grants everything where none is stored", function () {
        for (const name of ["page/create", "page/update", "page/duplicate", "page/delete"]) {
            assert.equal(isBackendListenerAllowed("full", name, { uuid: "page-1" }), true, name);
        }
    });

    it("opens the pages to who may only read, and none of what changes an item", function () {
        assert.equal(isBackendPageAllowed("read", "page"), true);
        const allowed: [string, Record<string, unknown> | null][] = [
            ["revision/load", { resource: "page" }],
            ["shared/export", { resource: "page" }],
            ["order/download-invoice", { uuid: "order-1" }],
            ["shared/pagination/set-page", { page: 1 }],
            ["shared/search", null],
            ["me/update", null]
        ];
        for (const [name, option] of allowed) {
            assert.equal(isBackendListenerAllowed("read", name, option), true, name);
        }
        const refused: [string, Record<string, unknown> | null][] = [
            ["page/create", null],
            ["page/update", { uuid: "page-1" }],
            ["page/duplicate", { uuid: "page-1" }],
            ["page/delete", { uuid: "page-1", resource_alias: "page" }],
            ["order/cancel", { uuid: "order-1" }],
            ["order/update-status", { uuid: "order-1" }],
            ["publication/schedule", { resource: "page", uuid: "page-1" }],
            ["revision/restore", { resource: "page", uuid: "revision-1" }],
            ["shared/import", { resource: "page" }],
            ["file/upload-media", { resource: "page", uuid: "page-1", type: "cover" }],
            ["file/delete-media", { resource: "page", uuid: "page-1", type: "cover" }],
            ["file/upload-file", null],
            ["file/delete", { uuid: "file-1" }],
            ["file/delete", { uuid: pageFile.uuid }],
            ["file/update", { file: pageFile }],
            ["field/file/initialize", { kind: "media", field: { resource: "page" }, resource: { uuid: "page-1" } }],
            ["field/multi-media/delete", { resource: "page", uuid: "page-1" }],
            ["token/create", { resource: "page", resource_uuid: "page-1" }],
            ["token/delete", { uuid: "token-1" }],
            ["initialize/adopt", { resource: "page", uuid: "page-1" }],
            ["tag/create", null]
        ];
        for (const [name, option] of refused) {
            assert.equal(isBackendListenerAllowed("read", name, option), false, name);
        }
    });

    it("tells the actions apart", function () {
        assert.equal(isBackendListenerAllowed("update", "page/update", null), true);
        assert.equal(isBackendListenerAllowed("update", "page/delete", null), false);
        assert.equal(isBackendListenerAllowed("update", "post/update", null), false);
        assert.equal(isBackendListenerAllowed("create", "page/duplicate", null), true);
        assert.equal(isBackendListenerAllowed("create", "page/update", null), false);
        // an import writes the items that exist as well
        assert.equal(isBackendListenerAllowed("create", "shared/import", { resource: "page" }), false);
    });

    it("takes the media of an item for a part of it", function () {
        assert.equal(isBackendListenerAllowed("update", "file/delete", { uuid: pageFile.uuid }), true);
        assert.equal(isBackendListenerAllowed("update", "file/delete", { uuid: "file-1" }), false);
        assert.equal(isBackendListenerAllowed("update", "file/upload-media", { type: "favicon", resource: "page" }), false);
    });

    it("applies the one of the group to a custom resource", function () {
        const option = { resource: "shared", resource_alias: "project" };
        assert.equal(isBackendPageAllowed("read", "project"), true);
        assert.equal(isBackendListenerAllowed("read", "shared/create", option), false);
        assert.equal(isBackendListenerAllowed("read", "shared/update", option), false);
        assert.equal(isBackendListenerAllowed("read", "shared/export", option), true);
    });

    it("is what the tools and the functions of the ai go by", function () {
        assert.equal(getUserActor("ai").can("page", "read"), true);
        assert.equal(getUserActor("ai").can("page", "update"), false);
        assert.equal(isBackendListenerAllowed("ai", "ai/seo-suggest", { resource: "page" }), false);
    });

    it("always holds the right to read, and is null when it grants everything", function () {
        assert.deepEqual(toComponentPermission({ read: false, update: true }), permission("update"));
        assert.equal(toComponentPermission({ create: true, update: true, delete: true }), null);
        assert.equal(toComponentPermission(undefined), null);
    });
});

describe("the helper on", function () {
    const render = (user: string, listener: string) => String(on("click", listener, {
        hash: { "option-uuid": "page-1" },
        data: { engine: { identifier: "backend" }, root: { session: { id: "session-1", user: { uuid: user } } } }
    } as unknown as HelperOptions));

    it("registers only what the user may trigger", function () {
        assert.match(render("update", "page/update"), /^data-listener-uuid=/);
        assert.equal(render("read", "page/update"), "data-listener-denied");
    });
});

describe("a role granted by who is no administrator", function () {
    const grant = (given: APIConfigPermission | null) => () => assertRoleManageable("manager", "role-other", {
        component: ["component-page"],
        permission: { "component-page": given }
    });

    it("gets no action they do not have themselves", function () {
        assert.doesNotThrow(grant(permission("update")));
        assert.throws(grant(permission("update", "delete")), /may delete/);
        assert.throws(grant(null), /may create/);
        // left out it would grant everything
        assert.throws(() => assertRoleManageable("manager", "role-other", { component: ["component-page"] }), /may create/);
    });

    it("keeps what it has", function () {
        assert.doesNotThrow(() => assertRoleManageable("manager", "role-create", {
            component: ["component-page"],
            permission: { "component-page": permission("create") }
        }));
    });
});
