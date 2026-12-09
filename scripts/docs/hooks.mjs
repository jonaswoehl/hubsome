// writes docs/hooks.md, the reference of every hook listeners and extensions are handed, from the code: the names,
// the signatures and the events the hooks record. what the code does not say (what a hook does, what it returns and
// throws) is in hooks.json next to this script. `<resource>/create|update|delete` of a resource of resources.json
// get a text of their own from it, unless hooks.json has one. the same reference as data goes to docs/data/hooks.json
// - one entry per hook, its texts in markdown - for a website that shows every hook on a page of its own.
//
// every type of @hubsome/types a signature names links to docs/types.md (data: docs/data/types.json), which shows its
// declaration from app/src/types - with the types it refers to, so that a reader can follow e.g. Article to ArticleRaw.
// a hook with an example in examples/*.ts (`// #region <hook>` … `// #endregion`) shows it; the examples are checked
// by the compiler (npm run docs:examples), so that they can not fall behind the signatures. a hook that changes only
// what it is given - unlike the update hooks, which write the whole item - is marked `partial: true` in hooks.json
// and gets a note saying so
//
//   npm run docs:hooks            writes docs/hooks.md, docs/types.md and their data
//   npm run docs:hooks -- --check fails when one of them is not up to date
//
// the release writes them into its commit (.releaserc.json) - the job docs of the pipeline only warns when the
// committed ones are behind the code
//
// the sources are read as text, nothing of hubsome is imported or run
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..", "..");
const source = path.join(root, "app", "src", "scripts");
const target = path.join(root, "docs", "hooks.md");
const targetData = path.join(root, "docs", "data", "hooks.json");
const targetType = path.join(root, "docs", "types.md");
const targetTypeData = path.join(root, "docs", "data", "types.json");
const text = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "hooks.json"), "utf8"));
const resource = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "resources.json"), "utf8")).resource;

// ----------
// reading the signatures
// ----------

/** steps over a string literal starting at index, returns the index of its closing quote */
function skipString(value, index) {
    const quote = value[index];
    for (index++; index < value.length && value[index] !== quote; index++) {
        if (value[index] === "\\") {
            index++;
        }
    }
    return index;
}

/** calls visit(char, index, depth) for every char outside of strings, with `=>` stepped over */
function scan(value, from, visit) {
    let depth = 0;
    for (let index = from; index < value.length; index++) {
        const char = value[index];
        if (char === "=" && value[index + 1] === ">") {
            index++;
            continue;
        }
        if (char === '"' || char === "'" || char === "`") {
            index = skipString(value, index);
            continue;
        }
        if ("([{<".includes(char)) {
            depth++;
        } else if (")]}>".includes(char)) {
            depth--;
        }
        if (visit(char, index, depth) === false) {
            return index;
        }
    }
    return -1;
}

function splitTop(value, separator) {
    const part = [];
    let from = 0;
    scan(value, 0, function (char, index, depth) {
        if (char === separator && depth === 0) {
            part.push(value.slice(from, index));
            from = index + 1;
        }
    });
    part.push(value.slice(from));
    return part.map(item => item.trim()).filter(Boolean);
}

function indexTop(value, separator) {
    let found = -1;
    scan(value, 0, function (char, index, depth) {
        if (char === separator && depth === 0) {
            found = index;
            return false;
        }
    });
    return found;
}

const clean = value => value
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/[^\n]*/g, "")
    .replace(/\s+/g, " ")
    .replace(/\s*;\s*}/g, " }")
    .replace(/\(\s+/g, "(")
    .replace(/\s+\)/g, ")")
    .trim();

function readParameter(value) {
    value = clean(value);
    const assign = indexTop(value, "=");
    const head = assign < 0 ? value : value.slice(0, assign).trim();
    const colon = indexTop(head, ":");
    const name = (colon < 0 ? head : head.slice(0, colon)).trim();
    return {
        name: name.replace(/\?$/, ""),
        optional: name.endsWith("?") || assign >= 0,
        type: colon < 0 ? "" : head.slice(colon + 1).trim()
    };
}

