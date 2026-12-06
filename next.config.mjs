const apiUrl = (process.env.STREAMFLIX_API_URL || `http://127.0.0.1:${process.env.API_PORT || 3001}`).replace(/\/$/, '');

export default {
  async rewrites() {
    return ['catalog', 'account'].map((name) => ({ source: `/api/${name}/:path*`, destination: `${apiUrl}/api/${name}/:path*` }));
  },
};
