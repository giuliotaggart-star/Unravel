import { defineConfig } from "@lovable.dev/vite-tanstack-config";

function pagesBase(): string {
  if (!process.env["GITHUB_ACTIONS"]) return "/";
  const repo = (process.env["GITHUB_REPOSITORY"] ?? "").split("/")[1];
  return repo ? `/${repo}/` : "/";
}

export default defineConfig({
  // On GitHub Pages the site lives under the repository's name. Reading the name from the build
  // environment (owner/repo) keeps the address right if the repository is ever renamed.
  vite: { base: pagesBase() },
  tanstackStart: {
    spa: { enabled: true },
    server: { entry: "server" },
  },
});
