"""
VIF SmartShelf — Apache Kafka Event Publisher
Publishes shelf audit completion events (`shelf.audit.completed`) for downstream
NestJS microservices in an event-driven distributed architecture.
Gracefully degrades to a no-op when Kafka is disabled or unreachable.
"""
import json
import logging
from typing import Any, Dict, Optional

from app.core.config import get_settings

logger = logging.getLogger("smartshelf.kafka")


class KafkaEventPublisher:
    """Lazy, fault-tolerant Kafka producer (Singleton pattern)."""

    _instance: Optional["KafkaEventPublisher"] = None

    def __init__(self) -> None:
        self.settings = get_settings()
        self._producer = None
        self._initialized = False

    @classmethod
    def get_instance(cls) -> "KafkaEventPublisher":
        if cls._instance is None:
            cls._instance = cls()
        return cls._instance

    def _ensure_producer(self) -> bool:
        if not self.settings.kafka_enabled:
            return False
        if self._producer is not None:
            return True
        if self._initialized:
            return False
        self._initialized = True
        try:
            from kafka import KafkaProducer  # type: ignore

            self._producer = KafkaProducer(
                bootstrap_servers=self.settings.kafka_bootstrap_servers.split(","),
                value_serializer=lambda v: json.dumps(v).encode("utf-8"),
                key_serializer=lambda k: k.encode("utf-8") if k else None,
                acks="all",
                retries=2,
                request_timeout_ms=3000,
                max_block_ms=2000,
            )
            logger.info(
                "Kafka producer connected to %s (topic=%s)",
                self.settings.kafka_bootstrap_servers,
                self.settings.kafka_audit_topic,
            )
            return True
        except Exception as exc:
            logger.warning("Kafka producer unavailable (%s); continuing without streaming.", exc)
            self._producer = None
            return False

    def publish_audit_completed(self, event: Dict[str, Any]) -> bool:
        """
        Publish a `shelf.audit.completed` event keyed by `audit_id`.
        Returns True if enqueued to Kafka, False if disabled/unavailable.
        """
        if not self._ensure_producer():
            return False
        try:
            key = str(event.get("audit_id", ""))
            self._producer.send(self.settings.kafka_audit_topic, key=key, value=event)
            self._producer.flush(timeout=2.0)
            logger.debug("Published Kafka event %s to %s", key, self.settings.kafka_audit_topic)
            return True
        except Exception as exc:
            logger.warning("Failed to publish Kafka event (%s); ignoring.", exc)
            return False

    def close(self) -> None:
        if self._producer is not None:
            try:
                self._producer.flush(timeout=1.0)
                self._producer.close(timeout=1.0)
            except Exception:
                pass
            self._producer = None
