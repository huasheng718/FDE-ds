import { describe, expect, it } from 'vitest';
import { describeMicrophoneError } from '../src/utils/recording';

describe('microphone error messages', () => {
  it('explains browser/system permission denial in Chinese', () => {
    const err = new Error('Permission denied');
    err.name = 'NotAllowedError';
    expect(describeMicrophoneError(err)).toContain('麦克风权限被拒绝');
    expect(describeMicrophoneError(err)).toContain('导入纪要文件');
  });

  it('explains missing, busy devices and aborts', () => {
    const notFound = new Error('no device');
    notFound.name = 'NotFoundError';
    expect(describeMicrophoneError(notFound)).toContain('未检测到可用的麦克风设备');
    const busy = new Error('busy');
    busy.name = 'NotReadableError';
    expect(describeMicrophoneError(busy)).toContain('正被其他程序占用');
    const abort = new Error('aborted');
    abort.name = 'AbortError';
    expect(describeMicrophoneError(abort)).toContain('录音启动被中断');
  });

  it('falls back to a generic message with the original detail', () => {
    expect(describeMicrophoneError(new Error('boom'))).toContain('无法访问麦克风：boom');
    expect(describeMicrophoneError(null)).toBe(
      '无法访问麦克风。请检查浏览器与系统麦克风权限，或改用「导入纪要文件」。',
    );
  });
});
