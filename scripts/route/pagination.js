class ResourcePagination {
    constructor(resourceArray, queryLimit, queryPage) {
        if (queryLimit < 1) {
            throw "pagination limit must be at least 1"
        }
        if (queryPage < 0) {
            throw "pagination page must be at least 0"
        }
        this.meta = {
            total: resourceArray.length,
            limit: queryLimit,
            page: queryPage
        }
        const pageTotal = Math.round(this.meta.total / this.meta.limit);
        this.page = {
            total: pageTotal,
            current: queryPage,
            next: (queryPage + 1) < pageTotal ? queryPage + 1 : null,
            previous: (queryPage - 1) > 0 ? queryPage - 1 : null,
            all: new Array(pageTotal).fill(null).map(function (item, index) {
                return {
                    index: index + 1,
                    current: index + 1 == queryPage ? true : false
                }
            })
        }
        this.current = trimArray(resourceArray, queryLimit, queryLimit * queryPage)
    }
}

function orderAlphabetically(array, key) {
    return array.sort(function (a, b) {
        const itemA = a[key].toUpperCase();
        const itemB = b[key].toUpperCase();
        if (itemA < itemB) {
            return -1
        }
        if (itemA > itemB) {
            return 1
        }
        return 0
    })
}

function trimArray(array, limit, offset) {
    if (typeof offset == "undefined") {
        offset = 0
    }
    const start = 0 + offset;
    const end = start + limit;
    return array.filter(function (item, index) {
        return index >= start && index <= end
    });
}

export { 
    ResourcePagination, 
    trimArray, 
    orderAlphabetically 
}