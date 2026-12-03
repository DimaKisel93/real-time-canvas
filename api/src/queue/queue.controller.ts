import { BadRequestException, Controller, Get, Param } from '@nestjs/common';
import { Public } from '../common/decorators/public.decorator.js';
import { QueueName, QueueService } from './queue.service.js';

@Public()
@Controller('queues')
export class QueueController {
  constructor(private readonly queueService: QueueService) {}

  @Get()
  getAllStatuses() {
    return this.queueService.getAllQueueStatuses();
  }

  @Get(':name')
  getStatus(@Param('name') name: string) {
    const validNames = Object.values(QueueName);
    if (!validNames.includes(name as QueueName)) {
      throw new BadRequestException(
        `Invalid queue name. Valid options: ${validNames.join(', ')}`,
      );
    }
    return this.queueService.getQueueStatus(name as QueueName);
  }
}
