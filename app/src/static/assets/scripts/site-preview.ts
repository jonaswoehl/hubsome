/**
 * the website in an iframe of the backend, with a draft that is not saved: the preview of the options of the theme
 * (theme-preview) and of the content of a page or post (content-preview). the server keeps the draft for the session
 * and shows it on a page whose address carries the parameter of the preview (see scripts/shared/preview). the preview
 * keeps it on the pages opened from it, keeps its position when it is loaded again and opens other websites in a tab
 * of their own
 */

export type SitePreviewOption = {
    /** the iframe of the preview */
    selector: string;
    /** the query parameter of a page with the draft */
    queryName: string;
    /** a query parameter the pages opened from the preview keep, if the page before has it */
    queryNameKept?: string;
    /** called with the window of each page the preview loads, once it is at its position */
    onLoad?: (frameWindow: Window) => void;
};

export type SitePreview = {
    /** the iframe of the preview on the page, null without one */
    getFrame(): HTMLIFrameElement | null;
    /** loads the preview again with the draft - at an address of the website, or the page it shows */
    update(address?: string): void;
    /** the address of the page the preview shows, with the draft - e.g. to open it in a tab of its own */
    getAddress(): string | null;
};

/**
 * a preview of the website in the iframe of `selector` - also one that a refresh of the backend renders anew
 */
export function createSitePreview(option: SitePreviewOption): SitePreview {
    /**
     * where the preview was before it was loaded again (or a refresh of the backend rendered it anew), and whether it
     * showed the draft
     */
    let position: { path: string; scroll: number; draft: boolean } | null = null;

    // `load` does not bubble, but is captured - so it applies to the iframe of a refresh as well
    document.addEventListener("load", event => {
        if (event.target instanceof HTMLIFrameElement && event.target === getFrame()) {
            handleFrameLoad(event.target);
        }
    }, true);
    window.hubsome?.on("render", restoreFrame);
    restoreFrame();
    // the iframe may have loaded before this script
    const frame = getFrame();
    if (frame && getFrameWindow(frame)?.document.readyState === "complete") {
        handleFrameLoad(frame);
    }

    /**
     * the iframe of the preview
     */
    function getFrame(): HTMLIFrameElement | null {
        return document.querySelector<HTMLIFrameElement>(option.selector);
    }

    /**
     * an address of the website with the parameter of the preview, or without it
     */
    function toAddress(href: string, draft: boolean): string {
        const url = new URL(href, window.location.origin);
        url.searchParams.delete(option.queryName);
        if (draft) {
            url.searchParams.set(option.queryName, "1");
        }
        return url.pathname + url.search + url.hash;
    }

    /**
     * loads an address in the preview, without an entry in the history of the backend
     */
    function loadFrame(frame: HTMLIFrameElement, address: string) {
        const frameWindow = getFrameWindow(frame);
        if (!frameWindow || frameWindow.location.href === "about:blank") {
            frame.src = address;
            return;
        }
        const url = new URL(address, window.location.origin);
        // an address that only differs in its hash would scroll instead of loading the page
        if (url.hash && url.pathname + url.search === frameWindow.location.pathname + frameWindow.location.search) {
            frameWindow.location.reload();
            return;
        }
        frameWindow.location.replace(url);
    }

    /**
     * goes on at the position of the page it showed before, and keeps the draft on the pages opened from it
     */
    function handleFrameLoad(frame: HTMLIFrameElement) {
        const frameWindow = getFrameWindow(frame);
        if (!frameWindow || frameWindow.location.href === "about:blank") {
            return;
        }
        const { pathname, search } = frameWindow.location;
        const draft = frame.dataset.draft === "true";
        // e.g. a redirect of the server or of a listener dropped the parameter
        if (draft && !new URLSearchParams(search).has(option.queryName)) {
            loadFrame(frame, toAddress(frameWindow.location.href, true));
            return;
        }
        if (position?.path === pathname) {
            frameWindow.scrollTo({ top: position.scroll, behavior: "instant" });
        }
        position = { path: pathname, scroll: frameWindow.scrollY, draft };
        frameWindow.addEventListener("scroll", () => {
            position = { path: pathname, scroll: frameWindow.scrollY, draft };
        }, { passive: true });
        // a page opened from the preview shows the same draft, another website opens in a tab of its own
        frameWindow.document.addEventListener("click", event => {
            const link = (event.target as Element | null)?.closest?.<HTMLAnchorElement>("a[href]");
            if (!link || !/^https?:$/.test(link.protocol) || link.getAttribute("href")?.startsWith("#")) {
                return;
            }
            if (link.origin !== window.location.origin) {
                link.target = "_blank";
                link.relList.add("noopener");
            } else if (frame.dataset.draft === "true") {
                const url = new URL(toAddress(link.href, true), window.location.origin);
                const kept = option.queryNameKept ? new URLSearchParams(search).get(option.queryNameKept) : null;
                if (kept !== null) {
                    url.searchParams.set(option.queryNameKept!, kept);
                }
                link.href = url.pathname + url.search + url.hash;
            }
        }, true);
        option.onLoad?.(frameWindow);
    }

    /**
     * a preview that a refresh rendered anew goes on with the page it showed before - with the draft, if it showed it
     * (once saved, the draft of the session is gone, so the page shows what is saved)
     */
    function restoreFrame() {
        const frame = getFrame();
        if (!frame || frame.dataset.initialized) {
            return;
        }
        frame.dataset.initialized = "true";
        if (!position || (position.path === "/" && !position.draft)) {
            return;
        }
        if (position.draft) {
            frame.dataset.draft = "true";
        }
        frame.src = toAddress(position.path, position.draft);
    }

    return {
        getFrame,
        update(address) {
            const frame = getFrame();
            if (!frame) {
                return;
            }
            frame.dataset.draft = "true";
            loadFrame(frame, toAddress(address ?? getFrameWindow(frame)?.location.href ?? "/", true));
        },
        getAddress() {
            const frame = getFrame();
            const frameWindow = frame ? getFrameWindow(frame) : null;
            if (!frame || !frameWindow || frameWindow.location.href === "about:blank") {
                return null;
            }
            return toAddress(frameWindow.location.href, frame.dataset.draft === "true");
        }
    };
}

/**
 * the window of a preview - null while it shows a page of another origin, which can not be read
 */
function getFrameWindow(frame: HTMLIFrameElement): Window | null {
    try {
        return frame.contentWindow?.location.origin === window.location.origin ? frame.contentWindow : null;
    } catch {
        return null;
    }
}
