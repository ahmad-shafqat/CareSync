const express = require("express");

const app = express();
const cors = require("cors");


// Routes
const userRoutes = require("./routes/user.routes");
const taskRoutes = require("./routes/task.routes");


// Middleware
app.use(express.json());
app.use(cors());


// Test Route
app.get("/", (req, res) => {
  res.send("API Running...");
});


// User Routes
app.use("/api/users", userRoutes);
// Task Routes
app.use("/api/tasks", taskRoutes);

// Export App
module.exports = app;