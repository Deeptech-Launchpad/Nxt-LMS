// PM2 Ecosystem Config — used to manage the LMS backend process on the server
module.exports = {
  apps: [
    {
      name: 'lms-backend',
      script: 'src/server.js',
      cwd: '/var/www/lms/backend',
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '512M',
      env: {
        NODE_ENV: 'production',
        PORT: 3000,
      },
      error_file: '/var/log/lms/error.log',
      out_file: '/var/log/lms/out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
    },
  ],
};
