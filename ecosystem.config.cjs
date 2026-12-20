// ════════════════════════════════════════════════════════════════════
// PM2 process definition — www.res1720.top
//
//   pm2 start ecosystem.config.cjs                 # التشغيل لأول مرة
//   pm2 reload ecosystem.config.cjs --update-env   # تحديث بدون توقف
//   pm2 logs res1720                               # عرض السجلات
//   pm2 save                                       # حفظ العمليات
// ════════════════════════════════════════════════════════════════════

const ROOT = __dirname;

module.exports = {
  apps: [
    {
      name: 'res1720',
      cwd: ROOT,

      script: 'node_modules/next/dist/bin/next',
      args: 'start --hostname 127.0.0.1 --port 3007',
      interpreter: 'node',
      // V8 collects before the heap passes 1.25 GB, well under the restart
      // line below. Under load testing the process settled at ~0.9–1 GB RSS.
      node_args: '--max-old-space-size=1280',

      exec_mode: 'fork',
      instances: 1,

      env: {
        NODE_ENV: 'production',
        PORT: '3007',
        HOSTNAME: '127.0.0.1',
        TZ: 'UTC',
      },

      autorestart: true,
      watch: false,
      // Was 900M: a busy hour reaches ~950 MB RSS and PM2 would restart the
      // app mid-traffic. The box has 8 GB.
      max_memory_restart: '1536M',
      min_uptime: '30s',
      max_restarts: 10,
      exp_backoff_restart_delay: 200,
      kill_timeout: 8000,
      listen_timeout: 10000,

      output: `${ROOT}/logs/out.log`,
      error: `${ROOT}/logs/error.log`,
      merge_logs: true,
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
    },
  ],
};
