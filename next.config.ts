import type { NextConfig } from "next";
import path from "path";

const securityHeaders = [
  // Prevent MIME type sniffing
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Prevent clickjacking by disallowing iframes from other origins
  { key: "X-Frame-Options", value: "DENY" },
  // Enable XSS filter in legacy browsers
  { key: "X-XSS-Protection", value: "1; mode=block" },
  // Control referrer information sent with requests
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Restrict browser feature APIs (camera, mic, geolocation, etc.)
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), browsing-topics=()",
  },
  // Content Security Policy — restrictive for a server-rendered Next.js app
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      // Allow Next.js inline scripts and eval (required for HMR in dev, hydration in prod)
      "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
      // Allow styles from self and inline (required for CSS-in-JS / Tailwind)
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      // Allow fonts from Google Fonts
      "font-src 'self' https://fonts.gstatic.com",
      // Allow images from self and data URIs (for charts) and allowed CDNs
      "img-src 'self' data: https://images.unsplash.com https://ui-avatars.com",
      // Allow API connections to self only
      "connect-src 'self'",
      // Prevent object/embed/frame injection
      "object-src 'none'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; "),
  },
  // HTTP Strict Transport Security (1 year, include subdomains)
  {
    key: "Strict-Transport-Security",
    value: "max-age=31536000; includeSubDomains; preload",
  },
];

const nextConfig: NextConfig = {
  // Silence workspace root warning and set explicit project root
  outputFileTracingRoot: path.join(__dirname),

  // Remove X-Powered-By header to avoid fingerprinting
  poweredByHeader: false,

  async headers() {
    return [
      {
        // Apply security headers to all routes
        source: "/(.*)",
        headers: securityHeaders,
      },
    ];
  },

  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "ui-avatars.com",
      },
    ],
  },
};

export default nextConfig;

