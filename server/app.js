const express = require('express');
const path = require('path');
const apiRoutes = require('./routes/api');
const errorHandler = require('./middlewares/errorHandler');

function createApp({ router = apiRoutes } = {}) {
const app = express();

app.use(['/api/auth', '/api/admin'], (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
app.use('/api/auth', express.json({ limit: '8kb' }));
app.use('/api/admin', express.json({ limit: '256kb' }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use('/api', router);
app.use('/api', (req, res) => res.status(404).json({ success: false, message: 'Ruta no encontrada.' }));

if (process.env.NODE_ENV === 'production') {
  const distPath = path.join(__dirname, '..', 'client', 'dist');

  app.use(express.static(distPath));

  app.get('*', (req, res) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

app.use(errorHandler);

return app;
}
module.exports = createApp();
module.exports.createApp = createApp;
