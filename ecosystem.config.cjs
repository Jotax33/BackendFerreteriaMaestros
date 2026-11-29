//mantiene la API viva y la reinicia si se cae
module.exports = {
  apps: [{
    name: 'ferreteria-api',
    script: 'src/server.js',
    cwd: __dirname,
    env: { NODE_ENV: 'production' },
  }],
};