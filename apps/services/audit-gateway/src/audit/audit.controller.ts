import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { AuditService } from './audit.service';
import { ShelfAuditEvent } from './audit-event.interface';
import { KafkaConsumerService } from './kafka-consumer.service';

@Controller()
export class AuditController {
  constructor(
    private readonly auditService: AuditService,
    private readonly kafkaConsumer: KafkaConsumerService,
  ) {}

  @Get('health')
  getHealth() {
    return {
      status: 'ok',
      service: 'smartshelf-audit-gateway',
      version: '0.5.0',
      kafka: this.kafkaConsumer.getStatus(),
      timestamp: new Date().toISOString(),
    };
  }

  @Get('api/v1/events')
  listEvents(
    @Query('limit') limit?: string,
    @Query('store') store?: string,
  ) {
    const parsedLimit = limit ? parseInt(limit, 10) : 50;
    const events = this.auditService.listEvents(
      Number.isFinite(parsedLimit) ? parsedLimit : 50,
      store,
    );
    return { total: events.length, events };
  }

  @Get('api/v1/summary')
  getSummary() {
    return this.auditService.getSummary();
  }

  @Post('api/v1/events')
  ingestEvent(@Body() event: ShelfAuditEvent) {
    const accepted = this.auditService.recordEvent(event);
    return { accepted, audit_id: event.audit_id };
  }
}
