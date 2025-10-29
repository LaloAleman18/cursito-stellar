import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { json } from 'express';

import { router as authRouter } from './web/auth.routes.js';
import { router as coursesRouter } from './web/courses.routes.js';
import { router as bountiesRouter } from './web/bounties.routes.js';
import { router as tokensRouter } from './web/tokens.routes.js';
import { router as stakingRouter } from './web/staking.routes.js';
import { router as supportRouter } from './web/support.routes.js';
import { router as modulesRouter } from './web/modules.routes.js';

dotenv.config();

export function createServer() {
  const app = express();
  app.use(cors());
  app.use(json());

  app.get('/health', (_req, res) => res.json({ ok: true }));

  app.use('/auth', authRouter);
  app.use('/courses', coursesRouter);
  app.use('/bounties', bountiesRouter);
  app.use('/tokens', tokensRouter);
  app.use('/staking', stakingRouter);
  app.use('/support', supportRouter);
  app.use('/modules', modulesRouter);

  app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    // eslint-disable-next-line no-console
    console.error(err);
    res.status(500).json({ error: 'Internal Server Error' });
  });

  return app;
}


