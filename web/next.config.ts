import type { NextConfig } from "next";

// `npm run build:demo` (scripts/build-demo.mjs) sets NEXT_PUBLIC_DEMO=1 to
// produce a fully static export for GitHub Pages. The normal app build is
// unchanged.
const isDemo = process.env.NEXT_PUBLIC_DEMO === "1";
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || undefined;

const nextConfig: NextConfig = isDemo
  ? {
      output: "export",
      distDir: "out", // export target (also keeps the dev server's .next untouched)
      basePath,
      trailingSlash: true,
      images: { unoptimized: true },
      // Route handlers are moved aside during the export, which leaves the
      // generated route-type validator pointing at missing files. The
      // normal build still type-checks everything.
      typescript: { ignoreBuildErrors: true },
    }
  : {};

export default nextConfig;
