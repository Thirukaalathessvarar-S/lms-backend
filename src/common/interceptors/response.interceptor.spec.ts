import {
  Controller,
  Delete,
  Get,
  type INestApplication,
  NotFoundException,
  Post,
  Query,
  StandardSchemaValidationPipe,
  StreamableFile,
} from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { ResponseMessage } from '../decorators/responseMessage.decorator.js';
import { PageQueryDto, pageQuerySchema } from '../dto/pageQuery.dto.js';
import { PagedResult } from '../utils/pagedResult.js';
import { ResponseInterceptor } from './response.interceptor.js';

@Controller('notes')
class NoteController {
  @Get('page')
  findPage(@Query({ schema: pageQuerySchema }) pageQuery: PageQueryDto) {
    return new PagedResult(['first', 'second'], 5, pageQuery.skip);
  }

  @Get('file')
  download() {
    return new StreamableFile(Buffer.from('plain file'));
  }

  @Get('missing')
  findMissing() {
    throw new NotFoundException('Note not found');
  }

  @Get()
  findNote() {
    return { title: 'first' };
  }

  @ResponseMessage('note created')
  @Post()
  createNote() {
    return { title: 'new' };
  }

  @ResponseMessage('note deleted')
  @Delete()
  removeNote() {}
}

describe('ResponseInterceptor', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const testingModule = await Test.createTestingModule({
      controllers: [NoteController],
      providers: [{ provide: APP_INTERCEPTOR, useClass: ResponseInterceptor }],
    }).compile();
    app = testingModule.createNestApplication();
    app.useGlobalPipes(new StandardSchemaValidationPipe());
    await app.init();
  });

  afterAll(() => app.close());

  it('wraps a read without a message', async () => {
    const response = await request(app.getHttpServer()).get('/notes');

    expect(response.body).toEqual({
      success: true,
      statusCode: 200,
      data: { title: 'first' },
    });
  });

  it('adds the message and the real status code to a create', async () => {
    const response = await request(app.getHttpServer()).post('/notes');

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      success: true,
      statusCode: 201,
      data: { title: 'new' },
      message: 'note created',
    });
  });

  it('leaves out data when there is nothing to return', async () => {
    const response = await request(app.getHttpServer()).delete('/notes');

    expect(response.body).toEqual({
      success: true,
      statusCode: 200,
      message: 'note deleted',
    });
  });

  it('puts total and hasMore next to the data of a page', async () => {
    const response = await request(app.getHttpServer()).get(
      '/notes/page?skip=3',
    );

    expect(response.body).toEqual({
      success: true,
      statusCode: 200,
      data: ['first', 'second'],
      total: 5,
      hasMore: false,
    });
  });

  it('keeps the Nest error shape', async () => {
    const response = await request(app.getHttpServer()).get('/notes/missing');

    expect(response.body).toEqual({
      message: 'Note not found',
      error: 'Not Found',
      statusCode: 404,
    });
  });

  it('sends a file untouched', async () => {
    const response = await request(app.getHttpServer()).get('/notes/file');

    expect(response.body.toString()).toBe('plain file');
  });
});
