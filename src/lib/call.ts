import { isAxiosError, type AxiosResponse } from "axios";

export const call = async <T>(
  request: () => Promise<AxiosResponse<T>>,
): Promise<T> => {
  try {
    const { data } = await request();
    return data;
  } catch (error: unknown) {
    if (isAxiosError(error)) {
      // A blob error body (failed file download) still carries the JSON message.
      const body = error.response?.data;
      if (body instanceof Blob) {
        throw await body
          .text()
          .then((t) => JSON.parse(t))
          .catch(() => ({ message: "Download failed" }));
      }
      throw body;
    }
    throw error;
  }
};
