import sys
from pathlib import Path
from loguru import logger

LOG_DIR = Path(__file__).parent.parent / "logs"
LOG_DIR.mkdir(exist_ok=True)

logger.remove()

logger.add(
    sys.stdout,
    format="<green>{time:YYYY-MM-DD HH:mm:ss}</green> | "
           "<level>{level: <8}</level> | "
           "<cyan>{name}</cyan>:<cyan>{function}</cyan>:<cyan>{line}</cyan> | "
           "<level>{message}</level>",
    level="DEBUG",
    colorize=True,
)

logger.add(
    LOG_DIR / "app_{time:YYYY-MM-DD}.json",
    format="{time} {level} {name} {function} {line} {message}",
    serialize=True,
    rotation="00:00",
    retention="30 days",
    compression="gz",
    level="INFO",
)

logger.add(
    LOG_DIR / "error_{time:YYYY-MM-DD}.log",
    format="{time:YYYY-MM-DD HH:mm:ss} | {level} | {name}:{function}:{line} | {message}",
    rotation="00:00",
    retention="90 days",
    level="ERROR",
)

logger.add(
    LOG_DIR / "business_{time:YYYY-MM-DD}.log",
    format="{time:YYYY-MM-DD HH:mm:ss} | {level} | {name} | {message}",
    rotation="00:00",
    retention="60 days",
    level="INFO",
    filter=lambda record: record["extra"].get("category") == "business",
)

__all__ = ["logger"]
