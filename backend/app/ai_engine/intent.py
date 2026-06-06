"""意图识别器 - 用 LLM 对用户消息进行意图分类。"""
import json

from app.ai_engine.llm_factory import create_llm

INTENT_PROMPT = """你将收到一条电商客服对话中的用户消息。请将其分类为以下意图之一，并以 JSON 格式返回结果。

意图列表：
- product_inquiry：用户询问商品信息、价格、库存、规格、选购建议
- order_query：用户询问自己的订单状态、物流、修改订单
- after_sale_query：用户询问退款进度、退货状态、售后审核结果等（查询自己已申请的售后记录）
- general_faq：用户询问退换货政策、配送、支付、发票等一般性问题
- human_handoff：用户明确要求转人工客服（如"转人工""找人工""联系客服""找真人"）
- admin_request：用户要求执行管理员操作（如修改价格、修改商品、删除订单、修改库存、封禁用户等）
- chitchat：打招呼、闲聊、感谢等

重要区分：
- 用户说"转人工""人工客服""找真人" → human_handoff
- 用户说"我的退款怎么样了""退款进度""退款到哪了""售后审核通过了吗""退货进度" → after_sale_query（查售后记录）
- 用户说"怎么退货""退货流程是什么""退款政策" → general_faq（询问政策）
- 用户说"修改价格""删除商品""改库存""帮我改XX"（涉及后台管理操作） → admin_request
- admin_request 不是转人工，是用户要求客服执行超出客服权限的管理操作

返回格式（仅返回 JSON，不要其他内容）：
{{"intent": "意图名称", "confidence": 0.0-1.0, "entities": {{"product": "商品名或null", "order_no": "订单号或null"}}}}

用户消息：{message}"""


class IntentClassifier:
    """基于 LLM 的意图分类器。"""

    def __init__(self):
        self._llm = None

    @property
    def llm(self):
        if self._llm is None:
            self._llm = create_llm()
        return self._llm

    async def classify(self, message: str) -> dict:
        prompt = INTENT_PROMPT.format(message=message)
        response = await self.llm.ainvoke(prompt)
        text = response.content if hasattr(response, "content") else str(response)
        text = text.strip()

        # 清理 markdown 代码块
        if text.startswith("```"):
            text = text.split("\n", 1)[1] if "\n" in text else text[3:]
            if text.endswith("```"):
                text = text[:-3]
            text = text.strip()

        try:
            result = json.loads(text)
            return {
                "intent": result.get("intent", "chitchat"),
                "confidence": float(result.get("confidence", 0.5)),
                "entities": result.get("entities", {}),
            }
        except (json.JSONDecodeError, ValueError):
            return {"intent": "chitchat", "confidence": 0.3, "entities": {}}
