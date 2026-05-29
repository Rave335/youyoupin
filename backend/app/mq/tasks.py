from app.mq.producer import Producer

ORDER_TIMEOUT_QUEUE = "order.timeout"
ORDER_QUEUE = "order.created"


class TaskManager:
    @staticmethod
    async def publish_order_created(order_id: int):
        await Producer.publish(ORDER_QUEUE, {
            "type": "order.created",
            "order_id": order_id,
        })

    @staticmethod
    async def publish_order_timeout(order_id: int, delay_seconds: int = 1800):
        await Producer.publish(ORDER_TIMEOUT_QUEUE, {
            "type": "order.timeout",
            "order_id": order_id,
        }, delay_ms=delay_seconds * 1000)
