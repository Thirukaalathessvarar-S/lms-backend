import { RequestMethod, type Type } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants.js';
import { MetadataScanner, ModulesContainer } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { IS_PUBLIC_KEY } from '../src/common/decorators/public.decorator.js';
import { createTestApp } from './createTestApp.js';

// Everyone on the internet can call these. Add a route here only on purpose.
const PUBLIC_ROUTES = [
  'GET /certificates/verify/:certificateCode',
  'GET /health',
  'GET /public/courses',
  'GET /public/courses/:slug',
  'GET /public/courses/:slug/lessons',
  'GET /public/courses/:slug/reviews',
  'GET /public/courses/categories',
  'GET /public/lessons/:lessonId/preview',
  'GET /public/teachers/:teacherId',
  'POST /auth/forgot-password',
  'POST /auth/login',
  'POST /auth/register',
  'POST /auth/resend-verification',
  'POST /auth/reset-password',
  'POST /auth/verify-email',
];

type Route = { method: string; path: string; isPublic: boolean };

function findRoutes(app: NestExpressApplication): Route[] {
  const modules = [...app.get(ModulesContainer).values()];
  const controllers = modules.flatMap((module) => [
    ...module.controllers.values(),
  ]);

  return controllers.flatMap((controller) =>
    findControllerRoutes(controller.metatype as Type),
  );
}

function findControllerRoutes(controller: Type): Route[] {
  const controllerPath: string = Reflect.getMetadata(PATH_METADATA, controller);
  const isControllerPublic = Reflect.hasMetadata(IS_PUBLIC_KEY, controller);
  const handlers = new MetadataScanner()
    .getAllMethodNames(controller.prototype)
    .map((methodName) => controller.prototype[methodName])
    .filter((handler) => Reflect.hasMetadata(METHOD_METADATA, handler));

  return handlers.map((handler) => {
    const handlerPath: string = Reflect.getMetadata(PATH_METADATA, handler);
    const method: RequestMethod = Reflect.getMetadata(METHOD_METADATA, handler);
    const parts = [controllerPath, handlerPath]
      .join('/')
      .split('/')
      .filter((part) => part !== '');

    return {
      method: RequestMethod[method],
      path: `/${parts.join('/')}`,
      isPublic:
        isControllerPublic || Reflect.hasMetadata(IS_PUBLIC_KEY, handler),
    };
  });
}

describe('Routes (e2e)', () => {
  let app: NestExpressApplication;
  let routes: Route[];

  beforeAll(async () => {
    ({ app } = await createTestApp());
    routes = findRoutes(app);
  });

  afterAll(() => app.close());

  it('opens only the listed routes to everyone', () => {
    const publicRoutes = routes
      .filter((route) => route.isPublic)
      .map((route) => `${route.method} ${route.path}`)
      .toSorted();

    expect(publicRoutes).toEqual(PUBLIC_ROUTES);
  });

  it('answers 401 on every other route without a token', async () => {
    const privateRoutes = routes.filter((route) => !route.isPublic);
    const openRoutes: string[] = [];

    for (const { method, path } of privateRoutes) {
      const response = await request(app.getHttpServer())[
        method.toLowerCase() as 'get'
      ](path);
      if (response.status !== 401) {
        openRoutes.push(`${method} ${path} -> ${response.status}`);
      }
    }

    expect(privateRoutes.length).toBeGreaterThan(100);
    expect(openRoutes).toEqual([]);
  });

  it('answers the health check without a limit', async () => {
    const statuses: number[] = [];
    for (let count = 0; count < 110; count += 1) {
      const response = await request(app.getHttpServer()).get('/health');
      statuses.push(response.status);
    }

    expect(statuses.every((status) => status === 200)).toBe(true);
  });

  it('lets only the listed websites read the answers', async () => {
    const server = app.getHttpServer();
    const known = await request(server)
      .get('/health')
      .set('Origin', 'http://localhost:5173');
    const unknown = await request(server)
      .get('/health')
      .set('Origin', 'https://evil.example.com');

    expect(known.headers['access-control-allow-origin']).toBe(
      'http://localhost:5173',
    );
    expect(known.headers).not.toHaveProperty(
      'access-control-allow-credentials',
    );
    expect(unknown.headers).not.toHaveProperty('access-control-allow-origin');
  });

  it('sends the security headers and hides the framework', async () => {
    const response = await request(app.getHttpServer()).get('/health');

    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers).not.toHaveProperty('x-powered-by');
  });
});
