const router = require("express").Router();
const reviewController = require("../controllers/review");
const auth = require("../middlewares/auth");

router.post("/", auth, reviewController.createReview);

module.exports = router;
