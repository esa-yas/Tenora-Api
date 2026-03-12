import { createApp } from './app';
import { config } from './config';

const app = createApp();

app.listen(config.port, () => {
  console.log(`🚀 Tenora API server running on port ${config.port}`);
  console.log(`📋 Health check: http://localhost:${config.port}/api/health`);
  console.log(`🔑 Environment: ${process.env.NODE_ENV || 'development'}`);
});

export default app;
