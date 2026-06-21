/** @type {import('next').NextConfig} */

// Za GitHub Pages build koristimo statički export i basePath = ime repozitorija.
// Lokalni `next dev` ostaje normalan (bez basePath) kada GITHUB_PAGES nije postavljen.
const isPages = process.env.GITHUB_PAGES === 'true';
const repo = 'sol_usdt_1hrs_checker';

const nextConfig = {
  reactStrictMode: true,
  ...(isPages
    ? {
        output: 'export',
        basePath: `/${repo}`,
        assetPrefix: `/${repo}/`,
        images: { unoptimized: true },
        trailingSlash: true,
      }
    : {
        output: 'standalone',
      }),
};

module.exports = nextConfig;
