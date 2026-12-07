// checks that every member of the utility listeners and extensions are handed is documented - the types
// ContextShared, ContextListener and ContextExtension against the tables of docs/themes.md and docs/extensions.md.
// unlike the hooks and the resources, the utility is described by hand: its tables say more than its types
//
//   npm run docs:utility    fails when a member of the utility is in no document (the pipeline runs this)
//
// a member counts as documented when a code span names it - `api.register`, `session.getIssuer()` - or, below a
// heading named like its parent (### Client), by its own name - `refresh(querySelector?)`
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..", "..");
const typeSource = fs.readFileSync(path.join(root, "app", "src", "types", "index.ts"), "utf8");
const documentFile = ["docs/themes.md", "docs/extensions.md"];
const contextType = ["ContextShared", "ContextListener", "ContextExtension"];

function stripComment(value) {
    return value.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/[^\n]*/g, "$1");
}

/** the members of an object type: name, and its own members when its type is an object literal */
function readMember(body) {
    const member = [];
    let depth = 0;
    let index = 0;
    while (index < body.length) {
        const char = body[index];
        if (depth === 0) {
            const match = body.slice(index).match(/^\s*([A-Za-z_$][\w$]*)\??\s*(<[^(]*>)?\s*[:(]/);
            if (match) {
                const name = match[1];
                let cursor = index + match[0].length - 1;
                // the type of the member reaches to the ; or the end at depth 0
                let level = 0;
                const from = cursor;
                for (; cursor < body.length; cursor++) {
                    const c = body[cursor];
                    if (c === "=" && body[cursor + 1] === ">") {
                        cursor++;
                        continue;
                    }
                    if ("({[<".includes(c)) {
                        level++;
                    } else if (")}]>".includes(c)) {
                        level--;
                    } else if ((c === ";" || c === ",") && level === 0) {
                        break;
                    }
                    if (level < 0) {
                        break;
                    }
                }
                const type = body.slice(from, cursor).replace(/^:\s*/, "").trim();
                // an object literal, also one that may be null (`socket: { emit } | null`), counts through its members
                const literal = type.replace(/\s*\|\s*null$/, "");
                if (!member.some(item => item.name === name)) {
                    // the overloads of a method are one member
                    member.push({ name, child: /^\{[\s\S]*\}$/.test(literal) ? readMember(literal.slice(1, -1)) : [] });
                }
                index = cursor + 1;
                continue;
            }
        }
        if ("({[".includes(char)) {
            depth++;
        } else if (")}]".includes(char)) {
            depth--;
        }
        index++;
    }
    return member;
}

function readContext(name) {
    const code = stripComment(typeSource);
    const start = code.search(new RegExp(`export interface ${name}\\b[^{]*\\{`));
    if (start < 0) {
        throw `the type ${name} could not be found - did it move or get renamed?`;
    }
    const open = code.indexOf("{", start);
    let depth = 0;
    let end = open;
    for (; end < code.length; end++) {
        if (code[end] === "{") {
            depth++;
        } else if (code[end] === "}") {
            depth--;
            if (depth === 0) {
                break;
            }
        }
    }
    return readMember(code.slice(open + 1, end));
}

/** every member as a path - `client.refresh`; a member with members of its own counts through them */
function toPath(member, parent = []) {
    return member.flatMap(item => (item.child.length > 0
        ? toPath(item.child, [...parent, item.name])
        : [[...parent, item.name]]));
}

/** the code spans of the documents, each with the heading it is below */
function readSpan() {
    const span = [];
    for (const file of documentFile) {
        let heading = "";
        let fence = false;
        for (const line of fs.readFileSync(path.join(root, file), "utf8").split("\n")) {
            if (line.startsWith("```")) {
                fence = !fence;
                continue;
            }
            if (fence) {
                continue;
            }
            const title = line.match(/^#{2,3}\s+(.*)$/);
            if (title) {
                heading = title[1].toLowerCase();
                continue;
            }
            for (const match of line.matchAll(/`([^`]+)`/g)) {
                span.push({ text: match[1], heading });
            }
        }
    }
    return span;
}

const escape = value => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function isDocumented(memberPath, span) {
    const full = new RegExp(`(^|[^\\w$])${escape(memberPath.join("."))}(?![\\w$])`);
    if (span.some(item => full.test(item.text))) {
        return true;
    }
    if (memberPath.length < 2) {
        return false;
    }
    // below a heading named like its parent, by its own name
    const parent = memberPath.at(-2).toLowerCase();
    const own = new RegExp(`^${escape(memberPath.at(-1))}(?![\\w$])`);
    return span.some(item => item.heading.split(/\s+/).includes(parent) && own.test(item.text));
}

const span = readSpan();
const missing = [];
let count = 0;
for (const type of contextType) {
    for (const memberPath of toPath(readContext(type))) {
        count++;
        if (!isDocumented(memberPath, span)) {
            missing.push(`${type}: ${memberPath.join(".")}`);
        }
    }
}
if (missing.length > 0) {
    console.error(`[docs:utility] not documented in ${documentFile.join(" or ")}:\n  ${missing.join("\n  ")}`);
    process.exit(1);
}
console.log(`[docs:utility] all ${count} members of the utility are documented`);
