/**
 * 中国大陆手机号工具：作为账号主标识使用。
 * 接受 11 位号码，也接受带 +86 / 86 / 0086 前缀或分隔符的写法；
 * 统一归一化为 11 位数字（1[3-9]xxxxxxxxx）。
 */
const CHINA_MOBILE_RE = /^1[3-9]\d{9}$/;

export const CHINA_MOBILE_HINT = '中国大陆 11 位手机号（1 开头），可带 +86 前缀';

export function normalizeChinaMobile(raw: string): string {
  let value = (raw ?? '').trim().replace(/[\s\-()（）]/g, '');
  if (value.startsWith('+86')) {
    value = value.slice(3);
  } else if (value.startsWith('0086')) {
    value = value.slice(4);
  } else if (value.startsWith('86') && value.length === 13) {
    value = value.slice(2);
  }
  value = value.replace(/\D/g, '');
  return value;
}

export function isValidChinaMobile(raw: string): boolean {
  return CHINA_MOBILE_RE.test(normalizeChinaMobile(raw));
}

export function formatChinaMobile(raw: string): string {
  const value = normalizeChinaMobile(raw);
  if (!CHINA_MOBILE_RE.test(value)) return raw;
  return `${value.slice(0, 3)} ${value.slice(3, 7)} ${value.slice(7)}`;
}

/** 脱敏展示：保留前 3 位与后 4 位，例如 13800138000 → 138****8000。 */
export function maskChinaMobile(raw: string): string {
  const value = normalizeChinaMobile(raw);
  if (CHINA_MOBILE_RE.test(value)) {
    return `${value.slice(0, 3)}****${value.slice(7)}`;
  }
  const digits = (raw ?? '').replace(/\D/g, '');
  if (digits.length >= 7) {
    return `${digits.slice(0, 3)}****${digits.slice(-4)}`;
  }
  if (digits.length > 0) return '*'.repeat(digits.length);
  return raw ?? '';
}
