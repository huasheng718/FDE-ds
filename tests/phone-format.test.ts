import { describe, expect, it } from 'vitest';
import {
  formatChinaMobile,
  maskChinaMobile,
  isValidChinaMobile,
  normalizeChinaMobile,
} from '../src/utils/phone';

describe('中国手机号规范化', () => {
  it('保留标准 11 位号码', () => {
    expect(normalizeChinaMobile('13800138000')).toBe('13800138000');
    expect(isValidChinaMobile('13800138000')).toBe(true);
  });

  it('接受 +86 / 86 / 0086 前缀并去除分隔符', () => {
    expect(normalizeChinaMobile('+86 138-0013-8000')).toBe('13800138000');
    expect(normalizeChinaMobile('8613800138000')).toBe('13800138000');
    expect(normalizeChinaMobile('0086 138 0013 8000')).toBe('13800138000');
    expect(isValidChinaMobile('+86 13800138000')).toBe(true);
  });

  it('拒绝非大陆 11 位手机号', () => {
    expect(isValidChinaMobile('12345678901')).toBe(false);
    expect(isValidChinaMobile('1380013800')).toBe(false);
    expect(isValidChinaMobile('23800138000')).toBe(false);
    expect(isValidChinaMobile('1380013800a')).toBe(false);
    expect(isValidChinaMobile('')).toBe(false);
  });

  it('为展示格式化 11 位号码，非手机号原样返回', () => {
    expect(formatChinaMobile('+86 13800138000')).toBe('138 0013 8000');
    expect(formatChinaMobile('not-a-phone')).toBe('not-a-phone');
  });

  it('为展示脱敏手机号并兼容带区号/分隔符输入', () => {
    expect(maskChinaMobile('13800138000')).toBe('138****8000');
    expect(maskChinaMobile('+86 138-0013-8000')).toBe('138****8000');
    expect(maskChinaMobile('')).toBe('');
  });
});
