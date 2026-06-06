import json
import asyncio
import aio_pika
from app.config import settings
from app.utils.logger import logger
from collections.abc import Callable

class Consumer:
    _connection: aio_pika.RobustConnection | None = None
    _channel: aio_pika.RobustChannel | None = None
    _handlers: dict[str, Callable] = {}

    @classmethod
    def register(cls, queue_name: str, handler: Callable):
        cls._handlers[queue_name] = handler
        logger.info(f"Registered handler for queue: {queue_name}")

    @classmethod
    async def _ensure_channel(cls):
        if cls._connection is None or cls._connection.is_closed:
            cls._connection = await aio_pika.connect_robust(
                f"amqp://{settings.RABBITMQ_USER}:{settings.RABBITMQ_PASS}"
                f"@{settings.RABBITMQ_HOST}:{settings.RABBITMQ_PORT}/"
            )
        if cls._channel is None or cls._channel.is_closed:
            cls._channel = await cls._connection.channel()
            await cls._channel.set_qos(prefetch_count=1)
        return cls._channel

    @classmethod
    async def start(cls, queue_names: list[str] | None = None):
        channel = await cls._ensure_channel()
        names = queue_names or list(cls._handlers.keys())
        for name in names:
            queue = await channel.declare_queue(name, durable=True)
            handler = cls._handlers.get(name)
            if handler:
                await queue.consume(lambda msg, h=handler: cls._on_message(msg, h))
                logger.info(f"Consuming queue: {name}")

    @classmethod
    async def _on_message(cls, message: aio_pika.IncomingMessage, handler: Callable):
        async with message.process():
            try:
                body = json.loads(message.body.decode())
                await handler(body)
            except Exception:
                logger.exception(f"Error handling message from {message.routing_key}")

    @classmethod
    async def close(cls):
        if cls._channel and not cls._channel.is_closed:
            await cls._channel.close()
        if cls._connection and not cls._connection.is_closed:
            await cls._connection.close()
