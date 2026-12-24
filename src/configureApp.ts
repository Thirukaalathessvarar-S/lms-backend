import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { parseCorsOrigins } from './common/utils/parseCorsOrigins.js';
import { parseProxyHops } from './common/utils/parseProxyHops.js';

// Shared with the e2e tests, so they run the app with the same settings
export function configureApp(app: NestExpressApplication): void {
  const configService = app.get(ConfigService);
  const corsOrigins = parseCorsOrigins(
    configService.get<string>('CORS_ORIGINS'),
  );
  const proxyHops = parseProxyHops(
    configService.get<string>('TRUST_PROXY_HOPS'),
  );

  app.set('trust proxy', proxyHops);
  app.use(helmet());
  // A browser hides Retry-After from the website unless it is listed here
  app.enableCors({ origin: corsOrigins, exposedHeaders: ['Retry-After'] });
}
