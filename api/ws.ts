import { createAppServer } from '../src/server/app.js';

const { httpServer } = createAppServer({
  trustProxy: true,
});

export default httpServer;
