from pathlib import Path
from uuid import uuid4

from fastapi import UploadFile


AVATAR_ROOT = Path(__file__).resolve().parent.parent / "uploads" / "avatars"
MAX_AVATAR_SIZE = 2 * 1024 * 1024

_IMAGE_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}


class AvatarValidationError(ValueError):
    pass


def _extension_from_content(content: bytes, content_type: str | None) -> str:
    expected_extension = _IMAGE_TYPES.get(content_type or "")
    if expected_extension is None:
        raise AvatarValidationError("头像仅支持 JPEG、PNG 或 WebP 图片")

    if content.startswith(b"\xff\xd8\xff"):
        detected_extension = ".jpg"
    elif content.startswith(b"\x89PNG\r\n\x1a\n"):
        detected_extension = ".png"
    elif len(content) >= 12 and content[:4] == b"RIFF" and content[8:12] == b"WEBP":
        detected_extension = ".webp"
    else:
        raise AvatarValidationError("上传文件不是有效的图片")

    if detected_extension != expected_extension:
        raise AvatarValidationError("图片类型与文件内容不一致")

    return detected_extension


async def save_avatar(user_id: int, upload: UploadFile) -> str:
    content = await upload.read(MAX_AVATAR_SIZE + 1)
    if not content:
        raise AvatarValidationError("请选择头像图片")
    if len(content) > MAX_AVATAR_SIZE:
        raise AvatarValidationError("头像图片不能超过 2MB")

    extension = _extension_from_content(content, upload.content_type)
    user_dir = AVATAR_ROOT / str(user_id)
    user_dir.mkdir(parents=True, exist_ok=True)
    filename = f"{uuid4().hex}{extension}"
    destination = user_dir / filename
    destination.write_bytes(content)
    return f"/uploads/avatars/{user_id}/{filename}"


def delete_avatar(avatar_url: str | None) -> None:
    if not avatar_url or not avatar_url.startswith("/uploads/avatars/"):
        return

    relative_path = Path(avatar_url.removeprefix("/uploads/"))
    destination = (AVATAR_ROOT.parent / relative_path).resolve()
    root = AVATAR_ROOT.resolve()
    if root not in destination.parents:
        return

    destination.unlink(missing_ok=True)
