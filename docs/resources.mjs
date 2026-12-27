// writes docs/resources.md, the reference of every resource of hubsome, from the code: the tables, the api, the
// webhook catalog, the hooks, the components of the backend and member access. the texts the code does not hold
// (title, description, place in the backend, guide) are in resources.json next to this script. the same reference as
// data goes to docs/data/resources.json - one entry per resource, its texts in markdown - for a website that shows
// every resource on a page of its own
//
//   npm run docs:resources            writes docs/resources.md and docs/data/resources.json
//   npm run docs:resources -- --check fails when one of them is not up to date
//
// the release writes them into its commit (.releaserc.json) - the job docs of the pipeline only warns when the
// committed ones are behind the code
//
// the sources are read, not imported: importing them would start the cache and the database. node strips their
// types, imports become stand-ins, and only the values this script asks for are taken from a sandbox
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { stripTypeScriptTypes } from "node:module";
import { pathToFileURL } from "node:url";

const root = path.resolve(import.meta.dirname, "..");
const source = path.join(root, "app", "src", "scripts");
const target = path.join(root, "docs", "resources.md");
const targetData = path.join(root, "docs", "data", "resources.json");
const text = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "resources.json"), "utf8"));

// ----------
// reading the sources
// ----------

/** whatever an imported binding is asked for answers itself - calls, properties and `new` alike, never a promise */
const standIn = new Proxy(function () {}, {
    get: (_, key) => (key === "then" ? undefined : key === Symbol.toPrimitive ? () => "" : standIn),
    apply: () => standIn,
    construct: () => standIn
});

/** evaluates a module of hubsome without its imports and returns the named values (`default` for the default export) */
async function evaluate(file, names) {
    let code = stripTypeScriptTypes(fs.readFileSync(file, "utf8"), { mode: "strip" });
    const binding = [];
    code = code
        .replace(/^\s*import\s+([\s\S]*?)\s+from\s+["'][^"']+["'];?/gm, (_, clause) => {
            for (const part of clause.replace(/[{}]/g, ",").split(",").map(item => item.trim()).filter(Boolean)) {
                const match = part.match(/([A-Za-z_$][\w$]*)$/);
                if (match) {
                    binding.push(match[1]);
                }
            }
            return "";
        })
        .replace(/^\s*import\s+["'][^"']+["'];?/gm, "")
        .replace(/^export\s+default\s+/m, "__export.default = ")
        .replace(/^export\s+(?=(const|let|var|function|async|class)\b)/gm, "")
        .replace(/^export\s*\{[^}]*\};?/gm, "")
        .replace(/\bimport\.meta\b/g, "__meta");
    const collect = names
        .filter(name => name !== "default")
        .map(name => `__export.${name} = typeof ${name} === "undefined" ? undefined : ${name};`)
        .join("\n");
    const context = { __export: {}, __meta: { url: pathToFileURL(file).href, dirname: path.dirname(file), filename: file }, console, URL };
    for (const name of binding) {
        context[name] = standIn;
    }
    vm.createContext(context);
    await vm.runInContext(`(async () => {\n${code}\n${collect}\n})()`, context, { filename: file, timeout: 2000 });
    return context.__export;
}

function read(...segment) {
    return fs.readFileSync(path.join(source, ...segment), "utf8");
}

/** the tables of hubsome - every directory of the database layer with a definition */
async function readTables() {
    const table = {};
    for (const code of fs.readdirSync(path.join(source, "database")).sort()) {
        const file = path.join(source, "database", code, "setup.ts");
        if (!fs.existsSync(file)) {
            continue;
        }
        const { default: definition } = await evaluate(file, ["default"]);
        if (!definition?.column) {
            throw `the definition of ${code} has no columns`;
        }
        const shared = path.join(source, "database", code, "shared.ts");
        const sharedCode = fs.existsSync(shared) ? fs.readFileSync(shared, "utf8") : "";
        let link = [];
        if (/export const extendableResources\b/.test(sharedCode)) {
            link = (await evaluate(shared, ["extendableResources"])).extendableResources ?? [];
        }
        table[code] = {
            column: definition.column,
            // open for reading (the template context, members) - see shared/visibility
            visible: /export\s+(const|function|async function)\s+isVisible\b/.test(sharedCode),
            // member access rules may open it
            ruleable: /export const memberAccessAllowed\s*=\s*true/.test(sharedCode),
            link: link.map(item => ({ code: item.code, resource: item.resource }))
        };
    }
    return table;
}

