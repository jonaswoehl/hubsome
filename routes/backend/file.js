import express from "express";
const router = express.Router();
// --------------------------------------------------
// custom modules
// --------------------------------------------------
import * as database from "../../scripts/database/index.js";

router.get("/", async function(req, res) {
  // default path if none was provided as url query
  const pathName = req.query.path ? req.query.path : "/";
  const pathLevelData = await database.file.data.getPathLevel(pathName);
  // get all items of the requested path
  const pathData = await database.file.all.getByPath(pathName);
  const fileAll = pathData !== null ? pathData.filter(function(fileItem) {
    return fileItem.kind === "file"
  }) : null;
  const advisorData = await database.advisor.all.get();
  const membershipData = await database.membership.all.get();
  const userData = await database.user.all.get();
  const tagData = await database.tag.all.get();
  res.render("site/file/index", {
    title: [{
      name: "Datei",
      link: "/backend/file"
    }],
    advisor: advisorData,
    file: {
      path: {
        data: fileAll,
        name: pathName,
        request: pathName,
        level: pathLevelData
      }
    },
    membership: membershipData,
    tag: tagData,
    user: userData
  })
})


export default router;
