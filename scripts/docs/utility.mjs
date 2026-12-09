// writes docs/utility.md, the reference of the utility - every member listeners and extensions are handed, from the
// code: the types ContextShared, ContextListener and ContextExtension of app/src/types, their names and signatures.
// what the code does not say (what a member does, its parameters, what it returns and throws, where it is available)
// is in utility.json next to this script. the same reference as data goes to docs/data/utility.json - one entry per
// member, its texts in markdown - for a website that shows every member on a page of its own.
//
// every member needs its text in utility.json, and every text a member - a new member can not slip by. a text of a
// member the types do not list (e.g. the methods of `engine`, a class) brings its own `signature`. a member with an
// example in examples/utility.ts (`// #region utility <member>` … `// #endregion`) shows it; the examples are checked
// by the compiler (npm run docs:examples), so that they can not fall behind the signatures. the types a signature
// names link to docs/types.md, which scripts/docs/hooks.mjs writes - with the types of the utility (readUtility below)
//
//   npm run docs:utility            writes docs/utility.md and docs/data/utility.json
//   npm run docs:utility -- --check fails when one of them is not up to date
//
// the sources are read as text, nothing of hubsome is imported or run
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(import.meta.dirname, "..", "..");
const typeFile = path.join(root, "app", "src", "types", "index.ts");
const target = path.join(root, "docs", "utility.md");
const targetData = path.join(root, "docs", "data", "utility.json");
const exampleFile = path.join(import.meta.dirname, "examples", "utility.ts");
const comment = "generated from the code of hubsome by scripts/docs/utility.mjs - change utility.json next to it or the code, not this file";

/** the types of the utility, the prefix a reader writes their members with, and where they are available */
const contextType = [
    { name: "ContextShared", prefix: "utility", context: ["init", "listener", "extension"] },
    { name: "ContextListener", prefix: "utility", context: ["listener"] },
    { name: "ContextExtension", prefix: "context", context: ["extension"] }
];

// ----------
// reading the code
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

/** a type as a reader writes it: on one line, `import("…").Name` as `Name` */
const clean = value => value
    .replace(/import\("[^"]+"\)\./g, "")
    .replace(/\s+/g, " ")
    .replace(/\s*;\s*}/g, " }")
    .replace(/\(\s+/g, "(")
    .replace(/\s+\)/g, ")")
    .replace(/<\s+/g, "<")
    .replace(/\s+>/g, ">")
    .trim();

/** the part of value from index enclosed by the bracket there, and the index after it */
function enclosed(value, index) {
    const end = scan(value, index, (_, __, depth) => depth !== 0);
    return { inner: value.slice(index + 1, end), next: end + 1 };
}

/** `<T>(a: A, b?: B) => R` - the parts of a function type, or null for any other type */
function readFunctionType(type) {
    let index = 0;
    let generic = "";
    if (type[index] === "<") {
        const part = enclosed(type, index);
        generic = clean(part.inner);
        index = part.next;
        while (/\s/.test(type[index] ?? "")) {
            index++;
        }
    }
    if (type[index] !== "(") {
        return null;
    }
    const part = enclosed(type, index);
    const rest = type.slice(part.next).trim();
    if (!rest.startsWith("=>")) {
        return null;
    }
    return { generic, parameter: splitTop(clean(part.inner), ","), returns: clean(rest.slice(2)) };
}

const typeSource = fs.readFileSync(typeFile, "utf8");
const typeMasked = maskComments(typeSource);

/**
 * the members of the object type between from and to: name, kind, signatures, and its own members when its type is
 * an object literal (`{ … }` or `{ … } | null`)
 */
