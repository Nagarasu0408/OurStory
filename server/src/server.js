require("dotenv").config();

const app = require("./app");
const connectDatabase = require("./config/db");

const PORT = Number(process.env.PORT) || 5000;

async function startServer() {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error("Set JWT_SECRET in server/.env to a random secret of at least 32 characters.");
  }

  await connectDatabase();

  app.listen(PORT, () => {
    console.log(`CoWrite API listening on http://localhost:${PORT}`);
  });
}

startServer().catch((error) => {
  console.error("Server startup failed:", error.message);
  process.exit(1);
});
