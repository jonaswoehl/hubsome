/*
built in modules
*/
import express from "express";
const app = express.Router();

app.get("/", function(req, res) {
  res.render("error", {
    errorMessage: req.query.message
  })
})

export default app;
