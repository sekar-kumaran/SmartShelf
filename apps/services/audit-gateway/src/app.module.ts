import { Module } from '@nestjs/common';
import { AuditController } from './audit/audit.controller';
import { AuditService } from './audit/audit.service';
import { KafkaConsumerService } from './audit/kafka-consumer.service';

@Module({
  controllers: [AuditController],
  providers: [AuditService, KafkaConsumerService],
})
export class AppModule {}
