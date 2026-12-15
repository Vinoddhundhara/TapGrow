module.exports = {
  apps: [{
    name: 'qrflow',
    script: './backend/src/server.js',
    cwd: '/var/www/qrflow',          // VPS mein yahan rakho
    instances: 1,
    autorestart: true,
    watch: false,
    max_memory_restart: '500M',
    env: {
      NODE_ENV: 'development',
      PORT: 5000,
    },
    env_production: {
      NODE_ENV: 'production',
      PORT: 5000,
      // Baaki env vars .env file se aayenge
    },
    error_file: './logs/pm2-error.log',
    out_file: './logs/pm2-out.log',
    log_file: './logs/pm2-combined.log',
    time: true,
  }]
};
