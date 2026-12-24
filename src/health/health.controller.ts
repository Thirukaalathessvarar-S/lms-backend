import { Controller, Get } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from '../common/decorators/public.decorator.js';
import { HealthResponseDto } from './dto/healthResponse.dto.js';

@Controller('health')
export class HealthController {
  // Leaves the database alone, so an uptime check does not keep Neon awake and
  // use up the free compute hours
  @Public()
  @SkipThrottle()
  @Get()
  findHealth(): HealthResponseDto {
    return { status: 'ok' };
  }
}
