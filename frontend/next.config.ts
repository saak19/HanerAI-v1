import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // /@username routing is handled by src/middleware.ts
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'api.dicebear.com' },
      { protocol: 'https', hostname: '*.githubusercontent.com' },
      { protocol: 'http',  hostname: 'localhost', port: '3001' },
    ],
  },
};

export default nextConfig;
