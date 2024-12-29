/**
 * 
 * @param {import("@hubsome/types").Backup} backupItem 
 * @returns {import("@hubsome/types").Backup}
 */
function extend(backupItem) {
    backupItem._resource = "backup";
    return backupItem
}

export {
    extend
}