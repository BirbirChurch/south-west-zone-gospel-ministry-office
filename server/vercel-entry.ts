import bundledAuthDb from '../data/auth-db.json' with { type: 'json' };
import bundledMissionDb from '../data/mission-db.json' with { type: 'json' };
import type { MissionStoreData } from '../src/types/mission.ts';
import { createApiApp } from './app.ts';

const app = createApiApp({
  bundledAuthDb: bundledAuthDb as Parameters<typeof createApiApp>[0] extends infer O
    ? O extends { bundledAuthDb?: infer A }
      ? A
      : never
    : never,
  bundledMissionDb: bundledMissionDb as unknown as MissionStoreData,
});

export default app;
