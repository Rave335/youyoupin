import type { ThemeConfig } from 'antd'

export const theme: ThemeConfig = {
  token: {
    // ── Color ──
    colorPrimary: '#2c3e7b',
    colorSuccess: '#2d6a4f',
    colorWarning: '#d4a017',
    colorError: '#c0392b',
    colorInfo: '#2c3e7b',

    // Neutral palette — cool slate instead of pure gray
    colorTextBase: '#1e1e24',
    colorBgBase: '#f8f9fb',

    // ── Radius ──
    borderRadius: 8,
    borderRadiusLG: 12,
    borderRadiusSM: 6,

    // ── Font ──
    fontFamily: `"Satoshi", "Geist", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "PingFang SC", "Microsoft YaHei", sans-serif`,
    fontSize: 15,
    fontSizeLG: 16,
    fontSizeXL: 20,
    fontSizeHeading1: 38,
    fontSizeHeading2: 30,
    fontSizeHeading3: 24,
    fontWeightStrong: 600,

    // ── Spacing ──
    paddingLG: 24,
    paddingXL: 32,
    marginLG: 24,
    marginXL: 32,

    // ── Motion ──
    motionDurationSlow: '0.3s',
    motionDurationMid: '0.2s',
    motionDurationFast: '0.1s',

    // ── Misc ──
    lineHeight: 1.65,
    controlHeight: 38,
    controlHeightLG: 46,
  },

  components: {
    Button: {
      borderRadius: 8,
      borderRadiusLG: 10,
      controlHeight: 38,
      controlHeightLG: 46,
      fontWeight: 600,
      primaryShadow: '0 2px 8px rgba(44,62,123,0.18)',
    },
    Card: {
      borderRadiusLG: 12,
      paddingLG: 24,
      boxShadowTertiary: '0 2px 16px rgba(0,0,0,0.06)',
    },
    Input: {
      borderRadius: 8,
      borderRadiusLG: 10,
      controlHeight: 38,
      controlHeightLG: 46,
    },
    Select: {
      borderRadius: 8,
      borderRadiusLG: 10,
    },
    Menu: {
      itemBorderRadius: 8,
      horizontalItemBorderRadius: 8,
    },
    Layout: {
      headerBg: '#001529',
      headerHeight: 64,
      bodyBg: '#f8f9fb',
      footerBg: '#f0f2f5',
    },
    Table: {
      borderRadiusLG: 12,
      headerBg: '#f8f9fb',
    },
    Pagination: {
      itemActiveBg: '#2c3e7b',
    },
    Tag: {
      borderRadiusSM: 4,
    },
    Spin: {
      colorPrimary: '#2c3e7b',
    },
  },
}
