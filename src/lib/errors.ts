export class ApiError extends Error {
    status?: number;
    data?: unknown;

    constructor(message: string, status?: number, data?: unknown) {
        super(message);
        this.name = "ApiError";
        this.status = status;
        this.data = data;
    }
}

export function getErrorMessage(
    error: unknown,
    fallback = "Yêu cầu không thành công.",
): string {
    if (error instanceof Error) return error.message || fallback;
    return fallback;
}

type ErrorRecord = Record<string, unknown>;

const isErrorRecord = (value: unknown): value is ErrorRecord =>
    Boolean(value) && typeof value === "object" && !Array.isArray(value);

/**
 * Mã lỗi nghiệp vụ của BFF: thân lỗi `{ success: false, message, data: { code, details } }`.
 * Không phải ApiError (lỗi mạng, lỗi lập trình) thì `code` rỗng.
 */
export function getApiErrorInfo(error: unknown): {
    code: string;
    details: ErrorRecord;
    status?: number;
} {
    if (!(error instanceof ApiError)) return { code: "", details: {} };
    const body = isErrorRecord(error.data) ? error.data : {};
    const data = isErrorRecord(body.data) ? body.data : {};
    const rawCode = typeof data.code === "string" ? data.code : typeof body.code === "string" ? body.code : "";
    return {
        code: rawCode.trim(),
        details: isErrorRecord(data.details) ? data.details : {},
        status: error.status,
    };
}
