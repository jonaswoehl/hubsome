// writes the JSON Schemas of docs/schema from the schemas hubsome checks a config.json with:
// - docs/schema/theme-config.json      from app/src/scripts/theme/config-schema.ts
// - docs/schema/extension-config.json  from app/src/scripts/extension/config-schema.ts
// the website publishes them at https://hubsome.dev/schema/<name>.json, and a config.json names its one with
// "$schema" - the editor then completes the keys, shows what they do and marks a key hubsome does not know
//
//   npm run docs:schema            writes them
//   npm run docs:schema -- --check fails when one of them is not up to date
//
// the schemas are imported as they are, without a build: they import nothing but zod and each other, and node strips
// their types. their imports name the compiled .js, as tsc wants it - the hook below takes the .ts next to it
import fs from "node:fs";
import path from "node:path";
import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { z } from "zod";

registerHooks({
    resolve(specifier, context, nextResolve) {
        if (specifier.startsWith(".") && specifier.endsWith(".js") && context.parentURL?.endsWith(".ts")) {
            const candidate = new URL(specifier.replace(/\.js$/, ".ts"), context.parentURL);
            if (fs.existsSync(fileURLToPath(candidate))) {
                return nextResolve(candidate.href, context);
            }
        }
        return nextResolve(specifier, context);
    }
});

const root = path.resolve(import.meta.dirname, "..");
const source = path.join(root, "app", "src", "scripts");
const check = process.argv.includes("--check");

const { themeConfigSchema, themeConfigSchemaUrl } = await import(
    pathToFileURL(path.join(source, "theme", "config-schema.ts")).href
);
const { extensionConfigSchema, extensionConfigSchemaUrl } = await import(
    pathToFileURL(path.join(source, "extension", "config-schema.ts")).href
);

const schemas = [
    { name: "theme-config", schema: themeConfigSchema, url: themeConfigSchemaUrl, title: "hubsome theme config" },
    { name: "extension-config", schema: extensionConfigSchema, url: extensionConfigSchemaUrl, title: "hubsome extension config" }
];

let behind = false;
for (const item of schemas) {
    const target = path.join(root, "docs", "schema", `${item.name}.json`);
    const content =
        JSON.stringify(
            {
                ...z.toJSONSchema(item.schema, { target: "draft-2020-12", io: "input" }),
                $id: item.url,
                title: item.title
            },
            null,
            4
        ) + "\n";
    const relative = path.relative(root, target);
    if (check) {
        const current = fs.existsSync(target) ? fs.readFileSync(target, "utf8") : null;
        if (current !== content) {
            console.error(`[docs:schema] ${relative} is not up to date - run npm run docs:schema`);
            behind = true;
        }
        continue;
    }
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content);
    console.log(`[docs:schema] ${relative} written`);
}
if (behind) {
    process.exit(1);
}
if (check) {
    console.log(`[docs:schema] ${schemas.length} schemas are up to date`);
}
