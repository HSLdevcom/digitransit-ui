import redis from 'redis';

export default function createRedisClient(clientOptions = {}) {
  const host = process.env.REDIS_HOST || 'localhost';
  const port = process.env.REDIS_PORT || 6379;
  const key = process.env.REDIS_KEY;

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