/** the generics, parameters and return type of a function - the default export, or the export named `name` */
function readSignature(code, name) {
    // the last declaration - after the overloads, the implementation with the signature that covers them all
    const pattern = name ? new RegExp(`export (async\\s+)?function ${name}\\b`, "g") : /export default (async\s+)?function\b/g;
    const start = [...code.matchAll(pattern)].at(-1)?.index ?? -1;
    if (start < 0) {
        return null;
    }
    let index = code.indexOf("function", start) + "function".length;
    const skipSpace = () => {
        while (/\s/.test(code[index])) {
            index++;
        }
    };
    const enclosed = () => {
        const from = index;
        const end = scan(code, index, (_, __, depth) => depth !== 0);
        index = end + 1;
        return code.slice(from + 1, end);
    };
    skipSpace();
    while (/[\w$]/.test(code[index])) {
        index++;
    }
    skipSpace();
    const generic = code[index] === "<" ? clean(enclosed()) : "";
    skipSpace();
    // the comments first - a doc comment of a parameter may hold commas
    const parameter = splitTop(clean(enclosed()), ",").map(readParameter);
    skipSpace();
    let returns = "";
    if (code[index] === ":") {
        const end = scan(code, index + 1, (char, _, depth) => !(char === "{" && depth === 1));
        returns = clean(code.slice(index + 1, end));
    }
    return { generic, parameter, returns };
}

/** the module of a hook - and the function in it, where the hook hands on one of another module (`export default a.b.c`) */
function readHookSignature(file) {
    const code = fs.readFileSync(file, "utf8");
    const handed = code.match(/^export default (\w+)\.(\w+)\.(\w+);?\s*$/m);
    if (handed) {
        const other = path.join(source, handed[1], `${handed[2]}.ts`);
        return { ...readSignature(fs.readFileSync(other, "utf8"), handed[3]), file: other };
    }
    return { ...readSignature(code), file };
}

// ----------
// the types of a signature that @hubsome/types does not export - shown with their definition
// ----------

/** every name the package @hubsome/types exports, following its re-exports */
function readTypesExported() {
    const name = new Set();
    const seen = new Set();
    (function walk(file) {
        if (seen.has(file) || !fs.existsSync(file)) {
            return;
        }
        seen.add(file);
        const code = fs.readFileSync(file, "utf8");
        for (const match of code.matchAll(/export\s+(?:declare\s+)?(?:type|interface|enum|class|const)\s+(\w+)/g)) {
            name.add(match[1]);
        }
        for (const match of code.matchAll(/export\s*(?:type\s*)?\{([^}]*)\}/g)) {
            for (const item of match[1].split(",")) {
                name.add(item.trim().split(/\s+as\s+/).pop());
            }
        }
        for (const match of code.matchAll(/export\s+\*\s+from\s+"(\.[^"]+)"/g)) {
            walk(path.resolve(path.dirname(file), match[1].replace(/\.js$/, ".ts")));
        }
    })(path.join(root, "app", "src", "types", "index.ts"));
    return name;
}

const typeExported = readTypesExported();
const typeBuiltin = new Set(["Promise", "Record", "Partial", "Required", "Readonly", "Omit", "Pick", "Extract", "Exclude", "NonNullable", "Awaited", "Parameters", "ReturnType", "Array", "Map", "Set", "Date", "Error", "Buffer", "Uint8Array"]);

/** the module a name is imported from in a file, as a path - only modules of hubsome */
function importedFrom(file, name) {
    const code = fs.readFileSync(file, "utf8");
    for (const match of code.matchAll(/import\s+(?:type\s+)?\{([^}]*)\}\s+from\s+"([^"]+)"/g)) {
        if (!match[1].split(",").some(item => item.trim().replace(/^type\s+/, "").split(/\s+as\s+/).pop() === name)) {
            continue;
        }
        const target = match[2].startsWith("@src/")
            ? path.join(root, "app", "src", match[2].slice(5))
            : match[2].startsWith(".") ? path.resolve(path.dirname(file), match[2]) : null;
        return target ? target.replace(/\.js$/, ".ts") : null;
    }
    return null;
}

