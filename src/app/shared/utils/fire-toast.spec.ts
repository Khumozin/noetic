import { toast } from '@spartan-ng/brain/sonner';
import { vi } from 'vitest';
import { ToastConfig } from '../models/notification.schema';
import { fireToast } from './fire-toast';

describe('fireToast', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const baseConfig: ToastConfig = {
    id: '1',
    name: 'Saved',
    title: 'Saved successfully',
    description: 'Your changes were saved.',
    variant: 'success',
    duration: 3000,
    closeButton: true,
    dismissible: false,
    position: 'top-center',
    invert: true,
    important: true,
  };

  it.each([
    ['success', 'success'],
    ['error', 'error'],
    ['warning', 'warning'],
    ['info', 'info'],
  ] as const)('should call toast.%s for variant %s', (method, variant) => {
    const spy = vi.spyOn(toast, method);

    fireToast({ ...baseConfig, variant });

    expect(spy).toHaveBeenCalledWith('Saved successfully', {
      description: 'Your changes were saved.',
      duration: 3000,
      closeButton: true,
      dismissible: false,
      position: 'top-center',
      invert: true,
      important: true,
    });
  });

  it('should fall back to toast.info for an unknown variant', () => {
    const spy = vi.spyOn(toast, 'info');

    fireToast({ ...baseConfig, variant: 'unknown' as ToastConfig['variant'] });

    expect(spy).toHaveBeenCalledOnce();
  });

  it("should omit the position override when it is the toaster's default", () => {
    const spy = vi.spyOn(toast, 'success');

    fireToast({ ...baseConfig, position: 'default' });

    expect(spy).toHaveBeenCalledWith(
      'Saved successfully',
      expect.objectContaining({ position: undefined }),
    );
  });
});
