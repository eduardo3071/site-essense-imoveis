import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Endereços do site antigo (Kenlo) que mudaram de nome.
  async redirects() {
    return [
      { source: '/corretores', destination: '/nossa-equipe', permanent: true },
      { source: '/centro-suzano', destination: '/imoveis/suzano/centro', permanent: true }
    ];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' }
        ]
      }
    ];
  }
};

export default nextConfig;
