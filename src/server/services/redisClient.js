import redis from 'redis';

export default function createRedisClient(clientOptions = {}, connectionSettings = {}) {
  const host =
    connectionSettings.host !== undefined
      ? connectionSettings.host
      : process.env.REDIS_HOST || 'localhost';
  const port =
    connectionSettings.port !== undefined
      ? connectionSettings.port
      : process.env.REDIS_PORT || 6379;
  const key = Object.prototype.hasOwnProperty.call(connectionSettings, 'key')
    ? connectionSettings.key
    : process.env.REDIS_KEY;

  const options = {
    ...clientOptions,
    ...(key ? { auth_pass: key, tls: { servername: host } } : {}),
  };
  const client = Object.keys(options).length
    ? redis.createClient(port, host, options)
    : redis.createClient(port, host);

  client.on('error', error => {
    console.error(`Redis client error: ${error.code || 'unknown error'}`);
  });

  return client;
}
