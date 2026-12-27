import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // GitHub Pages serves the app from /WeddingOS rather than the domain root.
  basePath: "/WeddingOS",
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
};

export default nextConfig;
