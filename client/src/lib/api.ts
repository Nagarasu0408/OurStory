const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:5000/api";

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  user?: T;
  data?: T;
};

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  let response: Response;

  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...options.headers
      }
    });
  } catch {
    throw new Error("Cannot connect to OurStory server. Check that the backend is running.");
  }

  const data = (await response.json().catch(() => ({}))) as ApiResponse<T>;

  if (!response.ok) {
    throw new Error(data.message || "The request could not be completed.");
  }

  return data;
}