/** the declaration of a type in a file, or in the module of hubsome it is imported from - without its comments */
function readTypeDeclaration(file, name, depth = 0) {
    if (!file || !fs.existsSync(file) || depth > 2) {
        return null;
    }
    const code = fs.readFileSync(file, "utf8");
    const start = code.search(new RegExp(`^(export\\s+)?(type|interface)\\s+${name}\\b`, "m"));
    if (start < 0) {
        return readTypeDeclaration(importedFrom(file, name), name, depth + 1);
    }
    const from = code.indexOf(code.slice(start).match(/(type|interface)/)[0], start);
    let end;
    if (code.slice(from).startsWith("interface")) {
        const open = code.indexOf("{", from);
        end = scan(code, open, (char, _, depth) => !(char === "}" && depth === 0)) + 1;
    } else {
        end = scan(code, from, (char, _, depth) => !(char === ";" && depth === 0));
        end = end < 0 ? code.indexOf("\n\n", from) : end + 1;
    }
    const declaration = code.slice(from, end)
        .replace(/\/\*[\s\S]*?\*\/\s*/g, "")
        .replace(/[ \t]*\/\/[^\n]*/g, "")
        .split("\n")
        .filter(line => line.trim() !== "")
        .join("\n");
    return declaration;
}

/** the declarations of the types of a signature that @hubsome/types does not export, as far as hubsome defines them */
function readLocalTypes(signature) {
    const text = [...signature.parameter.map(item => item.type), signature.returns].join(" ");
    const declaration = [];
    for (const name of new Set([...text.matchAll(/\b([A-Z]\w+)\b/g)].map(item => item[1]))) {
        if (typeExported.has(name) || typeBuiltin.has(name) || name.length === 1) {
            continue;
        }
        const found = readTypeDeclaration(signature.file, name);
        if (found) {
            declaration.push(found);
        }
    }
    return declaration;
}

// ----------
// the reference of the types - every type of @hubsome/types a signature names, and the ones those refer to
// ----------

/** the code with its comments blanked out - same length and lines, so the indexes of both match */
function maskComments(value) {
    let out = "";
    for (let index = 0; index < value.length; index++) {
        const char = value[index];
        if (char === '"' || char === "'" || char === "`") {
            const end = skipString(value, index);
            out += value.slice(index, end + 1);
            index = end;
        } else if (char === "/" && value[index + 1] === "*") {
            const end = value.indexOf("*/", index + 2);
            const stop = end < 0 ? value.length : end + 2;
            out += value.slice(index, stop).replace(/[^\n]/g, " ");
            index = stop - 1;
        } else if (char === "/" && value[index + 1] === "/") {
            const end = value.indexOf("\n", index);
            const stop = end < 0 ? value.length : end;
            out += " ".repeat(stop - index);
            index = stop - 1;
        } else {
            out += char;
        }
    }
    return out;
}

/** the text of a doc comment, up to its first tag */
function readDocComment(value) {
    return value
        .replace(/^\/\*\*|\*\/$/g, "")
        .split("\n")
        .map(line => line.replace(/^\s*\*\s?/, "").trim())
        .join("\n")
        .split(/\n@\w+/)[0]
        .replace(/\s+/g, " ")
        .trim();
}

/** the names a piece of code refers to that are types of the reference */
function typeNamesOf(value, known) {
    return [...new Set([...value.matchAll(/\b([A-Z]\w+)\b/g)].map(item => item[1]))].filter(name => known.has(name));
}

