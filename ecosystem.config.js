// PM2 process file — see DEPLOY.md.  Start with:  pm2 start ecosystem.config.js
module.exports = {
  apps: [{
    name: 'tapgrow',
    cwd: __dirname,
    script: 'backend/src/server.js',
    instances: 1,            // JSON storage → exactly one process (do not use cluster mode)
    exec_mode: 'fork',
    autorestart: true,
    max_memory_restart: '500M',
    env: { NODE_ENV: 'production' }, // everything else comes from backend/.env
    time: true,
  }],
};
