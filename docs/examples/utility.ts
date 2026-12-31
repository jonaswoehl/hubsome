// the examples of the utility for docs/utility.md - checked by the compiler (npm run docs:examples), never run. what
// lies between `// #region utility <member>` and `// #endregion` is shown with the member (docs/utility.mjs),
// the comment `// →` is what it returns. the regions name a member, not a hook, so docs/hooks.mjs passes them by
import type { Context, ContextExtension, ContextShared, ContextSharedBoot, ListenerTarget } from "@hubsome/types";

/** a listener: (target, options, context, utility) */
declare const utility: Context;
declare const target: ListenerTarget[];
/** init of an extension */
declare const boot: ContextSharedBoot;

export function getValueFromTarget(): void {
    // #region utility getValueFromTarget
    // <form {{on "submit" "contact/send" target="[name]"}}> with an input `email` and a checkbox `newsletter`
    const email = utility.getValueFromTarget<string>("email", target, "string");
    const newsletter = utility.getValueFromTarget<boolean>("newsletter", target, "boolean");
    // → "ada@example.com", true
    // #endregion
    void email;
    void newsletter;
}

export async function setTempValue(): Promise<void> {
    // #region utility setTempValue
    // the template renders {{#if contact_state.sent}} … {{/if}} - until the next page load
    try {
        // … send the message …
        utility.setTempValue("contact_state", { sent: true, error: null });
    } catch {
        utility.setTempValue("contact_state", { sent: false, error: utility.locale.translate("Could not send the message.") });
    }
    await utility.client.refresh("#contact");
    // #endregion
}

export async function clientRefresh(): Promise<void> {
    // #region utility client.refresh
    // only the list and the counter of the cart - focus and scroll stay, the view transition animates the change
    utility.setTempValue("cart_open", true);
    await utility.client.refresh("#cart-list, #cart-count", { view_transition: true });
    // #endregion
}

export async function sessionGetIssuerConfig(): Promise<void> {
    // #region utility session.getIssuerConfig
    // the last view a visitor chose, kept with the member - or the guest - across sessions
    const config = (await utility.session.getIssuerConfig()) ?? {};
    await utility.session.setIssuerConfig({ ...config, project_view: "grid" });
    // → the next getIssuerConfig() returns { …, project_view: "grid" }
    // #endregion
}

export async function sessionSetLocale(): Promise<void> {
    // #region utility session.setLocale
    // a language switch: <button {{on "click" "language/switch" option-locale="de"}}>
    const locale = "de";
    if (utility.locale.isSupported(locale)) {
        await utility.session.setLocale(locale);
        // the current page again, now in German
        utility.client.redirect(utility.getValue("connection").request.resource_slug);
    }
    // #endregion
}

export function localeTranslate(): void {
    // #region utility locale.translate
    const count = 3;
    const message = utility.locale.translate("{count} projects saved", { count }, { de: "{count} Projekte gespeichert" });
    // → "3 Projekte gespeichert" for a visitor who reads German
    // #endregion
    void message;
}

export async function apiExecute(): Promise<void> {
    // #region utility api.execute
    // an endpoint of an extension, internal ones included, in the name of the session
    const project = await utility.api.execute("/projects/5c1f0d2e-8b7a-4c3d-9e6f-1a2b3c4d5e6f", null, "get");
    // → what the callback of api.register returned, or null when no endpoint matches
    // #endregion
    void project;
}

export function apiRegister(): void {
    // #region utility api.register
    // in init: GET /api/projects/:uuid, for the api helper and window.hubsome.fetchApi of the website only
    boot.api.register("/projects/:uuid", "get", async function (options: { uuid: string }, session: unknown, context: ContextExtension & ContextShared) {
        const project = context.hook["cache/get-resource"]<{ uuid: string; locked: boolean }>("project")?.find(item => item.uuid === options.uuid);
        if (!project) {
            throw context.status(404, "project_not_found", context.locale.translate("The project does not exist."));
        }
        if (project.locked) {
            throw context.status(409, "project_locked", context.locale.translate("The project is being edited."), { uuid: project.uuid });
        }
        return project;
    }, { internal: true, restricted: false });
    // → 409 { status: "error", error: "The project is being edited.", code: "project_locked", data: { uuid } }
    // #endregion
}