/** every type @hubsome/types declares - its declaration with the comments of its properties, and its own doc comment */
function readTypeIndex() {
    const code = fs.readFileSync(path.join(root, "app", "src", "types", "index.ts"), "utf8");
    const masked = maskComments(code);
    const index = new Map();
    for (const match of masked.matchAll(/^export\s+(?:declare\s+)?(type|interface)\s+(\w+)/gm)) {
        const [, kind, name] = match;
        const from = match.index + match[0].indexOf(kind);
        let end;
        if (kind === "interface") {
            const open = scan(masked, from, char => char !== "{");
            end = scan(masked, open, (char, _, depth) => !(char === "}" && depth === 0)) + 1;
        } else {
            // the `;` that ends it - or, where it has none, the end of its last line: the next one is not indented
            // and goes on with neither `|` nor `&`
            const stop = scan(masked, from, (char, index, depth) =>
                !(depth === 0 && (char === ";" || (char === "\n" && /[^\s|&]/.test(masked[index + 1] ?? "x")))));
            end = stop < 0 ? masked.length : stop + (masked[stop] === ";" ? 1 : 0);
            // without the comment of the next declaration, blanked in the masked code
            end = from + masked.slice(from, end).trimEnd().length;
        }
        const before = code.slice(0, match.index).trimEnd();
        const comment = before.endsWith("*/") ? before.slice(before.lastIndexOf("/**")) : "";
        index.set(name, {
            name,
            description: comment ? readDocComment(comment) : null,
            declaration: code.slice(from, end).trim(),
            refer: masked.slice(from + kind.length + 1 + name.length, end)
        });
    }
    for (const entry of index.values()) {
        entry.refer = typeNamesOf(entry.refer, index).filter(name => name !== entry.name);
    }
    return index;
}

const typeIndex = readTypeIndex();

/** the types of the reference a signature names - of its parameters and what it returns */
function signatureTypes(signature, replacement) {
    const text = replacement ?? [signature.generic, ...signature.parameter.map(item => item.type), signature.returns].join(" ");
    return typeNamesOf(text, typeIndex);
}

/** the anchor of a hook in hooks.md - `cart/set-article` → `cart-set-article` */
function hookAnchor(name) {
    return name.replace(/[^a-z0-9]+/g, "-");
}

// ----------
// the examples - typescript checked by the compiler (scripts/docs/examples), one `// #region <hook>` each
// ----------

const exampleDirectory = path.join(import.meta.dirname, "examples");