function readMember(from, to) {
    const member = [];
    let index = from;
    while (index < to) {
        const match = typeMasked.slice(index, to).match(/^\s*([A-Za-z_$][\w$]*)(\??)\s*/);
        if (!match) {
            index++;
            continue;
        }
        const name = match[1];
        const optional = match[2] === "?";
        let cursor = index + match[0].length;
        const head = typeMasked[cursor];
        let entry;
        if (head === ":") {
            // a property - its type reaches to the ; or , at depth 0, or to the end of the body
            const start = cursor + 1;
            let end = scan(typeMasked.slice(0, to), start, (char, _, depth) => !(depth === 0 && (char === ";" || char === ",")) && depth >= 0);
            end = end < 0 ? to : end;
            const raw = typeMasked.slice(start, end).trim();
            const literal = raw.replace(/\s*\|\s*null\s*$/, "");
            const nullable = literal !== raw;
            if (/^\{[\s\S]*\}$/.test(literal)) {
                const open = start + typeMasked.slice(start, end).indexOf("{");
                const close = open + enclosed(typeMasked, open).inner.length + 1;
                entry = { name, kind: "object", nullable, child: readMember(open + 1, close) };
            } else {
                const fn = readFunctionType(raw);
                entry = fn
                    ? { name, kind: "function", signature: [fn], child: [] }
                    : { name, kind: "property", optional, type: clean(raw), child: [] };
            }
            cursor = end + 1;
        } else if (head === "(" || head === "<") {
            // a method, maybe one of its overloads
            let generic = "";
            if (head === "<") {
                const part = enclosed(typeMasked, cursor);
                generic = clean(part.inner);
                cursor = part.next;
                while (/\s/.test(typeMasked[cursor])) {
                    cursor++;
                }
            }
            const part = enclosed(typeMasked, cursor);
            cursor = part.next;
            let returns = "";
            const after = typeMasked.slice(cursor, to).match(/^\s*:/);
            if (after) {
                const start = cursor + after[0].length;
                let end = scan(typeMasked.slice(0, to), start, (char, _, depth) => !(depth === 0 && char === ";") && depth >= 0);
                end = end < 0 ? to : end;
                returns = clean(typeMasked.slice(start, end));
                cursor = end + 1;
            }
            entry = { name, kind: "function", signature: [{ generic, parameter: splitTop(clean(part.inner), ","), returns }], child: [] };
        } else {
            index = cursor + 1;
            continue;
        }
        const known = member.find(item => item.name === name);
        if (known && known.kind === "function" && entry.kind === "function") {
            // the overloads of a method are one member
            known.signature.push(...entry.signature);
        } else if (!known) {
            member.push(entry);
        }
        index = cursor;
    }
    return member;
}

function readContext(name) {
    const start = typeMasked.search(new RegExp(`export interface ${name}\\b[^{]*\\{`));
    if (start < 0) {
        throw `the type ${name} could not be found - did it move or get renamed?`;
    }
    const open = typeMasked.indexOf("{", start);
    const close = open + enclosed(typeMasked, open).inner.length + 1;
    return readMember(open + 1, close);
}

/**
 * the types docs/types.md shows (written by scripts/docs/hooks.mjs, so docs:hooks runs first) - a signature links the
 * ones it names there. without the data, every type hubsome declares
 */
function readTypeKnown() {
    const file = path.join(root, "docs", "data", "types.json");
    if (fs.existsSync(file)) {
        return new Set(JSON.parse(fs.readFileSync(file, "utf8")).type.map(item => item.name));
    }
    return new Set([...typeMasked.matchAll(/^export\s+(?:declare\s+)?(?:type|interface)\s+(\w+)/gm)].map(item => item[1]));
}

const typeKnown = readTypeKnown();

/** the names of the types of the reference a piece of code refers to */
function typeNamesOf(value) {
    return [...new Set([...value.matchAll(/\b([A-Z]\w+)\b/g)].map(item => item[1]))].filter(name => typeKnown.has(name));
}

/** the call of a member as a reader writes it, one parameter per line when it gets long */
function formatCall(head, signature) {
    const generic = signature.generic ? `<${signature.generic}>` : "";
    const returns = signature.returns ? `: ${signature.returns}` : "";
    const line = `${head}${generic}(${signature.parameter.join(", ")})${returns}`;
    if (line.length <= 100 || signature.parameter.length === 0) {
        return line;
    }
    return `${head}${generic}(\n${signature.parameter.map(item => `    ${expandObject(item, "    ")}`).join(",\n")}\n)${returns}`;
}