export function httpRegister(): void {
    // #region utility http.register
    // in init: every request below /feeds, whatever its method - without a session, so it checks a token itself
    boot.http.register("/feeds", async function (request) {
        if (request.query.token !== "a-token-of-the-extension") {
            return { status: 401 };
        }
        const body = `<?xml version="1.0"?><rss version="2.0"><channel><link>${request.origin}</link></channel></rss>`;
        return { status: 200, headers: { "content-type": "application/rss+xml" }, body };
    });
    // #endregion
}

export function eventOn(): void {
    // #region utility event.on
    // in init: every change of an order, in the background - the hook that recorded it does not wait
    boot.event.on("order.*", async function (event) {
        if (event.event === "order.cancel") {
            // … tell the warehouse …
        }
    });
    // #endregion
}

export function memberAccessValidator(): void {
    // #region utility memberAccess.validator
    // in init: a member writes a project - the rules allowed it, the validator completes the slug or refuses
    boot.memberAccess.validator("project", {
        description: "Makes the slug from the name and refuses names under 3 characters",
        create: function (me, item, data) {
            const name = String(data.name ?? "");
            if (name.length < 3) {
                throw boot.status(422, "project_name_short", "The name needs at least 3 characters.");
            }
            return { ...data, slug: boot.slugify(name, { length_max: 50 }) };
        }
    });
    // #endregion
}

export function validateEmail(): void {
    // #region utility validate.email
    // an endpoint of the extension: (options, session, context) - the address is checked as hubsome checks its own
    const options: Record<string, unknown> = { email: "ada@example" };
    if (!utility.validate.email(options.email)) {
        throw utility.status(422, "email_invalid", utility.locale.translate("Please enter a valid email address."));
    }
    // → throws: the domain has no dot
    // #endregion
}

export function validateSlug(): void {
    // #region utility validate.slug
    // the item keeps its own slug - it counts as free
    const slugCurrent = "summer-festival";
    const free = utility.validate.slug("summer-festival", [slugCurrent]);
    const reserved = utility.validate.slug("api");
    // → true, false
    // #endregion
    void free;
    void reserved;
}

export async function slugify(): Promise<void> {
    // #region utility slugify
    // <input name="name" {{on "input" "event/slug" target="[name]" timeout=300}}> - the slug follows the name while it is typed
    const name = utility.getValueFromTarget<string | null>("name", target, "string") ?? "";
    await utility.client.setValue('[name="slug"]', utility.slugify(name, { length_max: 50 }) || "event");
    // → "Prüfung B1" becomes "pruefung-b1"
    // #endregion
}

export async function memberAccessAsSystem(): Promise<void> {
    // #region utility memberAccess.asSystem
    // a listener under enforce: the member may not read the counter of the collection, the extension keeps it anyway
    const uuid = "5c1f0d2e-8b7a-4c3d-9e6f-1a2b3c4d5e6f";
    await utility.memberAccess.asSystem(async function () {
        await utility.hook["shared/patch"](uuid, "collection", { views: 1 });
    });
    // → the event shared.update of collection carries data.as: "system"
    // #endregion
}

export async function emailRender(): Promise<void> {
    // #region utility email.render
    // the email template `order-shipped` of the theme, sent through the default mailbox
    const html = await utility.email.render("order-shipped", { first_name: "Ada", tracking_url: "https://example.com/t/123" });
    await utility.email.send(
        { subject: utility.locale.translate("Your order is on its way"), html },
        { email: "ada@example.com" }
    );
    // #endregion
}

export async function engineRenderToFile(): Promise<void> {
    // #region utility engine.renderToFile
    // an invoice as a PDF, downloaded by the visitor - fonts embedded as data uris, as the document has no origin
    const pdf = await utility.engine.renderToFile("pdf", { number: "2026-0042", total: "89,00 €" }, {
        html: "<h1>Invoice {{number}}</h1><p>{{total}}</p>",
        css: "h1 { font-family: sans-serif; }",
        format: "A4",
        orientation: "portrait"
    });
    if (Buffer.isBuffer(pdf)) {
        utility.client.download(pdf, "invoice-2026-0042.pdf");
    }
    // #endregion
}
