import { toast } from "react-toastify";

export class ApiError extends Error {
  constructor(message, { status = 0, code = "", field = "", raw = null } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.field = field;
    this.raw = raw;
  }
}

export function getStatusFallbackMessage(status, endpoint = "") {
  const pathHint = endpoint ? ` (${endpoint})` : "";

  switch (status) {
    case 400:
      return `Invalid request details${pathHint}. Please check your input.`;
    case 401:
      return "Session or verification expired. Please verify again.";
    case 403:
      return "Access denied for this action.";
    case 404:
      return `Requested service route not found${pathHint}. Please check the API URL or server route.`;
    case 409:
      return "This account or shop already exists.";
    case 422:
      return "Some submitted fields are invalid.";
    case 429:
      return "Too many requests. Please wait a moment and try again.";
    default:
      if (status >= 500) {
        return `Server error (${status})${pathHint}. Please try again shortly.`;
      }
      return `Request failed (${status || "network error"})${pathHint}.`;
  }
}

function isHtmlPayload(data, contentType = "") {
  if (typeof data !== "string") return false;
  const trimmed = data.trim();
  return (
    contentType.includes("text/html") ||
    trimmed.startsWith("<!DOCTYPE") ||
    trimmed.startsWith("<html")
  );
}

function parseMaybeJson(data) {
  if (typeof data !== "string") return data;
  const trimmed = data.trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed);
  } catch {
    return null;
  }
}

/**
 * Converts an Axios error (or thrown error) into a normalized ApiError.
 */
export function normalizeAxiosError(error, fallbackEndpoint = "") {
  if (error instanceof ApiError) {
    return error;
  }

  const endpoint = error?.config?.url || fallbackEndpoint || "";
  const response = error?.response;

  if (!response) {
    const isOffline =
      error?.isOffline === true ||
      error?.code === "ERR_NO_INTERNET" ||
      (typeof navigator !== "undefined" && !navigator.onLine);

    if (isOffline) {
      const apiErr = new ApiError(
        "No internet connection. Check your Wi-Fi or mobile data and try again.",
        {
          status: 0,
          code: "NO_INTERNET",
          raw: error,
        }
      );
      apiErr.isOffline = true;
      return apiErr;
    }

    const isTimeout = error?.code === "ECONNABORTED";
    const apiErr = new ApiError(
      isTimeout
        ? "Request timed out. Please try again."
        : "Cannot reach the server. Check if the backend is running and reachable.",
      {
        status: 0,
        code: error?.code || "NETWORK_ERROR",
        raw: error,
      }
    );
    apiErr.isOffline = false;
    return apiErr;
  }

  const status = response.status || 0;
  const contentType = response.headers?.["content-type"] || "";
  const rawData = response.data;

  if (isHtmlPayload(rawData, contentType)) {
    return new ApiError(getStatusFallbackMessage(status || 404, endpoint), {
      status: status || 404,
      code: "HTML_RESPONSE",
      raw: rawData,
    });
  }

  const parsedData = parseMaybeJson(rawData);
  if (typeof rawData === "string" && rawData.trim() && !parsedData) {
    return new ApiError(
      `Invalid server response format${endpoint ? ` (${endpoint})` : ""}.`,
      {
        status,
        code: "INVALID_JSON",
        raw: rawData,
      }
    );
  }

  const payload = parsedData && typeof parsedData === "object" ? parsedData : null;

  return new ApiError(
    payload?.message ||
    payload?.error ||
    getStatusFallbackMessage(status, endpoint),
    {
      status,
      code: payload?.code || `HTTP_${status}`,
      field: payload?.field || "",
      raw: payload ?? rawData,
    }
  );
}

export function parseAxiosResponse(response, endpoint = "") {
  const resolvedEndpoint = endpoint || response?.config?.url || "";
  const status = response?.status || 200;
  const contentType = response?.headers?.["content-type"] || "";
  const rawData = response?.data;

  if (isHtmlPayload(rawData, contentType)) {
    throw new ApiError(getStatusFallbackMessage(status || 404, resolvedEndpoint), {
      status: status || 404,
      code: "HTML_RESPONSE",
      raw: rawData,
    });
  }

  const parsedData = parseMaybeJson(rawData);
  if (typeof rawData === "string" && rawData.trim() && !parsedData) {
    throw new ApiError(
      `Invalid server response format${resolvedEndpoint ? ` (${resolvedEndpoint})` : ""}.`,
      {
        status,
        code: "INVALID_JSON",
        raw: rawData,
      }
    );
  }

  return parsedData ?? rawData;
}

/**
 * Sends any caught error to `setStatusBanner` and optional `setFieldError`.
 */
export function reportApiError(
  error,
  {
    setStatusBanner,
    setFieldError,
    fallbackEndpoint = "",
    fallbackMessage = "Something went wrong. Please try again.",
  } = {}
) {
  const normalized = normalizeAxiosError(error, fallbackEndpoint);
  const message = normalized.message || fallbackMessage;

  if (normalized.field && typeof setFieldError === "function") {
    setFieldError(message);
  }

  if (typeof setStatusBanner === "function") {
    setStatusBanner({ type: "error", text: message });
  }

  toast.error(message);

  return message;
}
