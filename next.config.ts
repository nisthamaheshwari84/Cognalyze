import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  devIndicators: false,
  serverExternalPackages: ["pdf-parse"],
  outputFileTracingExcludes: {
    "*": [
      ".env*",
      "tests/**",
      "docs/**",
      "coverage/**",
      "interview-intelligence/**",
    ],
  },
  webpack: (config, { isServer }) => {
    config.watchOptions = {
      ...(config.watchOptions || {}),
      aggregateTimeout: 300,
      ignored: [
        "**/node_modules/**",
        "**/.git/**",
        "**/.next/**",
        "**/data/**",
        "**/tests/**",
        "**/docs/**",
        "**/coverage/**",
        "**/interview-intelligence/**",
      ],
    };

    if (!isServer) {
      config.resolve = config.resolve || {};
      config.resolve.fallback = {
        ...config.resolve.fallback,
        dns: false,
        fs: false,
        path: false,
        net: false,
        tls: false,
        child_process: false,
        encoding: false,
        "node:sqlite": false,
        sqlite: false,
      };
    }
    return config;
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=()" },
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
          {
            key: "Content-Security-Policy-Report-Only",
            value:
              "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self' https://*.supabase.co wss://*.supabase.co https://*.googleapis.com https://*.firebaseio.com https://api.github.com https://interview-intelligence-sigma.vercel.app; frame-src 'self' https://interview-intelligence-sigma.vercel.app; frame-ancestors 'none'; base-uri 'self'; form-action 'self';",
          },
        ],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/interview",
        destination: "/student/practice-interview",
        permanent: false,
      },
      {
        source: "/student/learn",
        destination: "/skill-practice",
        permanent: false,
      },
      {
        source: "/student/learn/:path*",
        destination: "/skill-practice",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;