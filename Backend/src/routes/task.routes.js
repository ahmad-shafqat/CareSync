const router = require("express").Router();

const taskController = require("../controllers/task.controller");
const auth = require("../middlewares/auth.middleware");

// Create task
router.post("/", auth, taskController.createTask);

// Get all tasks of logged-in user
router.get("/", auth, taskController.getTasks);

// Update task
router.put("/:id", auth, taskController.updateTask);

// Delete task
router.delete("/:id", auth, taskController.deleteTask);

module.exports = router;