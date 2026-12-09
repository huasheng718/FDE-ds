export class AppError extends Error {
  constructor(public readonly status: number, message: string, public readonly code = 'APP_ERROR') { super(message); this.name = 'AppError'; }
}
export class UnauthorizedError extends AppError { constructor(message = '未登录') { super(401, message, 'UNAUTHORIZED'); } }
export class ForbiddenError extends AppError { constructor(message = '无权限') { super(403, message, 'FORBIDDEN'); } }
export class ConflictError extends AppError { constructor(message = '数据冲突') { super(409, message, 'CONFLICT'); } }
