// Read the entire response: a 206 header alone cannot detect a stream cut off mid-song.
export async function probeFullStream(url, {fetcher = fetch, headers = {}, timeoutMs = 45000} = {}) {
  const started = Date.now();
  let bytes = 0, status = 0, firstByteMs = null;
  try {
    const res = await fetcher(url, {headers: {...headers, Range: 'bytes=0-'}, signal: AbortSignal.timeout(timeoutMs)});
    status = res.status;
    const total = Number(res.headers.get('content-length'));
    if (![200, 206].includes(status) || !Number.isSafeInteger(total) || total <= 0 || total > 30 * 1024 * 1024) {
      await res.body?.cancel();
      return {status, ok: false, bytes, ms: Date.now() - started};
    }
    if (status === 206 && res.headers.get('content-range') !== `bytes 0-${total - 1}/${total}`) {
      await res.body?.cancel();
      return {status, ok: false, bytes, ms: Date.now() - started};
    }
    for await (const chunk of res.body) {
      firstByteMs ??= Date.now() - started;
      bytes += chunk.byteLength;
      if (bytes > total) break;
    }
    return {status, ok: bytes === total, bytes, ms: Date.now() - started, firstByteMs};
  } catch {
    return {status, ok: false, bytes, ms: Date.now() - started, firstByteMs};
  }
}
