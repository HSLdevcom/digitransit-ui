import redis from 'redis';

export default function createRedisClient() {
  const host = process.env.REDIS_HOST || 'localhost';
  const port = process.env.REDIS_PORT || 6379;
  const key = process.env.REDIS_KEY;

  return key
    ? redis.createClient(port, host, {
        auth_pass: key,
        tls: { servername: host },
      })
    : redis.createClient(port, host);
}
