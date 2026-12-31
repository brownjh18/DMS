/** @type {import('next').NextConfig} */
const nextConfig = {
  // Vercel manages the Next.js server output itself; standalone is for Docker/self-hosting.
  ...(process.env.VERCEL ? {} : { output: "standalone" }),
  poweredByHeader: false,
  serverExternalPackages: ["exceljs"],
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      ],
    }];
  },
};

export default nextConfig;
