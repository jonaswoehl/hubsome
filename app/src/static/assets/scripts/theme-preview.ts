/**
 * the preview of the options of the theme (setting/theme): the website in an iframe next to the form. every change is
 * kept on the server for this session by the listener setting/theme/preview-config, which then calls
 * `window.updateThemePreview` - the page is loaded again with the parameter that asks for these values. nothing is saved
 */
const previewQueryName = "@hubsome-theme-preview";

/** where the preview was before a refresh of the backend (e.g. after saving) rendered it anew */
let position: { path: string; scroll: number } | null = null;

function getFrame(): HTMLIFrameElement | null {
    return document.querySelector<HTMLIFrameElement>("iframe[data-theme-preview]");
}

/** the window of the preview - null while it shows a page of another origin, which can not be read */
function getFrameWindow(frame: HTMLIFrameElement): Window | null {
    try {
        return frame.contentWindow?.location.origin === window.location.origin ? frame.contentWindow : null;
    } catch {
        return null;
    }
}

/** an address of the website with the parameter of the preview, or without it */
function getAddress(href: string, draft: boolean): string {
    const url = new URL(href, window.location.origin);
    url.searchParams.delete(previewQueryName);
    if (draft) {
        url.searchParams.set(previewQueryName, "1");
    }
    return url.pathname + url.search + url.hash;
}

/** loads an address in the preview, without an entry in the history of the backend */
function loadFrame(frame: HTMLIFrameElement, address: string) {
    const frameWindow = getFrameWindow(frame);
    if (!frameWindow) {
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

function handleFrameLoad(frame: HTMLIFrameElement) {
    const frameWindow = getFrameWindow(frame);
    if (!frameWindow || frameWindow.location.href === "about:blank") {
        return;
    }
    const { pathname, search } = frameWindow.location;
    const draft = frame.dataset.draft === "true";
    // e.g. a redirect of the server or of a listener dropped the parameter
    if (draft && !new URLSearchParams(search).has(previewQueryName)) {
        loadFrame(frame, getAddress(frameWindow.location.href, true));
        return;
    }
    if (position?.path === pathname) {
        frameWindow.scrollTo({ top: position.scroll, behavior: "instant" });
    }
    position = { path: pathname, scroll: frameWindow.scrollY };
    frameWindow.addEventListener("scroll", () => {
        position = { path: pathname, scroll: frameWindow.scrollY };
    }, { passive: true });
    // a page opened from the preview shows the same values, another website opens in a tab of its own
    frameWindow.document.addEventListener("click", event => {
        const link = (event.target as Element | null)?.closest?.<HTMLAnchorElement>("a[href]");
        if (!link || !/^https?:$/.test(link.protocol) || link.getAttribute("href")?.startsWith("#")) {
            return;
        }
        if (link.origin !== window.location.origin) {
            link.target = "_blank";
            link.relList.add("noopener");
        } else if (frame.dataset.draft === "true") {
            link.href = getAddress(link.href, true);
        }
    }, true);
}

/** a preview that a refresh rendered anew goes on with the page it showed before */
function restoreFrame() {
    const frame = getFrame();
    if (!frame || frame.dataset.initialized) {
        return;
    }
    frame.dataset.initialized = "true";
    if (position && position.path !== "/") {
        frame.src = position.path;
    }
}

export function initializeThemePreview() {
    window.updateThemePreview = () => {
        const frame = getFrame();
        if (!frame) {
            return;
        }
        frame.dataset.draft = "true";
        loadFrame(frame, getAddress(getFrameWindow(frame)?.location.href ?? "/", true));
    };
    // `load` does not bubble, but is captured - so it applies to the iframe of a refresh as well
    document.addEventListener("load", event => {
        if (event.target instanceof HTMLIFrameElement && event.target === getFrame()) {
            handleFrameLoad(event.target);
        }
    }, true);
    // discarding the changes fires no `input` - the listener is told once the fields have their values back. the event
    // does not bubble, so the form does not count as changed again
    document.addEventListener("reset", event => {
        const option = (event.target as Element).querySelector("[data-theme-option-list]");
        if (option) {
            window.setTimeout(() => option.dispatchEvent(new Event("input")));
        }
    });
    window.hubsome?.on("render", restoreFrame);
    restoreFrame();
    // the iframe may have loaded before this script
    const frame = getFrame();
    if (frame && getFrameWindow(frame)?.document.readyState === "complete") {
        handleFrameLoad(frame);
    }
}
