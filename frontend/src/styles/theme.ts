import type { ThemeConfig } from 'antd'

// ── 品牌色板 ──
// Primary: 从沉稳藏蓝升级为富有活力的靛蓝渐变体系
// Accent: 温暖珊瑚橙，用于促销标签、CTA 按钮
// Warm: 琥珀金点缀，用于星级、徽章

const brand = {
  primary: '#4f46e5',        // 品牌靛蓝
  primaryDark: '#3730a3',    // 深靛（悬停态）
  primaryLight: '#818cf8',   // 浅靛（装饰）
  primaryBg: '#eef2ff',      // 靛蓝底色（轻量背景）
  accent: '#f04e2c',         // 珊瑚橙（折扣/促销）
  accentLight: '#fff2ed',    // 珊瑚浅底
  gold: '#f59e0b',           // 琥珀金（星级/徽章）
  success: '#059669',        // 翠绿
  successBg: '#ecfdf5',      // 翠绿浅底
  textPrimary: '#0f172a',    // 主文字（更深）
  textSecondary: '#475569',  // 次要文字
  textMuted: '#94a3b8',      // 弱化文字
  bg: '#faf9fe',             // 全局背景（带紫调暖白）
  surface: '#ffffff',        // 卡片/面板
  border: '#e8e6f0',         // 边框（带紫调）
}

export const theme: ThemeConfig = {
  token: {
    // ── 颜色 ──
    colorPrimary: brand.primary,
    colorSuccess: brand.success,
    colorWarning: brand.gold,
    colorError: '#dc2626',
    colorInfo: brand.primary,

    // 中性色调
    colorTextBase: brand.textPrimary,
    colorBgBase: brand.bg,

    // ── 圆角 ──
    borderRadius: 10,
    borderRadiusLG: 14,
    borderRadiusSM: 8,

    // ── 字体 ──
    fontFamily: `"Satoshi", "Geist", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "PingFang SC", "Microsoft YaHei", sans-serif`,
    fontSize: 15,
    fontSizeLG: 16,
    fontSizeXL: 20,
    fontSizeHeading1: 42,
    fontSizeHeading2: 32,
    fontSizeHeading3: 26,
    fontWeightStrong: 650,

    // ── 间距 ──
    paddingLG: 24,
    paddingXL: 36,
    marginLG: 24,
    marginXL: 36,

    // ── 动效 ──
    motionDurationSlow: '0.35s',
    motionDurationMid: '0.22s',
    motionDurationFast: '0.12s',

    // ── 其他 ──
    lineHeight: 1.7,
    controlHeight: 40,
    controlHeightLG: 48,
  },

  components: {
    Button: {
      borderRadius: 10,
      borderRadiusLG: 12,
      controlHeight: 40,
      controlHeightLG: 48,
      fontWeight: 620,
      primaryShadow: '0 4px 14px rgba(79,70,229,0.22)',
    },
    Card: {
      borderRadiusLG: 14,
      paddingLG: 24,
      boxShadowTertiary: '0 2px 20px rgba(0,0,0,0.05)',
    },
    Input: {
      borderRadius: 10,
      borderRadiusLG: 12,
      controlHeight: 40,
      controlHeightLG: 48,
    },
    Select: {
      borderRadius: 10,
      borderRadiusLG: 12,
    },
    Menu: {
      itemBorderRadius: 10,
      horizontalItemBorderRadius: 10,
    },
    Layout: {
      headerBg: brand.surface,
      headerHeight: 64,
      bodyBg: brand.bg,
      footerBg: '#f5f4fa',
    },
    Table: {
      borderRadiusLG: 14,
      headerBg: '#f5f4fa',
    },
    Pagination: {
      itemActiveBg: brand.primary,
    },
    Tag: {
      borderRadiusSM: 6,
    },
    Spin: {
      colorPrimary: brand.primary,
    },
  },
}

export { brand }
