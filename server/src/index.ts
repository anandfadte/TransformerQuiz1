import { createAppBundle } from './app.js';
import { config } from './config.js';

const { httpServer } = createAppBundle();

httpServer.listen(config.port, () => {
  console.log(`[Transformer Quest] Server listening on http://localhost:${config.port}`);
  console.log(`[Transformer Quest] Public join URL base: ${config.publicAppUrl}`);
});
