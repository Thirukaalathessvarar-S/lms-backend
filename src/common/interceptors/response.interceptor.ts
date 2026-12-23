import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
  StreamableFile,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { map, Observable } from 'rxjs';
import { RESPONSE_MESSAGE_KEY } from '../decorators/responseMessage.decorator.js';
import { PagedResult } from '../utils/pagedResult.js';

@Injectable()
export class ResponseInterceptor implements NestInterceptor {
  constructor(private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const response = context.switchToHttp().getResponse();
    const message = this.reflector.get<string | undefined>(
      RESPONSE_MESSAGE_KEY,
      context.getHandler(),
    );

    return next.handle().pipe(
      map((result: unknown) => {
        // A file download must reach the browser untouched
        if (result instanceof StreamableFile) {
          return result;
        }

        const success = { success: true, statusCode: response.statusCode };
        if (result instanceof PagedResult) {
          return { ...success, ...result, message };
        }

        return { ...success, data: result, message };
      }),
    );
  }
}
