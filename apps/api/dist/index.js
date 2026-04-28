import express from "express";
import cors from "cors";
import path from "node:path";
import { env } from "./lib/env.js";
import { logger } from "./lib/logger.js";
import { connectMongo } from "./lib/mongo.js";
import { ensureStorage } from "./services/storage.js";
import v1 from "./routes/v1.js";
async function main() {
    await connectMongo();
    await ensureStorage();
    const app = express();
    app.use(cors({ origin: true, credentials: true }));
    app.use(express.json({ limit: "2mb" }));
    // Serve generated assets
    app.use("/storage", express.static(path.resolve(env.STORAGE_DIR)));
    app.get("/health", (_req, res) => res.json({ ok: true }));
    app.use("/v1", v1);
    app.listen(env.PORT, () => {
        logger.info({ port: env.PORT }, "API listening");
    });
}
main().catch((e) => {
    logger.error({ err: e }, "Fatal startup error");
    process.exit(1);
});
