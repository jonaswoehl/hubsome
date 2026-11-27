/**
 * paginates a list, `queryPage` is 1-based and clamped to the existing pages
 */
export class ResourcePagination {
    meta: {
        total: number;
        limit: number;
        page: number;
        /** 1-based position of the first item of the current page, 0 for an empty list */
        from: number;
        /** 1-based position of the last item of the current page */
        to: number;
    };
    page: {
        total: number;
        current: number;
        first: number;
        last: number;
        next: number | null;
        previous: number | null;
        all: {
            index: number;
            current: boolean;
        }[];
        /** the pages around the current one, for a compact page navigation */
        range: {
            index: number;
            current: boolean;
        }[];
    };
    current: Record<string, any>;
    constructor(
        resourceArray: Record<string, any>[],
        queryLimit: number,
        queryPage: number
    ) {
        if (queryLimit < 1) {
            throw "pagination limit must be at least 1";
        }
        const total = resourceArray.length;
        const pageTotal = Math.max(1, Math.ceil(total / queryLimit));
        const page = Math.min(Math.max(1, queryPage || 1), pageTotal);
        const offset = (page - 1) * queryLimit;
        this.current = trimArray(resourceArray, queryLimit, offset);
        this.meta = {
            total,
            limit: queryLimit,
            page,
            from: total > 0 ? offset + 1 : 0,
            to: offset + this.current.length
        };
        const all = new Array(pageTotal).fill(null).map(function (item, index) {
            return {
                index: index + 1,
                current: index + 1 === page
            };
        });
        const rangeStart = Math.max(1, Math.min(page - 2, pageTotal - 4));
        this.page = {
            total: pageTotal,
            current: page,
            first: 1,
            last: pageTotal,
            next: page < pageTotal ? page + 1 : null,
            previous: page > 1 ? page - 1 : null,
            all,
            range: all.slice(rangeStart - 1, rangeStart + 4)
        };
    }
}

/**
 * sorts an array of objects alphabetically by a provided object key
 */
export function orderAlphabetically<T extends Record<string, any>>(
    array: T[] | Record<string, any>[],
    key: string
): T[] | Record<string, any>[] {
    return array.sort(function (a, b) {
        const itemA = a[key].toUpperCase();
        const itemB = b[key].toUpperCase();
        if (itemA < itemB) {
            return -1;
        }
        if (itemA > itemB) {
            return 1;
        }
        return 0;
    });
}

/**
 * cuts a section out of an array
 */
export function trimArray<T extends Record<string, any>>(
    array: T[] | Record<string, any>[],
    limit: number,
    offset?: number
): T[] | Record<string, any>[] {
    if (typeof offset === "undefined") {
        offset = 0;
    }
    const start = 0 + offset;
    const end = start + limit;
    return array.filter(function (item, index) {
        return index >= start && index < end;
    });
}
