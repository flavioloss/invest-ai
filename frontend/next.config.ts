/** @type {import('next').NextConfig} */
const nextConfig = {
    output: 'standalone',
    async redirects() {
        return [
            { source: '/configuracoes', destination: '/settings', permanent: true },
            { source: '/configuracoes/usuarios', destination: '/settings/users', permanent: true },
            { source: '/configuracoes/ativos', destination: '/settings/assets', permanent: true },
        ];
    },
};

export default nextConfig;
