import axios, { AxiosError, AxiosInstance, AxiosRequestConfig } from "axios";
import { API_PREFIX } from "./config";
import { ApiError } from "./errors";
import type { ApiResponse } from "../types/api";
import {
    clearAuthStorage,
    setStoredUser,
} from "../utils/authStorage";
import { useAuthStore } from "../stores/authStore";

const apiClient: AxiosInstance = axios.create({
    baseURL: API_PREFIX,
    withCredentials: true,
    headers: {
        "Content-Type": "application/json",
    },
});

const refreshClient: AxiosInstance = axios.create({
    baseURL: API_PREFIX,
    withCredentials: true,
    headers: {
        "Content-Type": "application/json",
    },
});

let refreshPromise: Promise<boolean> | null = null;

async function refreshAccessToken(): Promise<boolean> {
    if (!refreshPromise) {
        refreshPromise = refreshClient
            .post<ApiResponse<{ user?: unknown }>>("/auth/refresh", {})
            .then((response) => {
                if (!response.data?.success) {
                    throw new ApiError(
                        response.data?.message || "Không thể làm mới phiên đăng nhập.",
                        401,
                        response.data,
                    );
                }
                const data = response.data.data;
                if (data?.user) {
                    setStoredUser(data.user as never);
                    useAuthStore.getState().setUser(data.user as never);
                }
                return true;
            })
            .catch(() => {
                clearAuthStorage();
                useAuthStore.getState().clear();
                return false;
            })
            .finally(() => {
                refreshPromise = null;
            });
    }

    return refreshPromise;
}

apiClient.interceptors.response.use(
    (response) => response,
    async (error: AxiosError<ApiResponse<unknown>>) => {
        const status = error.response?.status;
        const original = error.config as
            | (AxiosRequestConfig & { _retry?: boolean })
            | undefined;

        if (status === 401 && original && !original._retry) {
            original._retry = true;
            const refreshed = await refreshAccessToken();
            if (refreshed) {
                return apiClient(original);
            }
        }

        const message =
            error.response?.data?.message || error.message || "Yêu cầu không thành công.";
        return Promise.reject(
            new ApiError(message, status, error.response?.data),
        );
    },
);

/**
 * `fetch` cho các lời gọi không qua axios (luồng SSE của trợ lý, `/ai/*`): gặp 401 thì làm mới phiên một lần
 * (dùng chung `refreshAccessToken`, nhiều lời gọi cùng lúc chỉ refresh một lần) rồi gửi lại đúng yêu cầu đó.
 * `init.body` phải gửi lại được (chuỗi JSON, FormData), không dùng với ReadableStream.
 */
export async function fetchWithSessionRefresh(
    input: string,
    init: RequestInit = {},
): Promise<Response> {
    const response = await fetch(input, { ...init, credentials: "include" });
    if (response.status !== 401) return response;
    // Chatbot trả LOGIN_REQUIRED khi khách vãng lai gọi chức năng của tài khoản (trí nhớ, lịch hẹn): không phải token
    // hết hạn nên không làm mới phiên.
    const body: unknown = await response.clone().json().catch(() => null);
    const code =
        body && typeof body === "object"
            ? ((body as { code?: unknown; data?: { code?: unknown } }).code ??
              (body as { data?: { code?: unknown } }).data?.code)
            : undefined;
    if (code === "LOGIN_REQUIRED") return response;
    const refreshed = await refreshAccessToken();
    return refreshed ? fetch(input, { ...init, credentials: "include" }) : response;
}

function normalizeResponse<T>(response: ApiResponse<T>): T {
    if (!response.success) {
        throw new ApiError(response.message || "Yêu cầu không thành công.", 400, response);
    }
    return response.data;
}

export async function apiRequest<T>(config: AxiosRequestConfig): Promise<T> {
    const response = await apiClient.request<ApiResponse<T>>(config);
    return normalizeResponse(response.data);
}
