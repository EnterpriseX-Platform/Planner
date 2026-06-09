import type { NextConfig } from "next";

const basePath = process.env.BASE_PATH || "";

const nextConfig: NextConfig = {
  output: "standalone",
  basePath: basePath || undefined,
  trailingSlash: false,
  async redirects() {
    // If a basePath is configured, redirect bare URLs (without the prefix)
    // to their basePath-scoped equivalents so links like http://host/signin work.
    if (!basePath) return [];
    return [
      { source: "/",        destination: `${basePath}`,        permanent: false, basePath: false },
      { source: "/signin",  destination: `${basePath}/signin`, permanent: false, basePath: false },
      { source: "/signup",  destination: `${basePath}/signup`, permanent: false, basePath: false },
    ];
  },
};

export default nextConfig;
