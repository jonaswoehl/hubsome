// --------------------------------------------------
// built in modules
// --------------------------------------------------
import express from "express";
const app = express.Router();
// --------------------------------------------------
// custom modules
// --------------------------------------------------
import * as database from "../../scripts/database/index.js";

app.get("/", async function(req, res) {
  let fileBackup = await database.file.all.getByKind("backup");
  res.render("backend/backup/index", {
    title: [{
      name: "Einstellung",
      link: "/backend/setting"
    }, {
      name: "Datensicherung",
      link: "/backend/backup"
    }],
    file: {
      data: fileBackup
    }
  })
})

export default app;
