// --------------------------------------------------
// to do
// --------------------------------------------------
import Handlebars from "handlebars";

export default function (context, options) {
	try {
		let result = "";
		const isObject = typeof context === "object";
		const objectKeys = isObject ? Object.keys(context) : null;
		if (isObject) {
			context = Object.values(context)
		}
		if (context && context.length > 0) {
			let data;
			if (options.data) {
				data = Handlebars.create().createFrame(options.data);
			}
			if (options.hash?.id) {
				let navigationIndex = context.findIndex(function (item) {
					return item.code == options.hash.id
				});
				if (context[navigationIndex].section.length > 0) {
					context[navigationIndex].section.forEach(function (sectionItem) {
						result += options.fn(sectionItem)
					})
				}
			} else {
				// ----------
				// filtering
				// ----------
				// make sure that the filter hash was provided and that it looks valid (format [key]:[value] or [key]: [value])
				if ("filter" in options.hash && /:/g.test(options.hash.filter)) {
					// strip away the whitespaces and get multiple filter options if present
					const filterItems = options.hash.filter.split(",");
					// check if multiple filter options where found
					if (filterItems.length > 0) {
						// filter for each filter option one by one
						// the order of the filter queries matters
						for (const item of filterItems) {
							filterContext(context, item)
						}
					} else {
						// only filter once
						filterContext(context, options.hash.filter)
					}
					// shared function that applies the detected filter
					function filterContext(contextModified, filterQuery) {
						// get each key and value of the individual filter query
						let method = null;
						const regexMethod = /[A-Z].*?(?=\()/gm;
						if (regexMethod.test(filterQuery)) {
							method = filterQuery.match(regexMethod)[0].toLowerCase();
						}
						filterQuery = filterQuery.replace(regexMethod, "").replace(/^\(|\)$/gm, "")
						let [ key, value ] = filterQuery.split(":");
						if (/true|false/g.test(value)) {
							value = (value === "true")
						}
						// enable the use of booleans by converting them from type "string" to "boolean"
						let level = null;
						if (/\./g.test(key)) {
							level = key.split(".");
							applyFilter(contextModified, level)
						} else {
							applyFilter(contextModified, key)
						}

						function applyFilter(contextModified, key) {
							// filtering
							context = contextModified.filter(function (item) {
								if (Array.isArray(key) && typeof item[key[0]] === "object") {
									// ----------
									// multi dimensional filters
									// ----------
									try {
										let object = item[key[0]];
										// start with an offset of one index since the [0] is the identifier of the root object
										for (const keyItem of key.slice(1)) {
											// check if the current level is present as object key in the current iteration
											if (method && Array.isArray(object)) {
												switch (method) {
													case "some":
														return object.some(function(item) {
															return item[keyItem] == value
														})
												}
											}
											if (keyItem in object) {
												// overwrite the root object for the next iteration step
												object = object[keyItem]
											} else {
												// exit the iterations to return false for the filter item
												throw "not found"
											}

										}
										// when all keys where processed, the array item can be marked as true to remain in the filter
										return object == value
									} catch (error) {
										// an error was thrown which means that the filter does not apply, so "false" can be returned
										return false
									}
								} else {
									// ----------
									// one dimensional filter
									// ----------
									return item[key] == value
								}
							})
						}
					}
				}
				function getSortProperty(item, selector) {
					if (/\./gm.test(selector)) {
						let result = item;
						const split = selector.split(".");
						for (const item of split) {
							result = result[item]
						}
						return result
					}
					return item[selector]
				}

				// after all filtering is done
				if (options.hash.sort) {
					if (/:/gm.test(options.hash.sort)) {
						const [ sortKey, sortMethod ] = options.hash.sort.split(":");
						switch (sortMethod) {
							case "descending":
								context.sort(function(a, b) {
									a = getSortProperty(a, sortKey);
									b = getSortProperty(b, sortKey);
									if (a > b) {
										return -1
									}
									if (a < b) {
										return 1
									}
									return 0
								})
								break;
							case "ascending":
								context.sort(function(a, b) {
									a = getSortProperty(a, sortKey);
									b = getSortProperty(b, sortKey);
									if (a > b) {
										return 1
									}
									if (a < b) {
										return -1
									}
									return 0
								})
								break;
							default:
								throw "invalid sorting method provided"
						}
					} else {
						context.sort(function(a, b) {
							if (a > b) {
								return -1
							}
							if (a <b) {
								return 1
							}
							return 0
						})
					}
				}
				let iteration = 0;
				while (iteration < context.length) {
					data.index = iteration;
					data.last = false;
					data.first = false;
					if (iteration == 0) {
						data.first = true;
					}
					if (iteration == context.length - 1) {
						data.last = true;
					}
					if (isObject) {
						data.key = objectKeys[iteration]
					}
					result += options.fn(context[iteration], {
						data: data
					});
					iteration++;
				}
			}
		}
		return result
	} catch (error) {
		return options.fn(error)
	}
}
