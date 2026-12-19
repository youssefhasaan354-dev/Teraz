/** @type {import('next').NextConfig} */

const isStrictProd =
  process.env.VERCEL === "1" || process.env.STRICT_ENV_CHECK === "true";

const REQUIRED_ENV_KEYS = [
  "NEXT_PUBLIC_FIREBASE_API_KEY",
  "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN",
  "NEXT_PUBLIC_FIREBASE_PROJECT_ID",
  "NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID",
  "NEXT_PUBLIC_FIREBASE_APP_ID",
  "FIREBASE_PROJECT_ID",
  "FIREBASE_CLIENT_EMAIL",
  "FIREBASE_PRIVATE_KEY",
  "NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME",
  "CLOUDINARY_CLOUD_NAME",
  "CLOUDINARY_API_KEY",
  "CLOUDINARY_API_SECRET",
];

const missingEnv = REQUIRED_ENV_KEYS.filter(
  (key) => !process.env[key] || process.env[key] === "your_firebase_api_key_here"
);
if (!process.env.REVALIDATE_SECRET && !process.env.REVALIDATION_SECRET) {
  missingEnv.push("REVALIDATE_SECRET");
}

if (missingEnv.length > 0) {
  const msg = `[TERAZ] Missing required environment variables: ${missingEnv.join(", ")}`;
  if (isStrictProd) {
    throw new Error(`${msg}. Production build aborted.`);
  } else if (process.env.NODE_ENV === "production") {
    console.warn(`${msg} (Local non-Vercel build continuing with fallback/emulator mode.)`);
  }
}

const isDev = process.env.NODE_ENV === "development";
const isPreview = process.env.VERCEL_ENV === "preview";

const cspDirectives = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} https://www.googletagmanager.com https://connect.facebook.net https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/ https://apis.google.com`,
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:",
  "img-src 'self' data: blob: https://res.cloudinary.com https://images.unsplash.com https://www.facebook.com https://www.google-analytics.com",
  "connect-src 'self' data: blob: https://*.googleapis.com https://*.firebaseio.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firebaseappcheck.googleapis.com https://api.cloudinary.com https://res.cloudinary.com https://www.google-analytics.com https://www.googletagmanager.com https://www.google.com/recaptcha/ http://127.0.0.1:* http://localhost:*",
  "frame-src 'self' https://www.google.com/recaptcha/ https://recaptcha.google.com/",
  "media-src 'self' blob: data: https://res.cloudinary.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
].join("; ");

const baseSecurityHeaders = [
  { key: "Content-Security-Policy", value: cspDirectives },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

const nextConfig = {
  reactStrictMode: true,
  images: {
    unoptimized: true,
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
    ],
  },
  experimental: {
    optimizePackageImports: ["lucide-react", "recharts", "framer-motion"],
  },
  async headers() {
    const rules = [
      {
        source: "/(.*)",
        headers: isPreview
          ? [...baseSecurityHeaders, { key: "X-Robots-Tag", value: "noindex, nofollow" }]
          : baseSecurityHeaders,
      },
      {
        // Scroll-sequence frames: cache hard so repeat visits don't revalidate hundreds of files.
        source: "/sequences/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      },
      {
        source: "/admin/:path*",
        headers: [
          ...baseSecurityHeaders,
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Cache-Control", value: "no-store, max-age=0" },
        ],
      },
    ];
    return rules;
  },
};

export default nextConfig;
