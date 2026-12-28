import type { NextConfig } from "next";
import { ART_PREFIX, projectHost } from "./lib/media";

const host = projectHost(process.env.SUPABASE_URL);
const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  experimental: { serverActions: { bodySizeLimit: "5mb" } },
  images: {
    localPatterns: [{ pathname: "/art/**", search: "" }],
    remotePatterns: host
      ? [
          {
            protocol: "https",
            hostname: host,
            port: "",
            pathname: ART_PREFIX + "**",
            search: "",
          },
        ]
      : [],
    formats: ["image/webp"],
    minimumCacheTTL: 3600,
    dangerouslyAllowSVG: false,
  },
};
export default config;
