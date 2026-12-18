import 'server-only';

export type AiErrorCode =
  | 'MISSING_API_KEY'
  | 'INVALID_CONFIG'
  | 'UNAUTHORIZED'
  | 'INSUFFICIENT_CREDITS'
  | 'RATE_LIMITED'
  | 'BAD_REQUEST'
  | 'TIMEOUT'
  | 'UPSTREAM_ERROR'
  | 'PARSE_ERROR';

export class AiError extends Error {
  readonly code: AiErrorCode;
  readonly status: number;
  readonly retryable: boolean;

  constructor(code: AiErrorCode, status: number, message: string, retryable = false) {
    super(message);
    this.name = 'AiError';
    this.code = code;
    this.status = status;
    this.retryable = retryable;
  }
}

export function extractErrorMessage(body: unknown, fallback: string): string {
  if (typeof body === 'string') {
    try {
      const parsed = JSON.parse(body) as { error?: { message?: string }; message?: string };
      return parsed?.error?.message || parsed?.message || body.slice(0, 200) || fallback;
    } catch {
      return body.slice(0, 200) || fallback;
    }
  }
  if (body && typeof body === 'object') {
    const obj = body as { error?: { message?: string }; message?: string };
    return obj?.error?.message || obj?.message || fallback;
  }
  return fallback;
}

export function mapOpenRouterError(status: number, body: unknown): AiError {
  const detail = extractErrorMessage(body, `OpenRouter request failed (${status})`);

  if (status === 401 || status === 403) {
    return new AiError(
      'UNAUTHORIZED',
      401,
      'OPENROUTER_API_KEY không hợp lệ hoặc bị từ chối. Kiểm tra lại trong .env.local.',
      false
    );
  }
  if (status === 402) {
    return new AiError(
      'INSUFFICIENT_CREDITS',
      402,
      'Tài khoản OpenRouter đã hết credit hoặc chạm hạn mức chi tiêu của key.',
      false
    );
  }
  if (status === 429) {
    return new AiError(
      'RATE_LIMITED',
      429,
      'Model đang bị giới hạn tốc độ (429). Đợi vài giây hoặc đổi model khác trong Settings.',
      true
    );
  }
  if (status === 400 || status === 422) {
    return new AiError('BAD_REQUEST', 400, detail, false);
  }
  if (status === 408 || status === 504) {
    return new AiError('TIMEOUT', 504, 'Kết nối tới OpenRouter bị quá thời gian.', true);
  }
  return new AiError('UPSTREAM_ERROR', status >= 500 ? 502 : status, detail, status >= 500);
}

export function toAiError(err: unknown): AiError {
  if (err instanceof AiError) return err;
  if (err instanceof Error) {
    if (err.name === 'TimeoutError' || err.name === 'AbortError') {
      return new AiError('TIMEOUT', 504, 'Yêu cầu tới OpenRouter bị quá thời gian.', true);
    }
    const status =
      (err as { statusCode?: number; status?: number }).statusCode ??
      (err as { status?: number }).status;
    if (typeof status === 'number') {
      return mapOpenRouterError(status, err.message);
    }
    return new AiError('UPSTREAM_ERROR', 500, err.message || 'Lỗi không xác định từ dịch vụ AI.');
  }
  return new AiError('UPSTREAM_ERROR', 500, 'Lỗi không xác định từ dịch vụ AI.');
}

export function aiErrorResponse(err: unknown): Response {
  const aiErr = toAiError(err);
  return Response.json(
    {
      error: {
        code: aiErr.code,
        message: aiErr.message,
        retryable: aiErr.retryable
      }
    },
    { status: aiErr.status }
  );
}
