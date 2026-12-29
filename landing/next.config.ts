import type { NextConfig } from "next";

// Dashboard photos come from the API, so Next.js may resize them.
const api = new URL(process.env.NEXT_PUBLIC_API_BASE_URL || "https://api.thattreeguyts.com");

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      new URL("/storage/**", api),
      {
        protocol: "http",
        hostname: "localhost",
        port: "8000",
        pathname: "/storage/**",
      },
      {
        protocol: "https",
        hostname: "ready-ally-thattreeguy-134e425d.koyeb.app",
        pathname: "/storage/**",
      },
    ],
  },
  // The film's frames and clips never change under the same name; a new version needs a new file name.
  async headers() {
    return ["film", "phone", "video"].map((folder) => ({
      source: `/${folder}/:file*`,
      headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
    }));
  },
  // The privacy policy used to be a blog article.
  async redirects() {
    return [{ source: "/blog/privacy-policy", destination: "/privacy-policy", permanent: true }];
  },
  // This solves the CORS "blocked by policy" errors
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: 'https://ready-ally-thattreeguy-134e425d.koyeb.app/api/:path*',
      },
    ];
  },
};

export default nextConfig;