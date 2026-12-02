import Database from 'better-sqlite3';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServerApp } from '../src/app.js';
import { setDbForTesting } from '../src/db/connection.js';
import { runMigrations } from '../src/db/migrate.js';
import { seedPlayers } from '../src/db/seed.js';
import { auctionEngine } from '../src/services/auctionEngine.js';

describe('Room Deletion, Offline Player Removal & Hammer Stability', () => {
  let testDb: Database.Database;
  let app: ReturnType<typeof createServerApp>['app'];
  let httpServer: ReturnType<typeof createServerApp>['httpServer'];
  let ioServer: ReturnType<typeof createServerApp>['io'];

  beforeAll(async () => {
    testDb = new Database(':memory:');
    testDb.pragma('foreign_keys = ON');
    setDbForTesting(testDb);
    runMigrations(testDb);
    seedPlayers(testDb);

    const created = createServerApp({ skipAutoSeed: true });
    app = created.app;
    httpServer = created.httpServer;
    ioServer = created.io;

    await new Promise<void>((resolve) => {
      httpServer.listen(0, '127.0.0.1', () => resolve());
    });
  });

  afterAll(async () => {
    auctionEngine.destroyAllRuntimes();
    await new Promise<void>((resolve) => ioServer.close(() => resolve()));
    testDb.close();
  });

  it('allows host to remove offline player from team selection and replace with AI bot in active auction', async () => {
    const hostAuth = await request(app)
      .post('/api/auth/guest')
      .send({ displayName: 'Host_CSK' })
      .expect(201);
    const guestAuth = await request(app)
      .post('/api/auth/guest')
      .send({ displayName: 'Offline_MI' })
      .expect(201);

    const roomRes = await request(app)
      .post('/api/rooms')
      .set('Authorization', `Bearer ${hostAuth.body.token}`)
      .send({ name: 'Kick Offline Test', preferredTeam: 'CSK', fillBots: true })
      .expect(201);

    const code = roomRes.body.room.code;

    // Guest claims MI (currently bot), then goes offline
    auctionEngine.claimTeam({
      roomCode: code,
      user: guestAuth.body.user,
      teamCode: 'MI',
    });
    auctionEngine.markConnectionStatus(code, guestAuth.body.user.id, false);

    // Host removes offline MI player in lobby -> MI becomes open desk
    const removeLobbyRes = await request(app)
      .post(`/api/rooms/${code}/teams/MI/remove`)
      .set('Authorization', `Bearer ${hostAuth.body.token}`)
      .send({ replaceWithBot: false })
      .expect(200);

    const miAfterLobby = removeLobbyRes.body.room.teams.find((t: any) => t.teamCode === 'MI');
    expect(miAfterLobby.userId).toBeNull();
    expect(miAfterLobby.isBot).toBe(false);

    // Guest reclaims MI, host starts auction, guest disconnects, host removes offline player -> MI turns into AI GM
    auctionEngine.claimTeam({
      roomCode: code,
      user: guestAuth.body.user,
      teamCode: 'MI',
    });
    auctionEngine.startAuction({ roomCode: code, hostUserId: hostAuth.body.user.id });
    auctionEngine.markConnectionStatus(code, guestAuth.body.user.id, false);

    const removeActiveRes = await request(app)
      .post(`/api/rooms/${code}/teams/MI/remove`)
      .set('Authorization', `Bearer ${hostAuth.body.token}`)
      .send({})
      .expect(200);

    const miAfterActive = removeActiveRes.body.room.teams.find((t: any) => t.teamCode === 'MI');
    expect(miAfterActive.userId).toBeNull();
    expect(miAfterActive.isBot).toBe(true);

    // Host triggers Pass to AI / Hammer -> verifies bids table insert works without SQL errors
    expect(() =>
      auctionEngine.skipOrHammerCurrentLot({
        roomCode: code,
        hostUserId: hostAuth.body.user.id,
      })
    ).not.toThrow();
  });

  it('allows deleting rooms and clearing past completed games from lobby directory', async () => {
    const auth = await request(app)
      .post('/api/auth/guest')
      .send({ displayName: 'Lobby_Cleaner' })
      .expect(201);

    const r1 = await request(app)
      .post('/api/rooms')
      .set('Authorization', `Bearer ${auth.body.token}`)
      .send({ name: 'Delete Me Room', visibility: 'PUBLIC' })
      .expect(201);

    const r2 = await request(app)
      .post('/api/rooms')
      .set('Authorization', `Bearer ${auth.body.token}`)
      .send({ name: 'Completed Past Room', visibility: 'PUBLIC', fillBots: true })
      .expect(201);

    // Mark r2 completed
    await auctionEngine.finishAuctionByHost({
      roomCode: r2.body.room.code,
      hostUserId: auth.body.user.id,
    });

    // Delete r1 explicitly
    await request(app)
      .delete(`/api/rooms/${r1.body.room.code}`)
      .set('Authorization', `Bearer ${auth.body.token}`)
      .expect(200);

    // Clear past completed rooms (r2)
    const cleanupRes = await request(app)
      .delete('/api/rooms/past/cleanup')
      .set('Authorization', `Bearer ${auth.body.token}`)
      .expect(200);

    expect(cleanupRes.body.deletedCount).toBeGreaterThanOrEqual(1);

    const listRes = await request(app).get('/api/rooms').expect(200);
    const codes = listRes.body.rooms.map((rm: any) => rm.code);
    expect(codes).not.toContain(r1.body.room.code);
    expect(codes).not.toContain(r2.body.room.code);
  });
});
