import { vi } from 'vitest';
import { startViewTransition } from './view-transition';

describe('startViewTransition', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('should call the callback directly when unsupported', () => {
    vi.stubGlobal('document', { ...document, startViewTransition: undefined });
    const callback = vi.fn();

    startViewTransition(callback);

    expect(callback).toHaveBeenCalledOnce();
  });

  it('should run the callback through startViewTransition when supported', () => {
    const transition = vi.fn();
    vi.stubGlobal('document', { ...document, startViewTransition: transition });
    const callback = vi.fn();

    startViewTransition(callback);

    expect(transition).toHaveBeenCalledWith(callback);
  });
});
