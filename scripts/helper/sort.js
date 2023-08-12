import { sortByQuery } from "../shared/sort.js";

export default function(array, query, options) {
    try {
        return sortByQuery(array, query)
    } catch(error) {
        console.log(error)
        return ""
    }
}