/** an object type of a long line with one property per line - nested ones as well, when they are long themselves */
function expandObject(value, indent) {
    if (value.length <= 96) {
        return value;
    }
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

/**
 * every member of the utility as the reference shows it: its key (`client.refresh`, `context.store.get`), the name a
 * reader writes, the type it comes from, its call and the types it names. a member with members of its own counts
 * through them. hooks.mjs takes the types for docs/types.md
 */
export function readUtility() {
    const result = [];
    for (const type of contextType) {
        const walk = (member, parent) => {
            for (const item of member) {
                const memberPath = [...parent, item.name];
                if (item.kind === "object") {
                    walk(item.child, memberPath);
                    continue;
                }
                const key = [...(type.prefix === "utility" ? [] : [type.prefix]), ...memberPath].join(".");
                const name = `${type.prefix}.${memberPath.join(".")}`;
                const call = item.kind === "function"
                    ? item.signature.map(signature => formatCall(name, signature)).join("\n")
                    : `${name}${item.optional ? "?" : ""}: ${item.type}`;
                if (result.some(entry => entry.key === key)) {
                    throw `the member ${key} is in the utility twice`;
                }
                result.push({
                    key,
                    name,
                    type: type.name,
                    kind: item.kind,
                    // the session is there where a session is - not in init
                    context: memberPath[0] === "session" ? type.context.filter(code => code !== "init") : type.context,
                    call,
                    typeReference: typeNamesOf(call)
                });
            }
        };
        walk(readContext(type.name), []);
    }
    return result;
}

// ----------
// the examples - typescript checked by the compiler, one `// #region utility <member>` each
// ----------

function readExamples() {
    const example = new Map();
    if (!fs.existsSync(exampleFile)) {
        return example;
    }
    const code = fs.readFileSync(exampleFile, "utf8");
    for (const match of code.matchAll(/^([ \t]*)\/\/ #region utility ([\w.]+)\n([\s\S]*?)^[ \t]*\/\/ #endregion/gm)) {
        const [, indent, key, body] = match;
        if (example.has(key)) {
            throw `the example of ${key} is in examples/utility.ts twice`;
        }
        const line = body.trimEnd().split("\n").map(item => (item.startsWith(indent) ? item.slice(indent.length) : item));
        example.set(key, line.join("\n"));
    }
    return example;
}

// ----------
// writing the reference
// ----------

function slug(title) {
    return title.toLowerCase().replace(/[^a-z0-9\s-]/g, "").trim().replace(/\s+/g, "-");
}

/** the anchor of a member - `memberAccess.asSystem` → `member-access-as-system` */
function memberAnchor(key) {
    return key.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

const code = value => `\`${value}\``;

/** a cell of a markdown table - its pipes escaped */
const cell = value => value.replace(/\|/g, "\\|").replace(/\n+/g, " ");

function render() {
    const text = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "utility.json"), "utf8"));
    const examples = readExamples();
    const member = readUtility();

    // the members the types do not list - e.g. the methods of engine - bring their signature. so does a member whose
    // type says less than its code (`Function`, `SocketClient["emit"]`)
    for (const [key, own] of Object.entries(text.member)) {
        if (!own.signature) {
            continue;
        }
        const known = member.find(item => item.key === key);
        if (known) {
            known.call = own.signature.map(item => `${known.name}${item}`).join("\n");
            known.kind = "function";
            known.typeReference = typeNamesOf(known.call);
            continue;
        }
        if (!Array.isArray(own.context) || own.context.length === 0) {
            throw `the member ${key} of utility.json has a signature of its own, so it needs its context as well`;
        }
        const name = key.startsWith("context.") ? key : `utility.${key}`;
        const call = own.signature.map(item => `${name}${item}`).join("\n");
        member.push({ key, name, type: null, kind: "function", context: own.context, call, typeReference: typeNamesOf(call) });
    }

    // every member needs its text, and every text a member
    const missing = member.filter(item => !text.member[item.key]?.description).map(item => item.key);
    const unknown = Object.keys(text.member).filter(key => !member.some(item => item.key === key));
    const grouped = text.group.flatMap(group => group.member);
    const ungrouped = member.filter(item => !grouped.includes(item.key)).map(item => item.key);
    const twice = grouped.filter((key, index) => grouped.indexOf(key) !== index);
    const groupUnknown = grouped.filter(key => !member.some(item => item.key === key));
    const contextUnknown = member.flatMap(item => text.member[item.key]?.context ?? item.context)
        .filter(code => !text.context.some(context => context.code === code));
    const exampleUnknown = [...examples.keys()].filter(key => !member.some(item => item.key === key));
    const problem = [
        missing.length > 0 ? `describe in utility.json: ${missing.join(", ")}` : "",
        unknown.length > 0 ? `not a member of the utility (any more) - or one without a signature in utility.json: ${unknown.join(", ")}` : "",
        ungrouped.length > 0 ? `in no group of utility.json: ${ungrouped.join(", ")}` : "",
        twice.length > 0 ? `in more than one group of utility.json: ${[...new Set(twice)].join(", ")}` : "",
        groupUnknown.length > 0 ? `in a group of utility.json, but not a member: ${groupUnknown.join(", ")}` : "",
        contextUnknown.length > 0 ? `an unknown context in utility.json: ${[...new Set(contextUnknown)].join(", ")}` : "",
        exampleUnknown.length > 0 ? `an example of no member of the utility: ${exampleUnknown.join(", ")}` : ""
    ].filter(Boolean);
    if (problem.length > 0) {
        throw problem.join("; ");
    }
    const anchors = new Map();
    for (const item of member) {
        const anchor = memberAnchor(item.key);
        if (anchors.has(anchor)) {
            throw `the anchor ${anchor} of ${item.key} is the one of ${anchors.get(anchor)} as well`;
        }
        anchors.set(anchor, item.key);
    }

    const contextTitle = new Map(text.context.map(item => [item.code, item.title]));
    const data = {
        comment,
        intro: text.intro,
        context: text.context.map(item => ({ code: item.code, title: item.title, description: item.description })),
        group: text.group.map(group => ({ code: group.code, title: group.title, anchor: slug(group.title), intro: group.intro ?? null })),
        member: []
    };
    const out = ["# Utility", ""];
    out.push(`<!-- ${comment} -->`, "");
    for (const paragraph of text.intro) {
        out.push(paragraph, "");
    }
    out.push("## Contents", "");
    out.push("1. [Where the utility is available](#where-the-utility-is-available)");
    text.group.forEach((group, index) => out.push(`${index + 2}. [${group.title}](#${slug(group.title)})`));
    out.push("");
    out.push("## Where the utility is available", "");
    out.push("| Where | What it is handed |", "|---|---|");
    for (const item of text.context) {
        out.push(`| ${cell(item.title)} | ${cell(item.description)} |`);
    }
    out.push("");

    for (const group of text.group) {
        out.push(`## ${group.title}`, "");
        if (group.intro) {
            out.push(group.intro, "");
        }
        out.push(group.member.map(key => `[${code(member.find(item => item.key === key).name)}](#${memberAnchor(key)})`).join(" · "), "");
        for (const key of group.member) {
            const item = member.find(entry => entry.key === key);
            const own = text.member[key];
            const context = own.context ?? item.context;
            const anchor = memberAnchor(key);
            const example = examples.get(key) ?? null;
            out.push(`<a id="${anchor}"></a>`, "", `**${code(item.name)}** - ${context.map(entry => contextTitle.get(entry)).join(", ")}`, "");
            out.push("```ts", item.call, "```", "");
            out.push(own.description, "");
            const parameter = own.parameter ?? [];
            if (parameter.length > 0) {
                out.push("| Parameter | What it is |", "|---|---|");
                for (const entry of parameter) {
                    out.push(`| ${code(entry.name)} | ${cell(entry.description)} |`);
                }
                out.push("");
            }
            const detail = [];
            if (item.typeReference.length > 0) {
                detail.push(`- **Types:** ${item.typeReference.map(name => `[${name}](types.md#${slug(name)})`).join(", ")}`);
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
            if (own.see) {
                detail.push(`- **See:** ${own.see}`);
            }
            if (detail.length > 0) {
                out.push(...detail, "");
            }
            if (example) {
                out.push("Example:", "", "```ts", example, "```", "");
            }
            data.member.push({
                key,
                name: item.name,
                anchor,
                group: group.code,
                kind: item.kind,
                context,
                call: item.call,
                type: item.typeReference.map(name => ({ name, anchor: slug(name) })),
                description: own.description,
                parameter,
                returns: own.returns ?? null,
                throws: own.throws ?? [],
                note: own.note ?? [],
                see: own.see ?? null,
                example
            });
        }
    }
    return {
        content: `${out.join("\n").trimEnd()}\n`,
        count: member.length,
        data: `${JSON.stringify(data, null, 4)}\n`
    };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    let output;
    try {
        output = render();
    } catch (error) {
        console.error(`[docs:utility] ${error}`);
        process.exit(1);
    }
    const written = [
        [target, output.content],
        [targetData, output.data]
    ];
    const label = written.map(([file]) => path.relative(root, file)).join(" and ");
    if (process.argv.includes("--check")) {
        const stale = written.filter(([file, content]) => !fs.existsSync(file) || fs.readFileSync(file, "utf8") !== content);
        if (stale.length > 0) {
            console.error(`[docs:utility] ${stale.map(([file]) => path.relative(root, file)).join(", ")} not up to date - run npm run docs:utility and commit them`);
            process.exit(1);
        }
        console.log(`[docs:utility] ${label} are up to date`);
    } else {
        for (const [file, content] of written) {
            fs.mkdirSync(path.dirname(file), { recursive: true });
            fs.writeFileSync(file, content);
        }
        console.log(`[docs:utility] ${label} written - ${output.count} members`);
    }
}
