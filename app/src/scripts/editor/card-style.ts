import type { EditorCardAsset, MermaidCDNURL } from "@src/types/index.js";

/**
 * the styles and scripts of the cards of hubsome - given to their definitions (`editor-card`) as an extension gives
 * those of its cards, and delivered the same way (see `editor/card-asset`)
 */

const mermaidCDNURL: MermaidCDNURL = "https://cdn.jsdelivr.net/npm/mermaid@13/dist/mermaid.min.js";

/**
 * css or a script written with the prefix "hs-", with the one of the settings
 */
export function withPrefix(source: string): EditorCardAsset {
    return ({ prefix }) => source.replaceAll("hs-", prefix);
}

/**
 * the basic styles of the cards of hubsome, by the type of the card (`style` of its definition) - a theme without styles
 * of its own shows them readable. written with the prefix "hs-", see `withPrefix`.
 * `:where` gives them no specificity, so any rule of the theme wins; the colors follow custom properties of the theme
 * where it has them (`--hs-*`)
 */
export const cardStyle: Record<string, string> = {
    callout: `
        :where(.hs-callout) { --hs-callout-color: var(--hs-color-info, #2563eb); margin: 1.5rem 0; padding: 1rem 1.25rem; border-left: 4px solid var(--hs-callout-color); border-radius: 0.5rem; background: color-mix(in srgb, var(--hs-callout-color) 8%, transparent); }
        :where(.hs-callout-tip) { --hs-callout-color: var(--hs-color-tip, #7c3aed); }
        :where(.hs-callout-success) { --hs-callout-color: var(--hs-color-success, #16a34a); }
        :where(.hs-callout-warning) { --hs-callout-color: var(--hs-color-warning, #d97706); }
        :where(.hs-callout-danger) { --hs-callout-color: var(--hs-color-danger, #dc2626); }
        :where(.hs-callout-title) { margin: 0 0 0.5rem; }
        :where(.hs-callout-body) > :first-child { margin-top: 0; }
        :where(.hs-callout-body) > :last-child { margin-bottom: 0; }
    `,
    faq: `
        :where(.hs-faq) { margin: 1.5rem 0; }
        :where(.hs-faq-item) { border-bottom: 1px solid color-mix(in srgb, currentColor 15%, transparent); }
        :where(.hs-faq-item > summary) { padding: 0.75rem 0; font-weight: 600; cursor: pointer; }
        :where(.hs-faq-answer) { padding-bottom: 0.75rem; }
    `,
    image: `
        :where(.hs-image) { margin: 1.5rem auto; }
        :where(.hs-image img) { display: block; max-width: 100%; height: auto; }
        :where(.hs-image-full img) { width: 100%; }
        :where(.hs-image-medium) { max-width: 66%; }
        :where(.hs-image-small) { max-width: 33%; }
        :where(.hs-image figcaption) { margin-top: 0.5rem; font-size: 0.875em; opacity: 0.75; }
        @media (width < 48rem) { :where(.hs-image-medium, .hs-image-small) { max-width: 100%; } }
    `,
    button: `
        :where(.hs-button-container) { margin: 1.5rem 0; }
        :where(.hs-button) { display: inline-block; padding: 0.6rem 1.2rem; border-radius: 0.5rem; text-decoration: none; font-weight: 600; }
        :where(.hs-button-primary) { color: var(--hs-button-text, #fff); background: var(--hs-color-primary, #111827); }
        :where(.hs-button-secondary) { color: var(--hs-color-primary, #111827); border: 2px solid currentColor; }
    `,
    list: `
        :where(.hs-list) { margin: 1.5rem 0; display: grid; gap: 1.5rem; }
        :where(.hs-list-grid) { grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr)); }
        :where(.hs-embed, .hs-list-item) img { display: block; width: 100%; height: auto; border-radius: 0.5rem; }
        :where(.hs-embed) { margin: 1.5rem 0; }
    `,
    section: `
        :where(.hs-section) { --hs-section-space: 2.5rem; margin: 1.5rem 0; padding: var(--hs-section-space) 1.5rem; border-radius: 0.75rem; }
        :where(.hs-section-space-small) { --hs-section-space: 1.25rem; }
        :where(.hs-section-space-large) { --hs-section-space: 4rem; }
        :where(.hs-section-light) { background: var(--hs-section-light, color-mix(in srgb, currentColor 5%, transparent)); }
        :where(.hs-section-dark) { color: var(--hs-section-dark-text, #fff); background: var(--hs-section-dark, #111827); }
        :where(.hs-section-primary) { color: var(--hs-button-text, #fff); background: var(--hs-color-primary, #111827); }
        :where(.hs-section-wide) { margin-inline: min(-2rem, calc((100% - 100vw) / 4)); }
        :where(.hs-section-full) { margin-inline: calc(50% - 50vw); border-radius: 0; }
        :where(.hs-section-none) { padding-inline: 0; }
        :where(.hs-section-inner) > :first-child { margin-top: 0; }
        :where(.hs-section-inner) > :last-child { margin-bottom: 0; }
    `,
    columns: `
        :where(.hs-columns) { display: flex; gap: 1.5rem; margin: 1.5rem 0; }
        :where(.hs-column) { flex: 1 1 0; min-width: 0; }
        :where(.hs-columns-wide-start) > :where(.hs-column):first-child { flex-grow: 2; }
        :where(.hs-columns-wide-end) > :where(.hs-column):last-child { flex-grow: 2; }
        :where(.hs-columns-center) { align-items: center; }
        :where(.hs-column) > :first-child { margin-top: 0; }
        :where(.hs-column) > :last-child { margin-bottom: 0; }
        @media (width < 48rem) { :where(.hs-columns) { flex-direction: column; } }
    `,
    tabs: `
        :where(.hs-tabs) { margin: 1.5rem 0; }
        :where(.hs-tabs-list) { display: flex; flex-wrap: wrap; gap: 0.25rem; border-bottom: 1px solid color-mix(in srgb, currentColor 15%, transparent); }
        :where(.hs-tabs-list) button { padding: 0.6rem 1rem; border: 0; border-bottom: 2px solid transparent; background: none; color: inherit; font: inherit; cursor: pointer; }
        :where(.hs-tabs-list) button[aria-selected="true"] { border-bottom-color: var(--hs-color-primary, currentColor); font-weight: 600; }
        :where(.hs-tabs-panel) { padding: 1rem 0; }
        :where(.hs-tabs-panel) > :last-child { margin-bottom: 0; }
        :where(.hs-tabs:not(.hs-tabs-ready)) > :where(.hs-tabs-list) { display: none; }
        :where(.hs-tabs-ready .hs-tabs-heading) { display: none; }
    `,
    hero: `
        :where(.hs-hero) { display: grid; gap: 2rem; align-items: center; margin: 1.5rem 0; padding: 3rem 0; }
        :where(.hs-hero-side.hs-hero-has-media) { grid-template-columns: 1fr 1fr; }
        :where(.hs-hero-center) { text-align: center; justify-items: center; }
        :where(.hs-hero-center .hs-hero-body) { max-width: 44rem; }
        :where(.hs-hero-background) { position: relative; isolation: isolate; overflow: hidden; padding: 5rem 2rem; border-radius: 0.75rem; color: var(--hs-section-dark-text, #fff); background: var(--hs-section-dark, #111827); }
        :where(.hs-hero-background .hs-hero-media) { position: absolute; inset: 0; z-index: -1; }
        :where(.hs-hero-background .hs-hero-media img) { width: 100%; height: 100%; object-fit: cover; opacity: 0.45; }
        :where(.hs-hero-media img) { display: block; width: 100%; height: auto; border-radius: 0.75rem; }
        :where(.hs-hero-background .hs-hero-media img) { border-radius: 0; }
        :where(.hs-hero-eyebrow) { margin: 0 0 0.5rem; font-size: 0.875em; font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; opacity: 0.75; }
        :where(.hs-hero-title) { margin: 0 0 1rem; font-size: clamp(2rem, 5vw, 3.25rem); line-height: 1.1; }
        :where(.hs-hero-text) { margin: 0 0 1.5rem; font-size: 1.15em; opacity: 0.85; }
        :where(.hs-hero-text) > :first-child { margin-top: 0; }
        :where(.hs-hero-text) > :last-child { margin-bottom: 0; }
        :where(.hs-hero-actions) { display: flex; flex-wrap: wrap; gap: 0.75rem; margin: 0; }
        :where(.hs-hero-center .hs-hero-actions) { justify-content: center; }
        :where(.hs-hero-background .hs-button-secondary) { color: inherit; }
        @media (width < 48rem) { :where(.hs-hero-side.hs-hero-has-media) { grid-template-columns: 1fr; } }
    `,
    toc: `
        :where(.hs-toc) { margin: 1.5rem 0; padding: 1rem 1.25rem; border-radius: 0.5rem; background: color-mix(in srgb, currentColor 5%, transparent); }
        :where(.hs-toc-title) { margin: 0 0 0.5rem; }
        :where(.hs-toc ol) { margin: 0; padding-left: 1.25rem; }
        :where(.hs-toc li) { margin: 0.25rem 0; }
        :where(.hs-toc-level-3) { margin-left: 1rem; list-style-type: circle; }
        :where(.hs-toc-level-4) { margin-left: 2rem; list-style-type: square; }
    `,
    quote: `
        :where(.hs-quote) { margin: 2rem 0; padding: 1.5rem; border-left: 4px solid var(--hs-color-primary, currentColor); border-radius: 0.5rem; background: color-mix(in srgb, currentColor 4%, transparent); }
        :where(.hs-quote blockquote) { margin: 0; font-size: 1.15em; font-style: italic; }
        :where(.hs-quote blockquote) > :first-child { margin-top: 0; }
        :where(.hs-quote blockquote) > :last-child { margin-bottom: 0; }
        :where(.hs-quote-caption) { display: flex; align-items: center; gap: 0.75rem; margin-top: 1rem; }
        :where(.hs-quote-image) { width: 3rem; height: 3rem; border-radius: 50%; object-fit: cover; }
        :where(.hs-quote-person) { display: flex; flex-direction: column; }
        :where(.hs-quote-name) { font-weight: 600; }
        :where(.hs-quote-role) { font-size: 0.875em; opacity: 0.75; }
    `,
    gallery: `
        :where(.hs-gallery) { margin: 1.5rem 0; }
        :where(.hs-gallery-grid) { display: grid; gap: 0.75rem; grid-template-columns: repeat(var(--hs-gallery-columns, 3), minmax(0, 1fr)); }
        :where(.hs-gallery-columns-2) { --hs-gallery-columns: 2; }
        :where(.hs-gallery-columns-4) { --hs-gallery-columns: 4; }
        :where(.hs-gallery-row) { display: flex; gap: 0.75rem; overflow-x: auto; scroll-snap-type: x mandatory; padding-bottom: 0.5rem; }
        :where(.hs-gallery-row .hs-gallery-item) { flex: 0 0 min(80%, 24rem); scroll-snap-align: start; }
        :where(.hs-gallery-item) { margin: 0; }
        :where(.hs-gallery-item img) { display: block; width: 100%; aspect-ratio: 4 / 3; object-fit: cover; border-radius: 0.5rem; }
        :where(.hs-gallery-item figcaption) { margin-top: 0.35rem; font-size: 0.875em; opacity: 0.75; }
        @media (width < 48rem) { :where(.hs-gallery-grid) { --hs-gallery-columns: 2; } }
        :where(.hs-lightbox) { max-width: min(92vw, 80rem); max-height: 92vh; padding: 0; border: 0; border-radius: 0.5rem; background: #000; color: #fff; }
        :where(.hs-lightbox)::backdrop { background: rgb(0 0 0 / 0.8); }
        :where(.hs-lightbox img) { display: block; max-width: 100%; max-height: 85vh; margin: auto; object-fit: contain; }
        :where(.hs-lightbox p) { margin: 0; padding: 0.5rem 1rem; font-size: 0.875em; }
        :where(.hs-lightbox button) { position: absolute; top: 0.5rem; padding: 0.25rem 0.6rem; border: 0; border-radius: 0.35rem; background: rgb(0 0 0 / 0.6); color: #fff; font: inherit; font-size: 1.25rem; cursor: pointer; }
        :where(.hs-lightbox [data-close]) { right: 0.5rem; }
        :where(.hs-lightbox [data-previous]) { left: 0.5rem; top: 50%; }
        :where(.hs-lightbox [data-next]) { right: 0.5rem; top: 50%; }
    `,
    video: `
        :where(.hs-video) { margin: 1.5rem 0; }
        :where(.hs-video video) { display: block; width: 100%; border-radius: 0.5rem; }
        :where(.hs-video-frame) { position: relative; aspect-ratio: 16 / 9; overflow: hidden; border-radius: 0.5rem; background: #111827; }
        :where(.hs-video-frame iframe) { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; }
        :where(.hs-video-play) { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0.75rem; color: #fff; text-decoration: none; }
        :where(.hs-video-play img) { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
        :where(.hs-video-icon) { position: relative; width: 4.25rem; height: 3rem; color: rgb(0 0 0 / 0.7); transition: color 0.15s; }
        :where(.hs-video-play:hover .hs-video-icon, .hs-video-play:focus-visible .hs-video-icon) { color: #dc2626; }
        :where(.hs-video-label) { position: relative; padding: 0.2rem 0.6rem; border-radius: 0.35rem; background: rgb(0 0 0 / 0.6); font-size: 0.875em; }
        :where(.hs-video-note), :where(.hs-video figcaption) { margin: 0.5rem 0 0; font-size: 0.875em; opacity: 0.75; }
    `,
    download: `
        :where(.hs-download) { display: grid; gap: 0.5rem; margin: 1.5rem 0; padding: 0; list-style: none; }
        :where(.hs-download-item) { display: flex; align-items: center; gap: 0.75rem; padding: 0.75rem 1rem; border: 1px solid color-mix(in srgb, currentColor 15%, transparent); border-radius: 0.5rem; color: inherit; text-decoration: none; }
        :where(.hs-download-item:hover) { background: color-mix(in srgb, currentColor 5%, transparent); }
        :where(.hs-download-icon) { flex: none; width: 1.5rem; height: 1.5rem; color: var(--hs-color-primary, currentColor); }
        :where(.hs-download-text) { display: flex; flex-direction: column; min-width: 0; }
        :where(.hs-download-name) { font-weight: 600; overflow-wrap: anywhere; }
        :where(.hs-download-description, .hs-download-meta) { font-size: 0.875em; opacity: 0.75; }
    `,
    restricted: `
        :where(.hs-restricted-fallback) { margin: 1.5rem 0; padding: 1.25rem; border: 1px dashed color-mix(in srgb, currentColor 30%, transparent); border-radius: 0.5rem; }
        :where(.hs-restricted-fallback) > :first-child { margin-top: 0; }
        :where(.hs-restricted-fallback) > :last-child { margin-bottom: 0; }
    `,
    buy: `
        :where(.hs-buy) { margin: 1.5rem 0; }
        :where(.hs-buy-name) { margin: 0 0 0.25rem; font-weight: 600; }
        :where(.hs-buy-price) { margin: 0 0 0.75rem; font-size: 1.25em; font-weight: 600; }
        :where(.hs-buy-actions) { display: flex; flex-wrap: wrap; gap: 0.75rem; margin: 0; }
        :where(.hs-buy-actions button) { border: 0; font: inherit; cursor: pointer; }
        :where(.hs-buy-error) { margin: 0.5rem 0 0; color: var(--hs-color-danger, #dc2626); }
    `,
    pricing: `
        :where(.hs-pricing) { display: grid; gap: 1.5rem; margin: 1.5rem 0; grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr)); align-items: stretch; }
        :where(.hs-pricing-plan) { position: relative; display: flex; flex-direction: column; padding: 1.5rem; border: 1px solid color-mix(in srgb, currentColor 15%, transparent); border-radius: 0.75rem; }
        :where(.hs-pricing-highlight) { border: 2px solid var(--hs-color-primary, currentColor); }
        :where(.hs-pricing-badge) { position: absolute; top: 0; left: 50%; transform: translate(-50%, -50%); margin: 0; padding: 0.2rem 0.75rem; border-radius: 999px; color: var(--hs-button-text, #fff); background: var(--hs-color-primary, #111827); font-size: 0.8em; font-weight: 600; white-space: nowrap; }
        :where(.hs-pricing-name) { margin: 0 0 0.5rem; }
        :where(.hs-pricing-price) { display: flex; align-items: baseline; gap: 0.4rem; margin: 0 0 1rem; }
        :where(.hs-pricing-amount) { font-size: 1.75em; font-weight: 700; }
        :where(.hs-pricing-period) { opacity: 0.75; }
        :where(.hs-pricing-feature) { flex: 1; margin: 0 0 1.25rem; }
        :where(.hs-pricing-feature) > :first-child { margin-top: 0; }
        :where(.hs-pricing-feature ul) { padding-left: 1.25rem; }
        :where(.hs-pricing-feature li) { margin: 0.35rem 0; }
        :where(.hs-pricing-action) { margin: 0; }
        :where(.hs-pricing-action) :is(a, button) { display: block; width: 100%; box-sizing: border-box; text-align: center; border: 0; font: inherit; cursor: pointer; }
    `,
    signin: `
        :where(.hs-signin) { max-width: 26rem; margin: 1.5rem 0; }
        :where(.hs-signin-title) { margin: 0 0 0.75rem; }
        :where(.hs-signin-form) { display: grid; gap: 0.75rem; }
        :where(.hs-signin-field) { display: grid; gap: 0.25rem; }
        :where(.hs-signin-field input) { padding: 0.55rem 0.75rem; border: 1px solid color-mix(in srgb, currentColor 25%, transparent); border-radius: 0.5rem; font: inherit; color: inherit; background: transparent; }
        :where(.hs-signin-form button) { justify-self: start; border: 0; font: inherit; cursor: pointer; }
        :where(.hs-signin-form button[disabled]) { opacity: 0.6; cursor: wait; }
        :where(.hs-signin-error) { margin: 0; color: var(--hs-color-danger, #dc2626); }
    `
};

