/**
 * an example of an extension that adds a card to the editor: a testimonial - a quote with its author, their picture,
 * a rating and a link to the source. copy the directory to `extensions/testimonial/` of a theme and export it in
 * `extensions/index.js`:
 *
 *     import * as testimonial from "./testimonial/index.js";
 *     export { testimonial };
 *
 * the card is stored as `testimonial/quote` - the code of the extension (the name of its export) and the name of the
 * card. the backend edits it as a form of its fields, the extension brings no code for the backend
 */

/** runs on every boot - cards are registered anew each time */
async function init(utility) {
    try {
        utility.editor.card({
            type: "quote",
            // the group in the selection of cards: text, layout, element, data, visual or code
            kind: "element",
            title: "Testimonial",
            subtitle: "A quote of a customer, with picture and rating",
            // an icon of the backend (google material icons, the files in app/src/static/assets/icons) for the
            // selection of cards - without, a puzzle piece
            icon: "notes",
            // html: the card makes markup only - it may be used everywhere, also in descriptions, and by everyone who
            // writes the content. template (handlebars) or code would limit it to pages and posts, and to administrators
            output: "html",
            field: [
                // cards within the card - an editor of its own in the backend, here for text cards only. translated
                // with the content, as every card is
                { code: "quote", label: "Quote", type: "editor", accept: ["markdown-wysiwyg"], required: true },
                { code: "author", label: "Author", type: "text", required: true },
                { code: "role", label: "Role", description: "E.g. the company or the position", type: "text", translate: true },
                // an image of the media - chosen or uploaded in the card
                { code: "picture", label: "Picture", type: "media" },
                { code: "rating", label: "Rating", description: "0 to 5 stars", type: "number", default: 5 },
                { code: "source", label: "Source", description: "Where the quote was published", type: "url" },
                {
                    code: "layout",
                    label: "Layout",
                    type: "select",
                    default: "card",
                    option: [
                        { value: "card", label: "Card" },
                        { value: "large", label: "Large" }
                    ]
                }
            ],
            /**
             * the markup of the card - `data` holds the values of the fields (checked against their types when the
             * content is saved). every value is escaped with `context.escape`, every url checked with `context.url`,
             * and the classes take the prefix of the settings with `context.className`
             */
            render(data, context) {
                // a field of type editor comes as the html of its cards, already cleaned - shown as it is
                const quote = typeof data.quote === "string" ? data.quote.trim() : "";
                const author = typeof data.author === "string" ? data.author.trim() : "";
                // nothing to show - the card is left out
                if (!quote || !author) {
                    return null;
                }
                const c = context.className;
                const rating = Math.min(Math.max(Math.round(Number(data.rating) || 0), 0), 5);
                const picture = context.url(data.picture);
                const source = context.url(data.source);
                const layout = data.layout === "large" ? "large" : "card";
                const html = [
                    `<figure class="${c("testimonial")} ${c(`testimonial-${layout}`)}">`,
                    rating > 0
                        ? `<p class="${c("testimonial-rating")}" aria-label="${rating} / 5">${"★".repeat(rating)}${"☆".repeat(5 - rating)}</p>`
                        : "",
                    `<blockquote${source ? ` cite="${context.escape(source)}"` : ""}>${quote}</blockquote>`,
                    `<figcaption>`,
                    picture ? `<img src="${context.escape(picture)}" alt="" loading="lazy" decoding="async">` : "",
                    `<span><strong>${context.escape(author)}</strong>`,
                    typeof data.role === "string" && data.role.trim() ? `<br>${context.escape(data.role)}` : "",
                    `</span>`,
                    source ? `<a href="${context.escape(source)}" rel="noopener">↗</a>` : "",
                    `</figcaption>`,
                    `</figure>`
                ].join("");
                return html;
            },
            /**
             * the basic styles of the card - in the head of the pages that show one, once however many there are, and left
             * out where the theme styles the cards itself (see "Basic styles of the cards" in the settings of the
             * theme). `:where` leaves the last word to the theme. for styles that depend on the data of a card,
             * `render` returns `{ html, css }` instead. a card that needs a script gives it as `script`, in the same way
             */
            style: ({ className: c }) => `
                :where(.${c("testimonial")}) { margin: 1.5rem 0; padding: 1.5rem; border-radius: 0.75rem; background: color-mix(in srgb, currentColor 5%, transparent); }
                :where(.${c("testimonial-large")}) { font-size: 1.25em; text-align: center; }
                :where(.${c("testimonial")} blockquote) { margin: 0 0 1rem; }
                :where(.${c("testimonial")} figcaption) { display: flex; align-items: center; gap: 0.75rem; }
                :where(.${c("testimonial-large")} figcaption) { justify-content: center; }
                :where(.${c("testimonial")} figcaption img) { width: 3rem; height: 3rem; border-radius: 50%; object-fit: cover; }
                :where(.${c("testimonial-rating")}) { margin: 0 0 0.5rem; color: #f59e0b; letter-spacing: 0.1em; }
            `
        });
    } catch (error) {
        console.log(error);
    }
}

export { init };
