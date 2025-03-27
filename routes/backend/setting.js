import express from "express";
const router = express.Router();
import os from "os";

import * as database from "../../scripts/database/index.js";
import * as theme from "../../scripts/theme/index.js";
import * as core from "../../scripts/core/index.js";

router.get("/", function (req, res) {
    res.render("site/setting/index", {});
});

router.get("/core", function (req, res) {
    res.render("site/setting/core", {});
});

router.get("/theme", async function (req, res) {
    const themeActiveData = await database.theme.data.getActive();
    themeActiveData.view = await theme.active.getView();
    themeActiveData.layout = await theme.active.getLayout();
    res.render("site/setting/theme", {
        theme_active: themeActiveData
    });
});

router.get("/email/template", function (req, res) {
    res.render("site/email/template", {});
});

router.get("/system", async function (req, res) {
    const storage = {
        file: {
            name: "Dateisystem",
            item: {},
            total: {
                size: 0,
                amount: 0,
                quota: 0
            }
        },
        table: {
            name: "Datenbank",
            item: {},
            total: {
                size: 0,
                amount: 0,
                quota: 0
            }
        },
        total: {
            size: 0,
            amount: 0
        }
    };
    class StorageItemInit {
        constructor(name) {
            this.name = name;
            this.size = 0;
            this.amount = 0;
            this.quota = {
                relative: 0,
                total: 0
            };
        }
    }
    // ----------
    // tables
    // ----------
    const tableSizeAll = await database.setup.utility.getTableAllSize();
    tableSizeAll.forEach(function (tableItem) {
        storage.table.item[tableItem.name] = new StorageItemInit(
            tableItem.name
        );
        storage.table.item[tableItem.name].size = tableItem.size;
        storage.table.item[tableItem.name].amount = tableItem.amount;
        storage.table.total.size += tableItem.size;
        storage.total.size += tableItem.size;
        storage.table.total.amount += tableItem.amount;
        storage.total.amount += tableItem.amount;
    });
    // ----------
    // files
    // ----------
    const fileAll = await database.file.all.get();
    if (fileAll !== null) {
        fileAll.forEach(function (fileItem) {
            if (fileItem.kind in storage.file.item === false) {
                storage.file.item[fileItem.kind] = new StorageItemInit(
                    fileItem.kind
                );
            }
            storage.file.item[fileItem.kind].size += fileItem.size;
            storage.file.total.size += fileItem.size;
            storage.total.size += fileItem.size;
            storage.file.item[fileItem.kind].amount++;
            storage.file.total.amount++;
            storage.total.amount++;
        });
    }
    // --------------------
    // system
    // --------------------
    const systemMemoryTotal = os.totalmem();
    const systemMemoryFree = os.freemem();
    const appMemmory = process.memoryUsage();
    // caches
    class CacheStatInit {
        constructor(cacheItem) {
            this.amount = cacheItem.size;
            this.total = {
                absolute: 0,
                relative: (0 / 0) * 100
            };
        }
    }
    const systemData = {
        platform: os.platform(),
        memory: {
            free: {
                absolute: systemMemoryFree,
                relative: (systemMemoryFree / systemMemoryTotal) * 100
            },
            total: systemMemoryTotal,
            used: {
                absolute: systemMemoryTotal - systemMemoryFree,
                relative:
                    ((systemMemoryTotal - systemMemoryFree) /
                        systemMemoryTotal) *
                    100
            },
            app: {
                cache: {
                    session: new CacheStatInit(core.cache.session.cache),
                    core: new CacheStatInit(core.cache.core.cache)
                },
                absolute: appMemmory.rss,
                relative:
                    (appMemmory.rss / (systemMemoryTotal - systemMemoryFree)) *
                    100
            }
        },
        type: os.type(),
        architecture: os.arch(),
        cpu: os.cpus()
    };
    // calculate the absolute and relative quotas
    calculateQuota("file");
    calculateQuota("table");
    res.render("site/setting/system", {
        title: [
            {
                name: "Einstellungen",
                link: "/backend/setting"
            },
            {
                name: "Systeminformationen",
                link: "/backend/setting/system"
            }
        ],
        storage: storage,
        system: systemData
    });

    /**
     *
     * @param {String} type e.g. "file" or "table"
     */
    function calculateQuota(type) {
        for (let key in storage[type].item) {
            storage[type].item[key].quota.relative =
                (storage[type].item[key].size / storage[type].total.size) * 100;
            storage[type].item[key].quota.total =
                (storage[type].item[key].size / storage[type].size) * 100;
        }
        storage[type].total.quota =
            (storage[type].total.size / storage.total.size) * 100;
    }
});

export default router;
