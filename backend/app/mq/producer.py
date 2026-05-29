import json
import aio_pika
from app.config import settings
from app.utils.logger import logger


class Producer:
    _connection: aio_pika.RobustConnection | None = None
    _channel: aio_pika.RobustChannel | None = None

    @classmethod
    async def _ensure_channel(cls):
        if cls._connection is None or cls._connection.is_closed:
            cls._connection = await aio_pika.connect_robust(
                f"amqp://{settings.RABBITMQ_USER}:{settings.RABBITMQ_PASS}"
                f"@{settings.RABBITMQ_HOST}:{settings.RABBITMQ_PORT}/"
            )
        if cls._channel is None or cls._channel.is_closed:
            cls._channel = await cls._connection.channel()
        return cls._channel

    @classmethod
    async def publish(cls, queue_name: str, message: dict, delay_ms: int = 0):
        channel = await cls._ensure_channel()
        queue = await channel.declare_queue(queue_name, durable=True)

        body = json.dumps(message, ensure_ascii=False).encode()
        await channel.default_exchange.publish(
            aio_pika.Message(
                body=body,
                delivery_mode=aio_pika.DeliveryMode.PERSISTENT,
                headers={"x-delay": delay_ms} if delay_ms else {},
            ),
            routing_key=queue_name,
        )
        logger.info(f"Published to {queue_name}: {message}")

    @classmethod
    async def close(cls):
        if cls._channel and not cls._channel.is_closed:
            await cls._channel.close()
        if cls._connection and not cls._connection.is_closed:
            await cls._connection.close()
