/** @type {import('next').NextConfig} */
const config = {
  ...(process.env.TREINOPP_STANDALONE === '1' ? { output: 'standalone' } : {}),
  trailingSlash: true,
  poweredByHeader: false,
  devIndicators: false,
  logging: { incomingRequests: false },
};
export default config;
