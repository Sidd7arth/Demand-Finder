import { timingSafeEqual } from "node:crypto";
import path from "node:path";
import express, { type Express } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";

const app: Express = express();

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
const production = process.env.NODE_ENV === "production";

if (production) {
  const password = process.env.DEMAND_FINDER_PASSWORD;
  if (!password || password.length < 16) {
    throw new Error("DEMAND_FINDER_PASSWORD must be at least 16 characters in production.");
  }

  const encoded = Buffer.from("demand-finder:" + password).toString("base64");
  const expected = Buffer.from("Basic " + encoded);

  app.use((req, res, next) => {
    if (req.method === "GET" && req.path === "/api/healthz") return next();

    res.set("Cache-Control", "private, no-store");
    const supplied = Buffer.from(req.get("Authorization") ?? "");
    if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
      res.set("WWW-Authenticate", 'Basic realm="Demand Finder", charset="UTF-8"');
      res.status(401).json({ error: "Authentication required" });
      return;
    }

    const site = req.get("Sec-Fetch-Site");
    if (!["GET", "HEAD", "OPTIONS"].includes(req.method) && site &&
        site !== "same-origin" && site !== "none") {
      res.status(403).json({ error: "Cross-origin writes are disabled" });
      return;
    }
    next();
  });
} else {
  app.use(cors());
}
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api", router);
app.use("/api", (_req, res) => {
  res.status(404).json({ error: "API route not found" });
});

if (production) {
  const webRoot = path.resolve(import.meta.dirname, "../../ideaflow/dist/public");
  app.use(express.static(webRoot));
  app.get("/{*page}", (req, res, next) => {
    if (!req.accepts("html") || path.extname(req.path)) return next();
    res.sendFile("index.html", { root: webRoot });
  });
}

export default app;
