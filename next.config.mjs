/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  turbo: {
    root: new URL('.', import.meta.url).pathname, // ensures Turbopack uses the correct project root
  },
}

export default nextConfig
