import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { SCRIPT_CLIENT_UA_HEADER } from "./src/lib/script-client";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Short URLs: /{id} serves the script to curl/wget/PowerShell and a page to browsers.
  // afterFiles: real routes always win over the id pattern.
  async rewrites() {
    const id = ":id([0-9A-Za-z]{8,12})";
    return {
      beforeFiles: [],
      afterFiles: [
        { source: `/${id}.ps1`, destination: "/api/script/:id.ps1" },
        { source: `/${id}.sh`, destination: "/api/script/:id.sh" },
        {
          source: `/${id}`,
          has: [{ type: "header", key: "user-agent", value: SCRIPT_CLIENT_UA_HEADER }],
          destination: "/api/script/:id",
        },
        { source: `/${id}`, missing: [{ type: "header", key: "user-agent" }], destination: "/api/script/:id" },
        { source: `/${id}`, destination: "/l/:id" },
      ],
      fallback: [],
    };
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default withNextIntl(nextConfig);
