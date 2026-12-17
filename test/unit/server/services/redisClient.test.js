import redis from 'redis';
import createRedisClient from '../../../../src/server/services/redisClient';

vi.mock('redis', () => ({ default: { createClient: vi.fn() } }));

describe('createRedisClient', () => {
  beforeEach(() => {
    vi.stubEnv('REDIS_HOST', undefined);
    vi.stubEnv('REDIS_PORT', undefined);
    vi.stubEnv('REDIS_KEY', undefined);
    redis.createClient.mockReturnValue({ on: vi.fn(), quit: vi.fn() });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it('uses localhost and the default port without authentication', () => {
    const client = createRedisClient();

    expect(redis.createClient).toHaveBeenCalledExactlyOnceWith(6379, 'localhost');
    expect(client).toBe(redis.createClient.mock.results[0].value);
  });

  it('logs Redis connection errors without exposing error messages', () => {
    const client = createRedisClient();
    const errorHandler = client.on.mock.calls[0][1];
    const logError = vi.spyOn(console, 'error').mockImplementation(() => {});

    errorHandler({ code: 'ECONNRESET', message: 'sensitive details' });

    expect(logError).toHaveBeenCalledWith('Redis client error: ECONNRESET');
  });

  it('uses the configured host and port without enabling TLS when no key is set', () => {
    vi.stubEnv('REDIS_HOST', 'redis.example.com');
    vi.stubEnv('REDIS_PORT', '6380');

    createRedisClient();

    expect(redis.createClient).toHaveBeenCalledExactlyOnceWith('6380', 'redis.example.com');
  });

  it('passes client options to Redis when no authentication key is set', () => {
    const options = { enable_offline_queue: false };

    createRedisClient(options);

    expect(redis.createClient).toHaveBeenCalledExactlyOnceWith(6379, 'localhost', options);
  });

  it('enables authentication and TLS when a key is configured', () => {
    vi.stubEnv('REDIS_HOST', 'redis.example.com');
    vi.stubEnv('REDIS_PORT', '6380');
    vi.stubEnv('REDIS_KEY', 'test-key');

    createRedisClient();

    expect(redis.createClient).toHaveBeenCalledExactlyOnceWith('6380', 'redis.example.com', {
      auth_pass: 'test-key',
      tls: { servername: 'redis.example.com' },
    });
  });

  it('uses explicit connection settings without inheriting OIDC credentials', () => {
    vi.stubEnv('REDIS_HOST', 'oidc.redis.example.com');
    vi.stubEnv('REDIS_PORT', '6380');
    vi.stubEnv('REDIS_KEY', 'oidc-key');

    createRedisClient(
      { enable_offline_queue: false },
      { host: 'sharing.redis.example.com', port: 6381, key: undefined },
    );

    expect(redis.createClient).toHaveBeenCalledExactlyOnceWith(6381, 'sharing.redis.example.com', {
      enable_offline_queue: false,
    });
  });

  it('uses explicit credentials and TLS settings independently', () => {
    vi.stubEnv('REDIS_HOST', 'oidc.redis.example.com');
    vi.stubEnv('REDIS_KEY', 'oidc-key');

    createRedisClient({}, { host: 'sharing.redis.example.com', port: 6381, key: 'sharing-key' });

    expect(redis.createClient).toHaveBeenCalledExactlyOnceWith(6381, 'sharing.redis.example.com', {
      auth_pass: 'sharing-key',
      tls: { servername: 'sharing.redis.example.com' },
    });
  });

  it('propagates client creation errors', () => {
    const error = new Error('Redis initialization failed');
    redis.createClient.mockImplementationOnce(() => {
      throw error;
    });

    expect(() => createRedisClient()).toThrow(error);
  });
});
