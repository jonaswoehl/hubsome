/**
 * the settings of an api key after the id of a field changed - see api/rename.ts. run with `npm test` after a build
 * (`node --test` on the compiled files)
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import type { API, APIConfigResource } from "../types/index.js";
import { renameApiConfigField, renameApiFilterQuery } from "../scripts/api/rename.js";

/**
 * `employee.team` leads to `team`, everything else nowhere
 */
const getSource = (resource: string, code: string) => (resource === "employee" && code === "team" ? "team" : null);

function createConfig(resource: API["config"]["resource"], property: API["config"]["property"] = { mode: "exclude", key: null }): API["config"] {
    return { access: { permission: { create: true, read: true, update: true, delete: true } }, property, resource };
}

function createResource(query: string | null, property: APIConfigResource["property"] = { mode: null, key: null }): APIConfigResource {
    return { active: true, filter: { query }, property, permission: { create: true, read: true, update: true, delete: true } };
}

describe("api rename: filter query", function () {
    it("renames the keys of the conditions, never a value", function () {
        assert.equal(renameApiFilterQuery("salary>:10,name:salary", "employee", "employee", "salary", "pay", getSource), "pay>:10,name:salary");
        assert.equal(renameApiFilterQuery("salary:REGEX:^salary", "employee", "employee", "salary", "pay", getSource), "pay:REGEX:^salary");
    });

    it("keeps the space after a comma and the forms of a condition", function () {
        assert.equal(renameApiFilterQuery("active:true, salary<:100", "employee", "employee", "salary", "pay", getSource), "active:true, pay<:100");
        assert.equal(renameApiFilterQuery("TYPE_int(salary)>:TYPE_int(10)", "employee", "employee", "salary", "pay", getSource), "TYPE_int(pay)>:TYPE_int(10)");
        assert.equal(renameApiFilterQuery("SOME(skill.salary:1)", "employee", "employee", "skill", "ability", getSource), "SOME(ability.salary:1)");
    });

    it("follows a relation to the resource of the field", function () {
        assert.equal(renameApiFilterQuery("team.budget:1", "employee", "team", "budget", "funds", getSource), "team.funds:1");
        // another resource with a property of that name
        assert.equal(renameApiFilterQuery("budget:1", "employee", "team", "budget", "funds", getSource), "budget:1");
        assert.equal(renameApiFilterQuery("salary:1", "team", "employee", "salary", "pay", getSource), "salary:1");
    });

    it("leaves a query without an operand as it is", function () {
        assert.equal(renameApiFilterQuery("salary", "employee", "employee", "salary", "pay", getSource), "salary");
    });
});

describe("api rename: settings of a key", function () {
    it("renames the field in the list of its resource", function () {
        const config = createConfig({ employee: createResource(null, { mode: "include", key: ["name", "salary"] }) });
        assert.deepEqual(renameApiConfigField(config, "employee", "salary", "pay", getSource).resource.employee!.property.key, ["name", "pay"]);
    });

    it("leaves the new id out wherever the old one is left out, and keeps the old one there", function () {
        const config = createConfig({ team: createResource(null, { mode: "exclude", key: ["salary"] }) }, { mode: "exclude", key: ["salary"] });
        const renamed = renameApiConfigField(config, "employee", "salary", "pay", getSource);
        assert.deepEqual(renamed.property.key, ["salary", "pay"]);
        assert.deepEqual(renamed.resource.team!.property.key, ["salary", "pay"]);
    });

    it("keeps no new property elsewhere", function () {
        const config = createConfig({ team: createResource(null, { mode: "include", key: ["salary"] }) }, { mode: "include", key: ["salary"] });
        assert.equal(renameApiConfigField(config, "employee", "salary", "pay", getSource), config);
    });

    it("renames the filter queries and returns the same object when nothing names the field", function () {
        const config = createConfig({ employee: createResource("salary>:10") });
        assert.equal(renameApiConfigField(config, "employee", "salary", "pay", getSource).resource.employee!.filter.query, "pay>:10");
        assert.equal(config.resource.employee!.filter.query, "salary>:10");
        assert.equal(renameApiConfigField(config, "employee", "bonus", "extra", getSource), config);
    });
});