/** the public hooks by name, and whether each records an event */
function readHooks() {
    const code = read("hook", "index.ts");
    const body = code.slice(code.indexOf("const hook = {"), code.indexOf("export default hook"));
    const internal = new Set(
        [...code.slice(code.indexOf("export const hookInternal")).split("]")[0].matchAll(/"([^"]+)"/g)].map(item => item[1])
    );
    const hook = [];
    for (const match of body.matchAll(/^\s*"([a-z0-9_-]+(?:\/[a-z0-9_-]+)+)":\s*(.*)$/gm)) {
        if (!internal.has(match[1])) {
            hook.push({ name: match[1], event: match[2].startsWith("withEvent(") });
        }
    }
    return hook;
}

/** the encrypted columns as `table.column`, with how much of them is encrypted */
function readEncrypted() {
    const setup = read("database", "setup", "encrypted.ts");
    const encrypted = new Map();
    // a whole column, or only in the rows of a condition
    for (const match of setup.matchAll(/convertColumn\(\s*client,\s*"(\w+)",\s*"(\w+)",[^,]+,\s*\w+(?:,\s*"([^"]+)")?\s*\)/g)) {
        const condition = match[3]?.match(/^(\w+) = TRUE$/);
        encrypted.set(`${match[1]}.${match[2]}`, match[3]
            ? `stored encrypted when ${condition ? code(condition[1]) + " is on" : code(match[3])}`
            : "stored encrypted");
    }
    // the secrets inside a json column
    for (const match of setup.matchAll(/SELECT [^"]*?\b(\w+) AS data FROM (\w+)/g)) {
        encrypted.set(`${match[2]}.${match[1]}`, "its secrets stored encrypted");
    }
    return encrypted;
}

// ----------
// writing the reference
// ----------

const groupOrder = text.group.map(item => item.code);

function slug(title) {
    return title.toLowerCase().replace(/[^a-z0-9\s-]/g, "").trim().replace(/\s+/g, "-");
}

function code(value) {
    return `\`${value}\``;
}

function list(values) {
    return values.map(code).join(", ");
}

/** the type of a column in words */
function describeType(name, column) {
    const type = column.type.toUpperCase();
    if (column.editor) {
        return "cards of the editor";
    }
    if (type === "VARCHAR(36)" && (name === "uuid" || name.endsWith("_uuid"))) {
        return "uuid";
    }
    if (type === "VARCHAR(36)" && /^(created|updated)_by$/.test(name)) {
        return "uuid of who did it";
    }
    const length = type.match(/^VARCHAR\((\d+)\)$/);
    if (length) {
        return `text, up to ${length[1]}`;
    }
    if (type === "TEXT") {
        return "text";
    }
    if (type === "BOOLEAN" || type === "TINYINT(1)") {
        return "boolean";
    }
    if (/^(TINYINT|SMALLINT|INT|INTEGER|BIGINT)\b/.test(type)) {
        return "integer";
    }
    if (type.startsWith("DECIMAL")) {
        return "decimal";
    }
    if (type === "JSONB" || type === "JSON") {
        return "json";
    }
    if (type === "TIMESTAMP" || type === "DATETIME") {
        return "date and time";
    }
    if (type === "DATE") {
        return "date";
    }
    return column.type.toLowerCase();
}

function describeDefault(column) {
    const value = column.default;
    if (value === undefined || value === null || column.auto_increment) {
        return "";
    }
    if (value === "CURRENT_TIMESTAMP") {
        return "now";
    }
    if (describeType("", column) === "boolean") {
        return code(Boolean(Number(value)));
    }
    const shown = typeof value === "string" ? value : JSON.stringify(value);
    return code(shown.length > 40 ? `${shown.slice(0, 37)}…` : shown);
}

function describeColumn(table, name, column, encrypted, isSensitive) {
    const note = [];
    if (name === "uuid") {
        return "set by hubsome";
    }
    if (column.required && !column.auto_increment && column.default === undefined) {
        note.push("required");
    }
    if (column.unique && name !== "uuid") {
        note.push("unique");
    }
    if (column.localize) {
        note.push("translated");
    }
    if (column.editor) {
        note.push(`served with its html as ${code(`${name}_html`)}, its css and js as ${code(`${name}_css`)} and ${code(`${name}_js`)}`);
    }
    if (column.on_update || column.default === "CURRENT_TIMESTAMP" || /^(created|updated)_by$/.test(name)) {
        note.push("set by hubsome");
    }
    if (encrypted.has(`${table}.${name}`)) {
        note.push(encrypted.get(`${table}.${name}`));
    }
    if (isSensitive(name)) {
        note.push("never in an answer of the API");
    }
    return note.join(", ");
}

function describeComponent(resource, info, pageComponent) {
    if (info.component) {
        return info.component;
    }
    if (/^(No page|Inside)/.test(info.backend) || resource === "shared") {
        return null;
    }
    // the first segment of the address of its page in the backend - the code, unless resources.json names another
    const page = info.page ?? resource;
    if (!(page in pageComponent)) {
        return `component ${code("setting")}`;
    }
    const component = pageComponent[page];
    return component ? `component ${component.map(code).join(" or ")}` : "every user";
}

function describeAccess(resource, table, info) {
    if (info.access) {
        return info.access;
    }
    const published = "published" in table.column ? " Only published items leave the backend." : "";
    if (table.visible) {
        return `Open for reading: themes and members see the items that are visible to them.${published}`;
    }
    if (table.ruleable) {
        return `Closed until member access rules open it.${published}`;
    }
    return "Never reaches a template, a member or member access rules.";
}

function describeApi(resource, info, apiNative) {
    if (info.api) {
        return info.api;
    }
    const entry = apiNative.find(item => item.code === resource);
    if (!entry) {
        return "Not served by the API.";
    }
    const action = entry.action.join(", ");
    return `${code(`/api/${resource}`)} - ${action}${entry.admin ? "; the key needs Administration" : ""}`;
}

function describeEvents(resource, info, catalog) {
    if (info.events) {
        return info.events;
    }
    const entry = catalog.find(([code]) => code === resource);
    return entry ? list(entry[1].map(action => `${resource}.${action}`)) : "None in the catalog of the webhooks.";
}

async function render() {
    const table = await readTables();
    const hook = readHooks();
    const encrypted = readEncrypted();
    const { apiNativeResource } = await evaluate(path.join(source, "api", "native.ts"), ["apiNativeResource"]);
    const { catalogCore } = await evaluate(path.join(source, "webhook", "catalog.ts"), ["catalogCore"]);
    const { pageComponent } = await evaluate(path.join(source, "session", "backend-access.ts"), ["pageComponent"]);
    const { isSensitive } = await evaluate(path.join(source, "hook", "event", "shared.ts"), ["isSensitive"]);
    for (const [name, value] of Object.entries({ apiNativeResource, catalogCore, pageComponent, isSensitive })) {
        if (!value) {
            throw `${name} could not be read from the code - did it move or get renamed?`;
        }
    }

    // every table needs its texts, and every text a table - a new resource can not slip by
    const missing = Object.keys(table).filter(code => !text.resource[code]);
    const unknown = Object.keys(text.resource).filter(code => !table[code]);
    if (missing.length > 0 || unknown.length > 0) {
        throw [
            missing.length > 0 ? `describe in resources.json: ${missing.join(", ")}` : "",
            unknown.length > 0 ? `not a resource of hubsome (any more): ${unknown.join(", ")}` : ""
        ].filter(Boolean).join("; ");
    }

    const titleOf = Object.fromEntries(Object.entries(text.resource).map(([code, info]) => [code, info.title]));
    // the reference as data: the groups and every resource as the markdown shows it
    const data = {
        comment: "generated from the code of hubsome by docs/resources.mjs - change resources.json next to it or the code, not this file",
        intro: text.intro,
        reading: [],
        group: text.group.map(group => ({ code: group.code, title: group.title, anchor: slug(group.title) })),
        resource: []
    };
    const out = [];
    out.push("# Resources", "");
    out.push("<!-- generated from the code of hubsome by docs/resources.mjs - change resources.json next to it or the code, not this file -->", "");
    for (const paragraph of text.intro) {
        out.push(paragraph, "");
    }
    out.push("## Contents", "");
    out.push(`1. [Reading an entry](#reading-an-entry)`);
    text.group.forEach((group, index) => out.push(`${index + 2}. [${group.title}](#${slug(group.title)})`));
    out.push("");

    out.push("## Reading an entry", "");
    const readingStart = out.length;
    out.push("- **Code:** the name of the resource in the API, in hooks, events and member access rules.");
    out.push("- **In the backend:** where it is managed, and the component of a role that opens it (see [roles.md](roles.md)).");
    out.push("- **API:** the endpoint for API keys and the actions it offers - a key still needs the permission of each (see [api.md](api.md)).");
    out.push("- **Themes and members:** whether its items reach the template context and the member API (see [member-access.md](member-access.md)).");
    out.push("- **Linked to:** the fields that hold other items - read and written with the item, as lists of uuids.");
    out.push("- **Hooks:** what listeners and extensions call to change it; the ones marked with \\* record an event. Their signatures and what they do are in [hooks.md](hooks.md).");
    out.push("- **Events:** what a webhook can subscribe to (see [integrations.md](integrations.md#webhooks)).");
    out.push("- **Fields:** the columns of its table. Fields set up in the backend come on top. \"Never in an answer of the API\" marks a secret, which the history of the events redacts as well.");
    data.reading = out.slice(readingStart).map(line => line.replace(/^- /, ""));
    out.push("");

    for (const group of text.group) {
        out.push(`## ${group.title}`, "");
        const member = Object.entries(text.resource).filter(([, info]) => info.group === group.code);
        out.push(member.map(([, info]) => `[${info.title}](#${slug(info.title)})`).join(" · "), "");
        for (const [resource, info] of member) {
            const own = table[resource];
            out.push(`### ${info.title}`, "");
            out.push(info.description, "");
            const component = describeComponent(resource, info, pageComponent);
            const entry = {
                code: info.code ?? resource,
                resource,
                title: info.title,
                anchor: slug(info.title),
                group: group.code,
                description: info.description,
                backend: `${info.backend}${component ? ` - ${component}` : ""}`,
                guide: info.guide ?? null,
                api: describeApi(resource, info, apiNativeResource),
                access: describeAccess(resource, own, info),
                link: own.link.map(item => ({ code: item.code, resource: item.resource, title: titleOf[item.resource] ?? null })),
                hook: [],
                events: describeEvents(resource, info, catalogCore),
                note: info.note ?? [],
                field: []
            };
            data.resource.push(entry);
            out.push(`- **Code:** ${code(info.code ?? resource)}`);
            out.push(`- **In the backend:** ${info.backend}${component ? ` - ${component}` : ""}`);
            if (info.guide) {
                out.push(`- **Guide:** [${info.guide.split("#")[0]}](${info.guide})`);
            }
            out.push(`- **API:** ${describeApi(resource, info, apiNativeResource)}`);
            out.push(`- **Themes and members:** ${describeAccess(resource, own, info)}`);
            if (own.link.length > 0) {
                out.push(`- **Linked to:** ${own.link.map(item => {
                    const title = titleOf[item.resource];
                    return `${code(item.code)} (${title ? `[${title}](#${slug(title)})` : item.resource})`;
                }).join(", ")}`);
            }
            const ownHook = hook
                .filter(item => item.name.startsWith(`${resource}/`))
                .sort((a, b) => a.name.localeCompare(b.name));
            entry.hook = ownHook.map(item => ({ name: item.name, event: Boolean(item.event) }));
            out.push(`- **Hooks:** ${ownHook.length > 0 ? `${ownHook.map(item => `${code(item.name)}${item.event ? "\\*" : ""}`).join(", ")} - [in detail](hooks.md#${slug(info.title)})` : "none of its own"}`);
            out.push(`- **Events:** ${describeEvents(resource, info, catalogCore)}`);
            for (const note of info.note ?? []) {
                out.push(`- **Note:** ${note}`);
            }
            out.push("");
            out.push("| Field | Type | Default | Notes |", "|---|---|---|---|");
            for (const [name, column] of Object.entries(own.column)) {
                if (column.auto_increment || info.field?.[name] === null) {
                    continue;
                }
                const field = { name, type: describeType(name, column), default: describeDefault(column), note: describeColumn(resource, name, column, encrypted, isSensitive) };
                entry.field.push(field);
                out.push(`| ${code(name)} | ${field.type} | ${field.default} | ${field.note} |`);
            }
            // fields the table gets at runtime, described in resources.json
            for (const [name, field] of Object.entries(info.field ?? {})) {
                if (field && !(name in own.column)) {
                    entry.field.push({ name, type: field.type, default: field.default ? code(field.default) : "", note: field.note ?? "" });
                    out.push(`| ${code(name)} | ${field.type} | ${field.default ? code(field.default) : ""} | ${field.note ?? ""} |`);
                }
            }
            out.push("");
        }
    }
    return { content: `${out.join("\n").trimEnd()}\n`, data: `${JSON.stringify(data, null, 4)}\n` };
}

const { content, data } = await render();
if (process.argv.includes("--check")) {
    const current = fs.existsSync(target) ? fs.readFileSync(target, "utf8") : "";
    const currentData = fs.existsSync(targetData) ? fs.readFileSync(targetData, "utf8") : "";
    if (current !== content || currentData !== data) {
        console.error("[docs:resources] docs/resources.md or docs/data/resources.json is not up to date - run npm run docs:resources and commit them");
        process.exit(1);
    }
    console.log("[docs:resources] docs/resources.md and docs/data/resources.json are up to date");
} else {
    fs.writeFileSync(target, content);
    fs.mkdirSync(path.dirname(targetData), { recursive: true });
    fs.writeFileSync(targetData, data);
    console.log(`[docs:resources] docs/resources.md and docs/data/resources.json written - ${Object.keys(text.resource).length} resources`);
}
