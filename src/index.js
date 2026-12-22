require("dotenv").config();

const platform = process.argv[2] || "both";

async function start() {
  const jobs = [];

  if ((platform === "both" || platform === "whatsapp") && process.env.ENABLE_WHATSAPP !== "false") {
    jobs.push(require("./whatsapp").startWhatsApp());
  }
  if ((platform === "both" || platform === "discord") && process.env.ENABLE_DISCORD !== "false") {
    jobs.push(require("./discord").startDiscord());
  }

  if (!jobs.length) {
    throw new Error("No platform enabled. Check ENABLE_WHATSAPP and ENABLE_DISCORD.");
  }
  await Promise.all(jobs);
}

process.on("unhandledRejection", error => console.error("[NOVARA] Unhandled rejection:", error));
process.on("uncaughtException", error => {
  console.error("[NOVARA] Uncaught exception:", error);
  process.exitCode = 1;
});

// The OpenTelemetry register hook listens for SIGTERM to flush spans, which stops Node
// from exiting by itself. Give the flush a moment, then exit.
process.once("SIGTERM", () => setTimeout(() => process.exit(0), 2000));

start().catch(error => {
  console.error("[NOVARA] Startup failed:", error);
  process.exit(1);
});
