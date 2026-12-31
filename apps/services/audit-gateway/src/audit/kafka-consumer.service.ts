import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Consumer, Kafka } from 'kafkajs';
import { AuditService } from './audit.service';
import { ShelfAuditEvent } from './audit-event.interface';

@Injectable()
export class KafkaConsumerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(KafkaConsumerService.name);
  private consumer: Consumer | null = null;
  private connected = false;
  private readonly enabled = (process.env.KAFKA_ENABLED ?? 'false').toLowerCase() === 'true';
  private readonly brokers = (process.env.KAFKA_BOOTSTRAP_SERVERS ?? 'localhost:9092')
    .split(',')
    .map((b) => b.trim())
    .filter(Boolean);
  private readonly topic = process.env.KAFKA_AUDIT_TOPIC ?? 'shelf.audit.completed';
  private readonly groupId = process.env.KAFKA_GROUP_ID ?? 'smartshelf-audit-gateway';

  constructor(private readonly auditService: AuditService) {}

  async onModuleInit(): Promise<void> {
    if (!this.enabled) {
      this.logger.log('Kafka consumer disabled (KAFKA_ENABLED=false); REST ingest mode active.');
      return;
    }

    try {
      const kafka = new Kafka({
        clientId: 'smartshelf-audit-gateway',
        brokers: this.brokers,
        retry: { retries: 5 },
      });
      this.consumer = kafka.consumer({ groupId: this.groupId });
      await this.consumer.connect();
      await this.consumer.subscribe({ topic: this.topic, fromBeginning: false });
      this.connected = true;
      this.logger.log(`Subscribed to Kafka topic "${this.topic}" (${this.brokers.join(', ')})`);

      await this.consumer.run({
        eachMessage: async ({ message }) => {
          if (!message.value) return;
          try {
            const payload = JSON.parse(message.value.toString('utf-8')) as ShelfAuditEvent;
            const added = this.auditService.recordEvent(payload);
            if (added) {
              this.logger.log(
                `Ingested audit ${payload.audit_id} (${payload.store_name}, ${payload.items_detected} items)`,
              );
            }
          } catch (err) {
            this.logger.warn(`Failed to parse Kafka message: ${String(err)}`);
          }
        },
      });
    } catch (err) {
      this.connected = false;
      this.logger.warn(`Kafka unavailable (${String(err)}); running in degraded REST-only mode.`);
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.consumer) {
      await this.consumer.disconnect().catch(() => undefined);
      this.connected = false;
    }
  }

  getStatus() {
    return {
      enabled: this.enabled,
      connected: this.connected,
      topic: this.topic,
      brokers: this.brokers,
    };
  }
}
