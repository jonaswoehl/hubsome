/**
 * a list whose items are reordered by drag and drop at a handle and by buttons to move them up and down - shared by
 * the cards of the editor and the lists with the attribute `data-sortable` (e.g. the sections of
 * navigation/edit)
 *
 * everything is delegated to the container, so items added later (e.g. from a placeholder) are sortable as well. an
 * item is only draggable while its handle is pressed, so the fields inside of it stay selectable. while dragged, it
 * has the class `dragging` - the other items slide into their new positions (FLIP animation)
 */
export type SortableOptions = {
    /** the items, relative to the container - default: its children except a placeholder */
    item?: string;
    /** the handle to drag an item at, within the item */
    handle?: string;
    /** called once an item was moved - by drag and drop or a button */
    onChange?: (item: HTMLElement) => void;
};

export function initializeSortable(container: HTMLElement, options: SortableOptions = {}) {
    if (container.dataset.sortableInitialized) {
        return;
    }
    container.dataset.sortableInitialized = "true";
    const selectorItem = options.item ?? ":scope > :not(.placeholder)";
    const selectorHandle = options.handle ?? "[data-action=drag-drop]";

    const getItems = () => Array.from(container.querySelectorAll<HTMLElement>(selectorItem));
    const getItem = (target: EventTarget | null) => {
        const items = getItems();
        let element = target instanceof Element ? target : null;
        while (element && element !== container) {
            if (items.includes(element as HTMLElement)) {
                return element as HTMLElement;
            }
            element = element.parentElement;
        }
        return null;
    };
    // its own items only - a sortable list within an item (e.g. the cards of an editor within a card) has its own
    const getDragging = () => getItems().find(item => item.classList.contains("dragging")) ?? null;
    /** whether an element is of this list, not of a sortable list within one of its items */
    const isOwn = (element: Element) => element.closest("[data-sortable-initialized]") === container;

    container.addEventListener("pointerdown", (event) => {
        const handle = event.target instanceof Element ? event.target.closest(selectorHandle) : null;
        if (!handle || !isOwn(handle)) {
            return;
        }
        getItem(handle)?.setAttribute("draggable", "true");
    });
    window.addEventListener("pointerup", () => {
        for (const item of getItems()) {
            if (!item.classList.contains("dragging")) {
                item.removeAttribute("draggable");
            }
        }
    });

    container.addEventListener("dragstart", (event) => {
        const item = getItem(event.target);
        if (!item || event.target !== item) {
            return;
        }
        if (event.dataTransfer) {
            event.dataTransfer.effectAllowed = "move";
            event.dataTransfer.setData("text/plain", "");
        }
        item.classList.add("dragging");
    });

    container.addEventListener("dragover", (event) => {
        const dragging = getDragging();
        if (!dragging) {
            return;
        }
        event.preventDefault();
        if (event.dataTransfer) {
            event.dataTransfer.dropEffect = "move";
        }
        const after = getItemAfter(event.clientY);
        // already at the target position
        if (dragging.nextElementSibling === after || (!after && getItems().at(-1) === dragging)) {
            return;
        }
        animateReorder(() => {
            if (after) {
                after.before(dragging);
            } else {
                // behind the last item - a placeholder after the items stays the last one
                getItems().at(-1)?.after(dragging);
            }
        });
    });

    container.addEventListener("drop", (event) => {
        if (getDragging()) {
            event.preventDefault();
        }
    });

    container.addEventListener("dragend", (event) => {
        const item = getItem(event.target);
        // an item of a list within one of the items ended its drag
        if (!item || event.target !== item) {
            return;
        }
        item.classList.remove("dragging");
        item.removeAttribute("draggable");
        options.onChange?.(item);
    });

    container.addEventListener("click", (event) => {
        const button = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-action=move-up], [data-action=move-down]") : null;
        const item = button && isOwn(button) ? getItem(button) : null;
        if (!button || !item) {
            return;
        }
        const items = getItems();
        const index = items.indexOf(item);
        const up = button.dataset.action === "move-up";
        const target = items[up ? index - 1 : index + 1];
        if (!target) {
            return;
        }
        animateReorder(() => (up ? target.before(item) : target.after(item)));
        options.onChange?.(item);
    });

    /**
     * the item the dragged one is placed before - the first one whose middle is below the pointer
     */
    function getItemAfter(y: number): HTMLElement | null {
        return getItems()
            .filter(item => !item.classList.contains("dragging"))
            .reduce<{ offset: number; element: HTMLElement | null }>(
                (closest, child) => {
                    const box = child.getBoundingClientRect();
                    const offset = y - box.top - box.height / 2;
                    return offset < 0 && offset > closest.offset ? { offset, element: child } : closest;
                },
                { offset: Number.NEGATIVE_INFINITY, element: null }
            ).element;
    }

    /**
     * reorders the items with a FLIP (first, last, invert, play) animation, so they slide into their new position
     * instead of jumping
     */
    function animateReorder(mutate: () => void) {
        const items = getItems();
        const previousRects = new Map(items.map(item => [item, item.getBoundingClientRect()]));
        mutate();
        for (const item of items) {
            const previousRect = previousRects.get(item);
            if (!previousRect) {
                continue;
            }
            const currentRect = item.getBoundingClientRect();
            const deltaX = previousRect.left - currentRect.left;
            const deltaY = previousRect.top - currentRect.top;
            if (deltaX === 0 && deltaY === 0) {
                continue;
            }
            item.style.transition = "none";
            item.style.transform = `translate(${deltaX}px, ${deltaY}px)`;
            requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                    item.style.transition = "";
                    item.style.transform = "";
                });
            });
        }
    }
}
