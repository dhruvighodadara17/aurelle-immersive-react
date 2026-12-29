import { defineConfig, loadEnv } from "vite";
import { POST } from "./api/subscribe.js";

// Serves api/subscribe.js in dev and preview, as the host does in production
const serve = ({ middlewares }) => {
  middlewares.use("/api/subscribe", async (req, res) => {
    if (req.method !== "POST") { res.statusCode = 405; return res.end(); }
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const out = await POST(new Request("http://localhost/api/subscribe", { method: "POST", body: Buffer.concat(chunks) }));
    res.statusCode = out.status;
    res.setHeader("Content-Type", "application/json");
    res.end(await out.text());
  });
};

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), ["GOOGLE_", "CONTACT_", "EMAIL_"]);
  for (const key in env) process.env[key] ??= env[key];
  return { plugins: [{ name: "api", configureServer: serve, configurePreviewServer: serve }] };
});
