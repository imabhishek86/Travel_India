import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import zlib from 'node:zlib';
import express from 'express';
import Memory from '../models/Memory.js';
import { createApp, gzipResponseMiddleware } from '../server.js';

const rawHttpRequest = ({ port, path, method = 'GET', headers = {} }) =>
  new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path,
        method,
        headers,
      },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          resolve({
            statusCode: res.statusCode,
            headers: res.headers,
            rawBody: Buffer.concat(chunks),
          });
        });
      }
    );
    req.on('error', reject);
    req.end();
  });

const startTempServer = async (appInstance) => {
  const srv = http.createServer(appInstance);
  await new Promise((resolve) => srv.listen(0, '127.0.0.1', resolve));
  const address = srv.address();
  return { server: srv, port: address.port };
};

describe('Step 11.14.2 – Backend Performance Optimizations', () => {
  it('defines the { userId: 1, photoIds: 1 } compound index on Memory schema', () => {
    const indexes = Memory.schema.indexes();
    const hasPhotoCleanupIndex = indexes.some(
      ([fields]) => fields && fields.userId === 1 && fields.photoIds === 1
    );
    assert.equal(hasPhotoCleanupIndex, true);
  });

  it('compresses eligible JSON responses > 1024 bytes via gzip and skips ineligible responses', async () => {
    const mainApp = createApp();
    const { server: mainServer, port: mainPort } = await startTempServer(mainApp);

    try {
      const healthRes = await rawHttpRequest({
        port: mainPort,
        path: '/api/health',
        headers: { 'Accept-Encoding': 'gzip' },
      });
      assert.equal(healthRes.statusCode, 200);
      assert.equal(healthRes.headers['x-content-type-options'], 'nosniff');
    } finally {
      await new Promise((resolve) => mainServer.close(resolve));
    }

    const wrapperApp = express();
    wrapperApp.use(gzipResponseMiddleware);

    const largeItems = Array.from({ length: 40 }, (_, index) => ({
      id: `mem-${index}`,
      title: `Travel Memory in India #${index}`,
      description: 'Exploring heritage architecture, sunrise views, and regional cuisine across India.',
    }));

    wrapperApp.get('/test/large-json', (_req, res) => {
      res.status(200).json({ ok: true, data: largeItems });
    });
    wrapperApp.get('/test/small-json', (_req, res) => {
      res.status(200).json({ ok: true });
    });
    wrapperApp.get('/test/empty', (_req, res) => {
      res.status(204).end();
    });
    wrapperApp.get('/test/precompressed', (_req, res) => {
      res.setHeader('Content-Encoding', 'br');
      res.status(200).send('x'.repeat(2048));
    });

    const { server, port } = await startTempServer(wrapperApp);

    try {
      // 1. Large JSON + Accept-Encoding: gzip -> compressed
      const gzipRes = await rawHttpRequest({
        port,
        path: '/test/large-json',
        headers: { 'Accept-Encoding': 'gzip, deflate' },
      });
      assert.equal(gzipRes.statusCode, 200);
      assert.equal(gzipRes.headers['content-encoding'], 'gzip');
      assert.ok(String(gzipRes.headers.vary || '').toLowerCase().includes('accept-encoding'));
      const decompressed = JSON.parse(zlib.gunzipSync(gzipRes.rawBody).toString('utf8'));
      assert.equal(decompressed.ok, true);
      assert.equal(decompressed.data.length, 40);

      // 2. Large JSON + Accept-Encoding: identity or gzip;q=0 -> uncompressed
      const identityRes = await rawHttpRequest({
        port,
        path: '/test/large-json',
        headers: { 'Accept-Encoding': 'identity' },
      });
      assert.equal(identityRes.statusCode, 200);
      assert.equal(identityRes.headers['content-encoding'], undefined);
      assert.ok(gzipRes.rawBody.length < identityRes.rawBody.length);

      const qZeroRes = await rawHttpRequest({
        port,
        path: '/test/large-json',
        headers: { 'Accept-Encoding': 'gzip;q=0' },
      });
      assert.equal(qZeroRes.headers['content-encoding'], undefined);

      // 3. Small JSON (< 1024 bytes) -> not compressed
      const smallRes = await rawHttpRequest({
        port,
        path: '/test/small-json',
        headers: { 'Accept-Encoding': 'gzip' },
      });
      assert.equal(smallRes.statusCode, 200);
      assert.equal(smallRes.headers['content-encoding'], undefined);

      // 4. HEAD request and 204 No Content -> not compressed
      const headRes = await rawHttpRequest({
        port,
        path: '/test/large-json',
        method: 'HEAD',
        headers: { 'Accept-Encoding': 'gzip' },
      });
      assert.equal(headRes.statusCode, 200);
      assert.equal(headRes.headers['content-encoding'], undefined);
      assert.equal(headRes.rawBody.length, 0);

      const noContentRes = await rawHttpRequest({
        port,
        path: '/test/empty',
        headers: { 'Accept-Encoding': 'gzip' },
      });
      assert.equal(noContentRes.statusCode, 204);
      assert.equal(noContentRes.headers['content-encoding'], undefined);

      // 5. Already encoded response -> not double compressed
      const precompressedRes = await rawHttpRequest({
        port,
        path: '/test/precompressed',
        headers: { 'Accept-Encoding': 'gzip' },
      });
      assert.equal(precompressedRes.statusCode, 200);
      assert.equal(precompressedRes.headers['content-encoding'], 'br');
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });
});