/**
 * the scripts of the cards of hubsome, by the type of the card (`script` of its definition) - written with the prefix
 * "hs-" as their styles. the tabs show every panel with its title until the script made them tabs (without it, or
 * before it ran)
 */
export const cardScript: Record<string, string> = {
    tabs: `
        (() => {
            function initialize() {
                for (const tabs of document.querySelectorAll(".hs-tabs:not(.hs-tabs-ready)")) {
                    const tab = [...tabs.querySelectorAll(":scope > [role=tablist] > [role=tab]")];
                    const panel = [...tabs.querySelectorAll(":scope > [role=tabpanel]")];
                    const select = (index, focus) => {
                        tab.forEach((item, position) => {
                            item.setAttribute("aria-selected", String(position === index));
                            item.tabIndex = position === index ? 0 : -1;
                            if (panel[position]) panel[position].hidden = position !== index;
                        });
                        if (focus) tab[index].focus();
                    };
                    tab.forEach((item, index) => {
                        item.addEventListener("click", () => select(index, false));
                        item.addEventListener("keydown", (event) => {
                            const target = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: tab.length - 1 }[event.key];
                            if (target === undefined) return;
                            event.preventDefault();
                            select((target + tab.length) % tab.length, true);
                        });
                    });
                    select(0, false);
                    tabs.classList.add("hs-tabs-ready");
                }
            }
            initialize();
            // the tabs a refresh or an async block brings
            window.hubsome?.on("render", initialize);
        })();
    `,
    // the images of a gallery enlarged in a dialog - one dialog for every gallery of the page, the arrows go through
    // the images of the gallery that was clicked. without the script the link opens the image
    gallery: `
        (() => {
            if (window.hsLightbox) return;
            window.hsLightbox = true;
            let dialog = null;
            let list = [];
            let index = 0;
            function show() {
                const link = list[index];
                const image = dialog.querySelector("img");
                image.src = link.href;
                image.alt = link.querySelector("img")?.alt ?? "";
                const caption = dialog.querySelector("p");
                caption.textContent = link.dataset.caption ?? "";
                caption.hidden = !link.dataset.caption;
                dialog.querySelector("[data-previous]").hidden = list.length < 2;
                dialog.querySelector("[data-next]").hidden = list.length < 2;
            }
            function open(link) {
                if (!dialog) {
                    dialog = document.createElement("dialog");
                    dialog.className = "hs-lightbox";
                    dialog.innerHTML = '<img alt=""><p></p><button type="button" data-previous aria-label="&#8592;">&#8592;</button><button type="button" data-next aria-label="&#8594;">&#8594;</button><button type="button" data-close aria-label="&#215;">&#215;</button>';
                    dialog.querySelector("[data-close]").addEventListener("click", () => dialog.close());
                    dialog.querySelector("[data-previous]").addEventListener("click", () => { index = (index - 1 + list.length) % list.length; show(); });
                    dialog.querySelector("[data-next]").addEventListener("click", () => { index = (index + 1) % list.length; show(); });
                    dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
                    dialog.addEventListener("keydown", (event) => {
                        if (event.key === "ArrowLeft") dialog.querySelector("[data-previous]").click();
                        if (event.key === "ArrowRight") dialog.querySelector("[data-next]").click();
                    });
                    document.body.appendChild(dialog);
                }
                list = [...(link.closest(".hs-gallery") ?? document).querySelectorAll("a[data-lightbox]")];
                index = Math.max(list.indexOf(link), 0);
                show();
                dialog.showModal();
            }
            // delegated, so galleries a refresh brings work as well
            document.addEventListener("click", (event) => {
                const link = event.target.closest?.("a[data-lightbox]");
                if (!link || event.metaKey || event.ctrlKey || event.shiftKey) return;
                event.preventDefault();
                open(link);
            });
        })();
    `,
    // a video of a provider is a link until it is clicked - then the player of the provider replaces it
    video: `
        (() => {
            if (window.hsVideo) return;
            window.hsVideo = true;
            document.addEventListener("click", (event) => {
                const link = event.target.closest?.("a[data-video]");
                if (!link || event.metaKey || event.ctrlKey || event.shiftKey) return;
                event.preventDefault();
                const iframe = document.createElement("iframe");
                iframe.src = link.dataset.video;
                iframe.title = link.dataset.videoTitle ?? "";
                iframe.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
                iframe.allowFullscreen = true;
                iframe.referrerPolicy = "strict-origin-when-cross-origin";
                link.replaceWith(iframe);
                iframe.focus();
            });
        })();
    `,
    // the library is loaded with the first diagram
    mermaid: `
        (() => {
            const run = () => window.mermaid?.run();
            // the diagrams a refresh or an async block brings
            window.hubsome?.on("render", run);
            if (window.mermaid) return run();
            const script = document.createElement("script");
            script.src = "${mermaidCDNURL}";
            script.addEventListener("load", () => {
                window.mermaid.initialize({ startOnLoad: false });
                run();
            });
            document.head.appendChild(script);
        })();
    `
};
