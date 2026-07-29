import asyncio
import json
import signal
from collections.abc import Callable
from contextlib import suppress
from datetime import datetime, timedelta, timezone

import aio_pika
from sqlalchemy import select, update

from app.config import settings
from app.database import async_session_factory
from app.models.order import Order, OrderItem
from app.models.payment import Payment
from app.models.product import Product
from app.mq.tasks import ORDER_QUEUE
from app.utils.logger import logger

PAYMENT_TIMEOUT_SECONDS = 30 * 60
SWEEP_INTERVAL_SECONDS = 5 * 60
SWEEP_BATCH_SIZE = 50
CONNECTION_RETRY_SECONDS = 5

_scheduled_tasks: set[asyncio.Task[None]] = set()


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


def _extract_order_id(payload: dict) -> int | None:
    try:
        return int(payload.get("order_id"))
    except (TypeError, ValueError):
        return None


def _utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _track_task(task: asyncio.Task[None]) -> None:
    _scheduled_tasks.add(task)
    task.add_done_callback(_scheduled_tasks.discard)


async def _cancel_order(order_id: int, require_deadline: bool = False) -> bool:
    async with async_session_factory() as db:
        result = await db.execute(
            select(Order).where(Order.id == order_id).with_for_update()
        )
        order = result.scalar_one_or_none()
        if not order:
            await db.rollback()
            return False

        if order.status != "pending_payment":
            await db.rollback()
            return False

        if require_deadline:
            deadline = _utcnow() - timedelta(seconds=PAYMENT_TIMEOUT_SECONDS)
            if order.created_at > deadline:
                await db.rollback()
                return False

        items_result = await db.execute(
            select(OrderItem).where(OrderItem.order_id == order.id)
        )
        items = items_result.scalars().all()

        payment_result = await db.execute(
            select(Payment).where(Payment.order_id == order.id).with_for_update()
        )
        payment = payment_result.scalar_one_or_none()

        for item in items:
            await db.execute(
                update(Product)
                .where(Product.id == item.product_id)
                .values(stock=Product.stock + item.quantity)
            )

        order.status = "cancelled"
        order.version += 1
        if payment and payment.status != "paid":
            payment.status = "expired"

        await db.commit()
        logger.bind(category="business").info(f"Cancelled unpaid order {order.order_no}")
        return True


async def _timeout_order_later(order_id: int) -> None:
    try:
        await asyncio.sleep(PAYMENT_TIMEOUT_SECONDS)
        await _cancel_order(order_id)
    except asyncio.CancelledError:
        raise
    except Exception:
        logger.exception(f"Timeout task failed for order_id={order_id}")


async def _sweep_overdue_orders() -> int:
    cutoff = _utcnow() - timedelta(seconds=PAYMENT_TIMEOUT_SECONDS)
    async with async_session_factory() as db:
        result = await db.execute(
            select(Order.id)
            .where(Order.status == "pending_payment", Order.created_at <= cutoff)
            .order_by(Order.created_at.asc())
            .limit(SWEEP_BATCH_SIZE)
        )
        order_ids = [row[0] for row in result.all()]

    cancelled = 0
    for order_id in order_ids:
        if await _cancel_order(order_id, require_deadline=True):
            cancelled += 1
    return cancelled


async def _sweeper(stop_event: asyncio.Event) -> None:
    while not stop_event.is_set():
        try:
            cancelled = await _sweep_overdue_orders()
            if cancelled:
                logger.info(f"Sweeper cancelled {cancelled} overdue orders")
        except Exception:
            logger.exception("Order timeout sweep failed")

        try:
            await asyncio.wait_for(stop_event.wait(), timeout=SWEEP_INTERVAL_SECONDS)
        except TimeoutError:
            pass


async def _handle_order_created(payload: dict) -> None:
    order_id = _extract_order_id(payload)
    if order_id is None:
        logger.warning(f"Ignoring malformed order.created payload: {payload}")
        return

    logger.info(f"Received order.created for order_id={order_id}")
    _track_task(asyncio.create_task(_timeout_order_later(order_id)))


def _install_signal_handlers(stop_event: asyncio.Event) -> None:
    loop = asyncio.get_running_loop()
    for sig in (signal.SIGTERM, signal.SIGINT):
        try:
            loop.add_signal_handler(sig, stop_event.set)
        except (NotImplementedError, RuntimeError):
            signal.signal(sig, lambda *_: stop_event.set())


async def _start_consumer(stop_event: asyncio.Event) -> bool:
    while not stop_event.is_set():
        try:
            await Consumer.start([ORDER_QUEUE])
            return True
        except Exception as exc:
            logger.warning(
                f"RabbitMQ is not ready ({exc}); retrying in {CONNECTION_RETRY_SECONDS}s"
            )
            try:
                await asyncio.wait_for(
                    stop_event.wait(), timeout=CONNECTION_RETRY_SECONDS
                )
            except TimeoutError:
                pass
    return False


async def main() -> None:
    stop_event = asyncio.Event()
    _install_signal_handlers(stop_event)

    Consumer.register(ORDER_QUEUE, _handle_order_created)
    if not await _start_consumer(stop_event):
        return

    sweeper_task = asyncio.create_task(_sweeper(stop_event))
    logger.info("Order worker started")

    try:
        await stop_event.wait()
    finally:
        sweeper_task.cancel()
        with suppress(asyncio.CancelledError):
            await sweeper_task
        for task in list(_scheduled_tasks):
            task.cancel()
        for task in list(_scheduled_tasks):
            with suppress(asyncio.CancelledError):
                await task
        await Consumer.close()


if __name__ == "__main__":
    asyncio.run(main())
