/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverActions: {
      // Covers content and file actions up to 5 MB. Large videos use signed Storage uploads.
      bodySizeLimit: '12mb',
    },
  },
};

export default nextConfig;
