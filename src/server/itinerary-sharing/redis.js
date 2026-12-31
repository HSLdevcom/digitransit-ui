export class SharedItineraryStoreError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'SharedItineraryStoreError';
    this.code = code;
  }
}

export function runRedisCommand(client, method, args, timeoutMilliseconds = 5000) {
  if (!client?.ready) {
    return Promise.reject(
      new SharedItineraryStoreError('store_unavailable', 'Redis is not ready.'),
    );
  }

  return new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      settled = true;
      reject(new SharedItineraryStoreError('store_unavailable', 'Redis operation timed out.'));
    }, timeoutMilliseconds);
    timer.unref?.();

    const callback = (error, result) => {
      if (settled) {
        return;
      }
      clearTimeout(timer);
      settled = true;
      if (error) {
        reject(new SharedItineraryStoreError('store_unavailable', 'Redis operation failed.'));
        return;
      }
      resolve(result);
    };
    try {
      client[method](...args, callback);
    } catch {
      clearTimeout(timer);
      settled = true;
      reject(new SharedItineraryStoreError('store_unavailable', 'Redis operation failed.'));
    }
  });
}
