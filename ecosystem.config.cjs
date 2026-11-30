const [major, minor] = process.versions.node.split('.').map(Number);
const needsStripFlag =
  process.env.NODE_STRIP_TYPES === '1'
    ? true
    : process.env.NODE_STRIP_TYPES === '0'
      ? false
      : major === 22 && minor < 18;

module.exports = {
  apps: [
    {
      name: 'globalmicronetwork',
      cwd: __dirname,
      script: 'server.ts',
      interpreter: process.env.NODE_BINARY || 'node',
      ...(needsStripFlag ? { node_args: '--experimental-strip-types' } : {}),
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '512M',
      env: {
        NODE_ENV: 'production',
        PORT: 3000,
      },
    },
  ],
};
