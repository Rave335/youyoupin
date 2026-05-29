from datetime import datetime

from pydantic import BaseModel


class ChatMessageRequest(BaseModel):
    session_id: int
    content: str


class ChatMessageResponse(BaseModel):
    id: int
    session_id: int
    role: str
    content: str
    intent: str | None = None
    created_at: datetime

    model_config = {"from_attributes": True}


class ChatSessionResponse(BaseModel):
    id: int
    session_key: str
    status: str
    created_at: datetime

    model_config = {"from_attributes": True}