function readExamples() {
    const example = new Map();
    for (const name of fs.readdirSync(exampleDirectory).filter(item => item.endsWith(".ts")).sort()) {
        const code = fs.readFileSync(path.join(exampleDirectory, name), "utf8");
        for (const match of code.matchAll(/^([ \t]*)\/\/ #region ([a-z0-9_/-]+)\n([\s\S]*?)^[ \t]*\/\/ #endregion/gm)) {
            const [, indent, hook, body] = match;
            if (example.has(hook)) {
                throw `the example of ${hook} is in examples twice`;
            }
            const line = body.trimEnd().split("\n").map(item => (item.startsWith(indent) ? item.slice(indent.length) : item));
            example.set(hook, line.join("\n"));
        }
    }
    return example;
}

// ----------
// reading the hooks
// ----------

function readHooks() {
    const code = fs.readFileSync(path.join(source, "hook", "index.ts"), "utf8");
    const file = Object.fromEntries(
        [...code.matchAll(/^import (\w+) from "\.\/(.+?)\.js";/gm)].map(match => [match[1], `${match[2]}.ts`])
    );
    const body = code.slice(code.indexOf("const hook = {"), code.indexOf("export const hookInternal"));
    const internal = new Set(
        [...code.slice(code.indexOf("export const hookInternal")).split("]")[0].matchAll(/"([^"]+)"/g)].map(item => item[1])
    );
    const hook = [];
    for (const match of body.matchAll(/^\s*"([a-z0-9_-]+(?:\/[a-z0-9_-]+)+)":\s*(.*?),?\s*$/gm)) {
        const [, name, expression] = match;
        if (internal.has(name)) {
            continue;
        }
        const identifier = [...expression.matchAll(/\b([a-z]\w*)\b/g)].map(item => item[1]).filter(item => file[item]).at(-1);
        if (!identifier) {
            throw `the module of the hook ${name} could not be found`;
        }
        const signature = readHookSignature(path.join(source, "hook", file[identifier]));
        if (!signature) {
            throw `the signature of the hook ${name} could not be read`;
        }
        const wrapped = readEvent(expression);
        const own = readOwnEvents(path.join(source, "hook", file[identifier]));
        hook.push({
            name,
            signature,
            type: readLocalTypes(signature),
            typeReference: signatureTypes(signature, text.hook[name]?.signature),
            event: [...(wrapped ? [wrapped] : []), ...own]
        });
    }
    return hook;
}

/**
 * the events a hook records itself, as the catalog of the webhooks names them (`page.share.create`): `recordEvent({
 * resource, event })`, or `recordEvent(resource, uuid, event)` of the second factors. a resource of the arguments is
 * written as a placeholder
 */
function readOwnEvents(file) {
    const code = fs.readFileSync(file, "utf8");
    const event = [];
    const add = (resource, action) => {
        const literal = resource.match(/^"(\w+)"$/)?.[1];
        const name = `${literal ?? (/resourceCode/.test(resource) ? "<code>" : "<resource>")}.${action.replaceAll("/", ".")}`;
        if (!event.some(item => item.code === name)) {
            event.push({ code: name });
        }
    };
    for (const match of code.matchAll(/recordEvent\(\s*\{([\s\S]*?)\}\s*(?:,|\))/g)) {
        const resource = match[1].match(/(?:^|[\s,{])resource:\s*([^,\n]+)/)?.[1]?.trim()
            ?? (/(?:^|[\s,{])resource\s*(?:,|$)/m.test(match[1]) ? "resource" : null);
        const action = match[1].match(/(?:^|[\s,{])event:\s*"([^"]+)"/)?.[1];
        if (resource && action) {
            add(resource, action);
        }
    }
    for (const match of code.matchAll(/recordEvent\(\s*(\w+),\s*\w+,\s*"([^"]+)"\s*\)/g)) {
        add(match[1], match[2]);
    }
    return event;
}

/** the event a hook records - `withEvent("<action>", { resource: "<code>" } …)` */
function readEvent(expression) {
    const action = expression.match(/^withEvent\("(\w+)"/)?.[1];
    if (!action) {
        return null;
    }
    if (/settingEvent\(/.test(expression)) {
        return { code: `setting.${action}` };
    }
    const code = expression.match(/resource:\s*"(\w+)"/)?.[1];
    if (code) {
        return { code: `${code}.${action}` };
    }
    // a hook that serves the custom resources on its template as well - recorded as the resource it was called for
    const template = /resource:\s*memberResource\b/.test(expression)
        ? "member"
        : expression.match(/resource:[^}]*\?\?\s*"(\w+)"/)?.[1];
    if (!template) {
        throw `the event of the hook in ${expression} could not be read`;
    }
    return { code: `${template}.${action}`, other: `<code>.${action}`, template };
}

// ----------
// writing the reference
// ----------

function slug(title) {
    return title.toLowerCase().replace(/[^a-z0-9\s-]/g, "").trim().replace(/\s+/g, "-");
}

function code(value) {
    return `\`${value}\``;
}

/** an object type of a long line with one property per line - nested ones as well, when they are long themselves */
function expandObject(value, indent) {
    let out = "";
    for (let index = 0; index < value.length; index++) {
        const char = value[index];
        if (char === '"' || char === "'" || char === "`") {
            const end = skipString(value, index);
            out += value.slice(index, end + 1);
            index = end;
            continue;
        }
        if (char !== "{") {
            out += char;
            continue;
        }
        const end = scan(value, index, (_, __, depth) => depth !== 0);
        const inner = value.slice(index + 1, end).trim();
        if (inner.length < 50) {
            out += value.slice(index, end + 1);
        } else {
            const property = splitTop(inner, ";").map(item => `${indent}    ${expandObject(item, `${indent}    `)};`);
            out += `{\n${property.join("\n")}\n${indent}}`;
        }
        index = end;
    }
    return out;
}

/** the call of a hook as a reader writes it, one parameter per line when it gets long */
function formatCall(name, signature, replacement) {
    const head = `utility.hook["${name}"]${signature.generic ? `<${signature.generic}>` : ""}`;
    let parameter;
    let returns;
    if (replacement) {
        // a signature of hooks.json - "(a: A, b?: B): R", split like one read from the code
        const end = scan(replacement, 0, (_, __, depth) => depth !== 0);
        parameter = splitTop(replacement.slice(1, end), ",");
        returns = replacement.slice(end + 1).trim();
    } else {
        parameter = signature.parameter.map(item => `${item.name}${item.optional ? "?" : ""}${item.type ? `: ${item.type}` : ""}`);
        returns = signature.returns ? `: ${signature.returns}` : "";
    }
    const line = `${head}(${parameter.join(", ")})${returns}`;
    if (line.length <= 100 || parameter.length === 0) {
        return line;
    }
    const long = item => (item.length > 96 ? expandObject(item, "    ") : item);
    return `${head}(\n${parameter.map(item => `    ${long(item)}`).join(",\n")}\n)${returns.length > 96 ? expandObject(returns, "") : returns}`;
}

const templateText = {
    create: title => `Creates an item of ${title} from the fields given and returns it.`,
    // the update hooks of hubsome write the whole item - what is left out is emptied or set to its default
    update: title => `Saves an item of ${title}, found by its \`uuid\`, and returns it. Pass the whole item: a field left out is emptied or set to its default.`,
    delete: title => `Deletes an item of ${title} by its uuid.`
};

/** the note of a hook marked `partial` in hooks.json - the data carries the flag, a website words it itself */
const partialText = "Changes only what is given - a property left out keeps its value. Unlike the update hooks, which write the whole item, the item need not be read first.";

/** the section of a hook: its first segment, titled by the resource of that code or by hooks.json */
function sectionOf(name) {
    const prefix = name.split("/")[0];
    const own = text.prefix[prefix];
    const info = resource[prefix];
    if (!own && !info) {
        throw `the hooks of ${prefix} have no section - add it to prefix in hooks.json`;
    }
    return {
        prefix,
        title: own?.title ?? info.title,
        group: own?.group ?? text.groupOfResource[info.group],
        resource: info ? prefix : null,
        intro: own?.intro ?? null
    };
}

function render() {
    const hook = readHooks();
    const examples = readExamples();
    /** type → the hooks that name it */
    const typeUsed = new Map();

    // every hook needs its text, and every text a hook - a new hook can not slip by
    const isTemplate = item => {
        const segment = item.name.split("/");
        return segment.length === 2 && segment[1] in templateText && segment[0] in resource;
    };
    const missing = hook.filter(item => !isTemplate(item) && !text.hook[item.name]).map(item => item.name);
    const unknown = Object.keys(text.hook).filter(name => !hook.some(item => item.name === name));
    if (missing.length > 0 || unknown.length > 0) {
        throw [
            missing.length > 0 ? `describe in hooks.json: ${missing.join(", ")}` : "",
            unknown.length > 0 ? `not a public hook of hubsome (any more): ${unknown.join(", ")}` : ""
        ].filter(Boolean).join("; ");
    }

    // the sections in the order of the groups, then of resources.json, then of the prefixes of hooks.json
    const order = [...Object.keys(resource), ...Object.keys(text.prefix)];
    const section = new Map();
    for (const item of hook) {
        const info = sectionOf(item.name);
        if (!section.has(info.prefix)) {
            section.set(info.prefix, { ...info, hook: [] });
        }
        section.get(info.prefix).hook.push(item);
    }
    const sorted = [...section.values()].sort((a, b) => order.indexOf(a.prefix) - order.indexOf(b.prefix));

    // the reference as data: the groups, the sections in their order and every hook as the markdown shows it
    const data = {
        comment: "generated from the code of hubsome by scripts/docs/hooks.mjs - change hooks.json next to it or the code, not this file",
        intro: text.intro,
        group: text.group.map(group => ({ code: group.code, title: group.title, anchor: slug(group.title), intro: group.intro ?? null })),
        section: [],
        hook: []
    };
    const out = [];
    out.push("# Hooks", "");
    out.push("<!-- generated from the code of hubsome by scripts/docs/hooks.mjs - change hooks.json next to it or the code, not this file -->", "");
    for (const paragraph of text.intro) {
        out.push(paragraph, "");
    }
    out.push("## Contents", "");
    text.group.forEach((group, index) => out.push(`${index + 1}. [${group.title}](#${slug(group.title)})`));
    out.push("");

    for (const group of text.group) {
        const member = sorted.filter(item => item.group === group.code);
        if (member.length === 0) {
            continue;
        }
        out.push(`## ${group.title}`, "");
        if (group.intro) {
            out.push(group.intro, "");
        }
        out.push(member.map(item => `[${item.title}](#${slug(item.title)})`).join(" · "), "");
        for (const item of member) {
            data.section.push({ code: item.prefix, title: item.title, anchor: slug(item.title), group: group.code, resource: item.resource, intro: item.intro });
            out.push(`### ${item.title}`, "");
            if (item.intro) {
                out.push(item.intro, "");
            }
            if (item.resource) {
                out.push(`The fields, the API and the events of ${item.title.toLowerCase()} are in [resources.md](resources.md#${slug(item.title)}).`, "");
            }
            for (const entry of item.hook.sort((a, b) => a.name.localeCompare(b.name))) {
                const own = text.hook[entry.name] ?? {};
                const action = entry.name.split("/")[1];
                // the events recorded deeper than the module of the hook itself are named in hooks.json
                entry.event.push(...(own.event ?? []).filter(name => !entry.event.some(item => item.code === name)).map(name => ({ code: name })));
                const event = entry.event.length > 0
                    ? ` - records ${entry.event.map(item => `${code(item.code)}${item.other ? ` (${code(item.other)} for a resource on the ${item.template} template)` : ""}`).join(", ")}`
                    : "";
                out.push(`<a id="${hookAnchor(entry.name)}"></a>`, "", `**${code(entry.name)}**${event}`, "");
                const type = own.signature ? [] : entry.type.flatMap(item => ["", item]);
                const call = formatCall(entry.name, entry.signature, own.signature);
                const description = own.description ?? templateText[action](`[${item.title}](resources.md#${slug(item.title)})`);
                const example = examples.get(entry.name) ?? null;
                out.push("```ts", call, ...type, "```", "");
                out.push(description, "");
                for (const name of entry.typeReference) {
                    (typeUsed.get(name) ?? typeUsed.set(name, []).get(name)).push(entry.name);
                }
                data.hook.push({
                    name: entry.name,
                    anchor: hookAnchor(entry.name),
                    section: item.prefix,
                    call: [call, ...type].join("\n"),
                    type: entry.typeReference.map(name => ({ name, anchor: slug(name) })),
                    event: entry.event.map(item => ({ code: item.code, other: item.other ?? null, template: item.template ?? null })),
                    description,
                    returns: own.returns ?? null,
                    throws: own.throws ?? [],
                    note: own.note ?? [],
                    partial: own.partial === true,
                    example
                });
                const detail = [];
                if (own.partial) {
                    detail.push(`- **Partial:** ${partialText}`);
                }
                if (entry.typeReference.length > 0) {
                    detail.push(`- **Types:** ${entry.typeReference.map(name => `[${name}](types.md#${slug(name)})`).join(", ")}`);
                }
                if (own.returns) {
                    detail.push(`- **Returns:** ${own.returns}`);
                }
                for (const thrown of own.throws ?? []) {
                    detail.push(`- **Throws:** ${thrown}`);
                }
                for (const note of own.note ?? []) {
                    detail.push(`- **Note:** ${note}`);
                }
                if (detail.length > 0) {
                    out.push(...detail, "");
                }
                if (example) {
                    out.push("Example:", "", "```ts", example, "```", "");
                }
            }
        }
    }
    const unused = [...examples.keys()].filter(name => !hook.some(item => item.name === name));
    if (unused.length > 0) {
        throw `an example of no public hook of hubsome: ${unused.join(", ")}`;
    }
    return {
        content: `${out.join("\n").trimEnd()}\n`,
        count: hook.length,
        data: `${JSON.stringify(data, null, 4)}\n`,
        type: renderTypes(typeUsed)
    };
}

/** docs/types.md - the types the hooks name, with those they refer to, in alphabetical order */
function renderTypes(typeUsed) {
    const name = new Set();
    const queue = [...typeUsed.keys()];
    while (queue.length > 0) {
        const next = queue.shift();
        if (!name.has(next)) {
            name.add(next);
            queue.push(...typeIndex.get(next).refer);
        }
    }
    const sorted = [...name].sort((a, b) => a.localeCompare(b, "en", { sensitivity: "base" }) || a.localeCompare(b));
    const anchor = new Map();
    for (const item of sorted) {
        const own = slug(item);
        if (anchor.has(own) || /^[a-z]$/.test(own)) {
            throw `the anchor ${own} of the type ${item} is not unique`;
        }
        anchor.set(own, item);
    }
    const letter = [...new Set(sorted.map(item => item[0].toUpperCase()))];
    const data = {
        comment: "generated from the code of hubsome by scripts/docs/hooks.mjs - change hooks.json next to it or the code, not this file",
        intro: text.typeIntro,
        type: []
    };
    const out = ["# Types", ""];
    out.push("<!-- generated from the code of hubsome by scripts/docs/hooks.mjs - change hooks.json next to it or the code, not this file -->", "");
    for (const paragraph of text.typeIntro) {
        out.push(paragraph, "");
    }
    out.push(letter.map(item => `[${item}](#${item.toLowerCase()})`).join(" · "), "");
    for (const initial of letter) {
        out.push(`## ${initial}`, "");
        for (const item of sorted.filter(entry => entry[0].toUpperCase() === initial)) {
            const entry = typeIndex.get(item);
            const used = typeUsed.get(item) ?? [];
            out.push(`### ${item}`, "");
            if (entry.description) {
                out.push(entry.description, "");
            }
            out.push("```ts", entry.declaration, "```", "");
            const detail = [];
            if (entry.refer.length > 0) {
                detail.push(`- **Refers to:** ${entry.refer.map(other => `[${other}](#${slug(other)})`).join(", ")}`);
            }
            if (used.length > 0) {
                const shown = used.slice(0, 12).map(hook => `[${code(hook)}](hooks.md#${hookAnchor(hook)})`);
                detail.push(`- **Used by:** ${shown.join(", ")}${used.length > 12 ? ` and ${used.length - 12} more hooks` : ""}`);
            }
            if (detail.length > 0) {
                out.push(...detail, "");
            }
            data.type.push({
                name: item,
                anchor: slug(item),
                description: entry.description,
                declaration: entry.declaration,
                refer: entry.refer,
                hook: used
            });
        }
    }
    return { content: `${out.join("\n").trimEnd()}\n`, count: sorted.length, data: `${JSON.stringify(data, null, 4)}\n` };
}

const output = render();
const written = [
    [target, output.content],
    [targetData, output.data],
    [targetType, output.type.content],
    [targetTypeData, output.type.data]
];
const label = written.map(([file]) => path.relative(root, file)).join(", ");
if (process.argv.includes("--check")) {
    const stale = written.filter(([file, content]) => !fs.existsSync(file) || fs.readFileSync(file, "utf8") !== content);
    if (stale.length > 0) {
        console.error(`[docs:hooks] ${stale.map(([file]) => path.relative(root, file)).join(", ")} not up to date - run npm run docs:hooks and commit them`);
        process.exit(1);
    }
    console.log(`[docs:hooks] ${label} are up to date`);
} else {
    for (const [file, content] of written) {
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, content);
    }
    console.log(`[docs:hooks] ${label} written - ${output.count} hooks, ${output.type.count} types`);
}
