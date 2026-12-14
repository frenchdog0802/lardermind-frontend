/* global process */
import { copyFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { join } from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

/**
 * Cloudflare Pages serves `404.html` (with HTTP 404) for paths that match no file and
 * no `_redirects` rule. Ship the SPA shell as 404.html so unknown URLs get a real 404
 * status while still rendering the app's NotFound page.
 */
function spaNotFoundPage() {
    return {
        name: "spa-404-page",
        apply: "build",
        writeBundle(options) {
            const dir = options.dir;
            if (!dir) return;
            copyFileSync(join(dir, "index.html"), join(dir, "404.html"));
        },
    };
}

/** Short git SHA (or VITE_BUILD_SHA) shown in the footer so QA can confirm the build. */
function buildSha() {
    if (process.env.VITE_BUILD_SHA) return process.env.VITE_BUILD_SHA;
    try {
        return execSync("git rev-parse --short HEAD", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
    } catch {
        return "unknown";
    }
}

export default defineConfig({
    define: { __BUILD_SHA__: JSON.stringify(buildSha()) },
    plugins: [react(), spaNotFoundPage()],
    server: {
        proxy: {
            "/api": {
                target: "http://127.0.0.1:8787",
                changeOrigin: true,
            },
            "/auth": {
                target: "http://127.0.0.1:8787",
                changeOrigin: true,
            },
        },
    },
    build: {
        emptyOutDir: true,
        outDir: "dist/app",
    },
});
