export function describeMicrophoneError(error: unknown): string {
  const name =
    error instanceof DOMException || error instanceof Error ? error.name : '';
  const message = error instanceof Error ? error.message : '';
  if (
    name === 'NotAllowedError' ||
    name === 'SecurityError' ||
    /permission denied|not allowed|not-allowed/i.test(message)
  ) {
    return '麦克风权限被拒绝。请在浏览器地址栏的站点权限中允许「麦克风」，并在系统设置中允许浏览器使用麦克风后重试；也可以改用「导入纪要文件」。';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return '未检测到可用的麦克风设备，请连接麦克风后重试，或改用「导入纪要文件」。';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return '麦克风正被其他程序占用或系统无法读取，请关闭占用麦克风的程序后重试。';
  }
  if (name === 'AbortError') {
    return '录音启动被中断，请重试，或改用「导入纪要文件」。';
  }
  return `无法访问麦克风${message ? `：${message}` : ''}。请检查浏览器与系统麦克风权限，或改用「导入纪要文件」。`;
}
