

require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });

const app = require("./app");

const connectDB = require("./config/db");

// Database Connection
connectDB();

// Port
const PORT = process.env.PORT || 5000;

// Start Server
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
