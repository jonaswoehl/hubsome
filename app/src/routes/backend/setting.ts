import express from "express";
const router = express.Router();

import type { HTTPRequest, HTTPResponse } from "@types";
import { listScheduleJob } from "@src/scripts/core/schedule_job/registry.js";
import { getReports } from "@src/scripts/shared/csp.js";
import { getBackgroundJobView } from "@src/scripts/view/background_job.js";
import { getThemeSettingView } from "@src/scripts/view/setting.js";

router.get("/", function (req, res) {
    res.render("site/setting/index", {});
});

router.get("/core", function (req, res) {
    res.render("site/setting/core", { csp_report: getReports() });
});

router.get("/theme", async function (req, res) {
    res.render("site/setting/theme", await getThemeSettingView());
});

router.get("/email/template", function (req, res) {
    res.render("site/email/template", {});
});

router.get("/system", async function (req: HTTPRequest, res: HTTPResponse) {
    const scheduleJob = listScheduleJob();
    res.render("site/setting/system", {
        core_schedule_job: scheduleJob.filter(item => item.source === "core"),
        extension_schedule_job: scheduleJob.filter(item => item.source === "extension"),
        background_job_view: await getBackgroundJobView(res.locals.session.user!.uuid, res.locals.connection)
    });
});

export default router;
