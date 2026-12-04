import { vi } from 'vitest';
import { sleep } from './sleep';

describe('sleep', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('should resolve true after the time has passed', async () => {
    const result = sleep(1000);
    await vi.advanceTimersByTimeAsync(1000);

    expect(await result).toBe(true);
  });

  it('should not resolve early', async () => {
    let done = false;
    sleep(1000).then(() => (done = true));
    await vi.advanceTimersByTimeAsync(999);

    expect(done).toBe(false);
  });

  it('should resolve false when aborted while waiting', async () => {
    const controller = new AbortController();
    const result = sleep(1000, controller.signal);
    controller.abort();

    expect(await result).toBe(false);
  });

  it('should resolve false at once when already aborted', async () => {
    const controller = new AbortController();
    controller.abort();

    expect(await sleep(1000, controller.signal)).toBe(false);
  });

  it('should leave no timer behind after an abort', async () => {
    const controller = new AbortController();
    sleep(1000, controller.signal);
    controller.abort();

    expect(vi.getTimerCount()).toBe(0);
  });
});
