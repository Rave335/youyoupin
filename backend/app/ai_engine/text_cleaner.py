"""OCR 文本清洗器 — 对原始文档进行预处理，消除扫描/OCR 引入的噪声。

清洗流水线（按序执行）：
1. 去除页眉页脚 / 页码
2. 合并 OCR 断行（句中标点不接则续行）
3. 空白符规范化
4. 全半角标点统一
5. 控制字符 / 零宽字符剔除
6. 常见 OCR 错字纠正
7. 去除空段 / 纯符号段
"""
import re
import unicodedata


# 常见 OCR 易混淆字符对（错误 → 正确）
OCR_CORRECTIONS: dict[str, str] = {
    # 中文形近字
    "己": "已",   # 已/己 混淆（需按上下文，此处仅做高频修正占位）
    "巳": "已",
    "末": "未",
    "曰": "日",
    "入": "人",
    "干": "千",
    "土": "士",
    "午": "牛",
    "矢": "失",
    "风": "凤",
    # 数字/字母
    "０": "0", "１": "1", "２": "2", "３": "3", "４": "4",
    "５": "5", "６": "6", "７": "7", "８": "8", "９": "9",
    "Ｏ": "O", "０": "0",
    # 标点
    "�": "",    # Unicode replacement character
}


class TextCleaner:
    """OCR 文本清洗器。"""

    def __init__(
        self,
        remove_page_artifacts: bool = True,
        merge_broken_lines: bool = True,
        normalize_punctuation: bool = True,
        fix_ocr_errors: bool = True,
    ):
        self.remove_page_artifacts = remove_page_artifacts
        self.merge_broken_lines = merge_broken_lines
        self.normalize_punctuation = normalize_punctuation
        self.fix_ocr_errors = fix_ocr_errors

    # ── 公开入口 ──────────────────────────────────────────

    def clean(self, text: str) -> str:
        """执行完整清洗流水线，返回干净文本。"""
        if not text or not text.strip():
            return ""

        text = self._strip_control_chars(text)
        text = self._strip_zero_width(text)

        if self.remove_page_artifacts:
            text = self._remove_page_artifacts(text)

        text = self._normalize_newlines(text)

        if self.merge_broken_lines:
            text = self._merge_broken_lines(text)

        text = self._normalize_whitespace(text)

        if self.normalize_punctuation:
            text = self._normalize_punctuation(text)

        if self.fix_ocr_errors:
            text = self._fix_ocr_errors(text)

        text = self._remove_empty_lines(text)
        return text.strip()

    # ── 第1步：控制字符 ──────────────────────────────────

    @staticmethod
    def _strip_control_chars(text: str) -> str:
        """移除控制字符（保留换行符 \n 和制表符 \t）。"""
        return re.sub(r'[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]', '', text)

    @staticmethod
    def _strip_zero_width(text: str) -> str:
        """移除零宽字符、BOM、软连字符等不可见字符。"""
        zw_chars = '​‌‍‎‏﻿­⁠⁡⁢⁣⁤'
        return text.translate(str.maketrans('', '', zw_chars))

    # ── 第2步：页眉页脚 ──────────────────────────────────

    @staticmethod
    def _remove_page_artifacts(text: str) -> str:
        """移除常见页码、页眉页脚模式。"""
        patterns = [
            r'^第\s*[一二三四五六七八九十\d]+\s*页\s*$',          # 第X页
            r'^[—\-]+[\s]*第\s*[一二三四五六七八九十\d]+\s*页[\s]*[—\-]+$',  # ---第X页---
            r'^Page\s+\d+\s*$',                                   # Page 1
            r'^\d+\s*/\s*\d+\s*$',                                # 1/10
            r'^[\-\=]{3,}\s*$',                                   # 分隔线
            r'^\s*\d{1,4}\s*$',                                   # 单独数字行（疑似页码）
            r'^[\(\[\{（【｛].*?[\)\]\}）】｝]\s*$',               # 括号包围行（水印标注）
        ]
        for pat in patterns:
            text = re.sub(pat, '', text, flags=re.MULTILINE)
        return text

    # ── 第3步：换行符规范化 ──────────────────────────────

    @staticmethod
    def _normalize_newlines(text: str) -> str:
        """统一换行符为 \n，合并连续空行最多保留 1 个。"""
        text = text.replace('\r\n', '\n').replace('\r', '\n')
        text = re.sub(r'\n{3,}', '\n\n', text)
        return text

    # ── 第4步：合并断行 ──────────────────────────────────

    @staticmethod
    def _merge_broken_lines(text: str) -> str:
        """将 OCR 产生的句中断行合并回连续段落。

        规则：如果上一行以非句末标点结尾（不是 。！？：；"」）且下一行以中文字符开头，则合并。
        """
        lines = text.split('\n')
        if len(lines) < 2:
            return text

        merged: list[str] = []
        for line in lines:
            stripped = line.strip()
            if not stripped:
                merged.append('')
                continue

            if merged and merged[-1]:
                prev = merged[-1].strip()
                # 上一行结尾不是句末标点 → 合并
                if prev and not re.search(r'[。！？：；”’」』）\)。！？：；]$', prev):
                    # 当前行以中文字符或数字开头
                    if re.match(r'^[一-鿿\d]', stripped):
                        merged[-1] = prev + stripped
                        continue

            merged.append(stripped)

        return '\n'.join(merged)

    # ── 第5步：空白符规范化 ──────────────────────────────

    @staticmethod
    def _normalize_whitespace(text: str) -> str:
        """多空格 → 单空格，行首行尾去空白。"""
        lines = []
        for line in text.split('\n'):
            line = re.sub(r'[ \t]+', ' ', line).strip()
            lines.append(line)
        return '\n'.join(lines)

    # ── 第6步：标点规范化 ────────────────────────────────

    @staticmethod
    def _normalize_punctuation(text: str) -> str:
        """半角标点转全角，统一中文标点风格。"""
        half_to_full = {
            ',': '，', '.': '。', '!': '！', '?': '？',
            ';': '；', ':': '：', '(': '（', ')': '）',
            '[': '【', ']': '】', '<': '《', '>': '》',
        }
        # 只在中文上下文中转换（前后有中文或中文标点）
        for half, full in half_to_full.items():
            # 前有中文 → 标点转全角
            text = re.sub(
                rf'([一-鿿　-〿＀-￯]){re.escape(half)}',
                rf'\1{full}',
                text,
            )
            # 后有中文 → 标点转全角
            text = re.sub(
                rf'{re.escape(half)}([一-鿿　-〿＀-￯])',
                rf'{full}\1',
                text,
            )
        # 连续句号归一
        text = re.sub(r'。。+', '。', text)
        # 中文数字间的逗号保留
        return text

    # ── 第7步：OCR 错字纠正 ──────────────────────────────

    @staticmethod
    def _fix_ocr_errors(text: str) -> str:
        """全局字符替换：常见 OCR 混淆字符 → 正确字符。"""
        for wrong, right in OCR_CORRECTIONS.items():
            text = text.replace(wrong, right)
        return text

    # ── 第8步：清理空段 ──────────────────────────────────

    @staticmethod
    def _remove_empty_lines(text: str) -> str:
        """移除空行和纯符号行。"""
        lines = []
        for line in text.split('\n'):
            stripped = line.strip()
            if not stripped:
                continue
            # 纯符号行（长度 < 5 且无中文字母数字）→ 丢弃
            if len(stripped) < 5 and not re.search(r'[一-鿿\w]', stripped):
                continue
            lines.append(stripped)
        return '\n'.join(lines)
