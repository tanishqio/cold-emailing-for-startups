"use client";

import { useEffect, useState } from "react";

type FetchState<T> = { data: T | null; error: string | null; notFound: boolean };

// Loads one JSON resource from our own API for a client page.
export function useFetchJson<T>(url: string): FetchState<T> & { loading: boolean } {
  const [state, setState] = useState<FetchState<T> & { url: string | null }>({
    data: null,
    error: null,
    notFound: false,
    url: null,
  });

  useEffect(() => {
    const controller = new AbortController();
    fetch(url, { signal: controller.signal })
      .then(async (response) => {
        const body = await response.json();
        if (response.status === 404) setState({ data: null, error: null, notFound: true, url });
        else if (!response.ok) setState({ data: null, error: body.error ?? "Request failed.", notFound: false, url });
        else setState({ data: body as T, error: null, notFound: false, url });
      })
      .catch((err: Error) => {
        if (err.name !== "AbortError") setState({ data: null, error: "Could not reach the server.", notFound: false, url });
      });
    return () => controller.abort();
  }, [url]);

  // Still loading until the response for the current url has arrived.
  return { data: state.data, error: state.error, notFound: state.notFound, loading: state.url !== url };
}
