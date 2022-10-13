class ResourcePagination {
    constructor(resourceArray, queryLimit, queryPage, queryOrderBy) {
      this.item = {
        total: resourceArray.length,
        order_by: queryOrderBy,
        limit: queryLimit
      }
      const pageTotal = Math.round(this.item.total / this.item.limit)
      this.page = {
        total: pageTotal,
        current: queryPage,
        next: (queryPage + 1) < pageTotal ? queryPage + 1 : null,
        previous: (queryPage - 1) > 0 ? queryPage - 1 : null,
        item: new Array(pageTotal).fill(null).map(function(item, index) {
          return {
            index: index + 1,
            current: index + 1 == queryPage ? true : false
          }
        })
      }
    }
  }

function orderAlphabetically(array, key) {
  array.sort(function(a, b) {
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
  return array.filter(function(item, index) {
    return index >= start && index <= end
  });
}

  export { ResourcePagination, trimArray, orderAlphabetically }