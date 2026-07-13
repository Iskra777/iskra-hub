/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ["@iskra-hub/ui"],
  images: {
    remotePatterns: [{ protocol: "https", hostname: "res.cloudinary.com" }],
  },
};

export default nextConfig;
