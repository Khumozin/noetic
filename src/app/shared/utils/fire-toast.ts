import { toast } from '@spartan-ng/brain/sonner';
import { ToastConfig } from '../models/notification.schema';
import { interpolate, Variables } from './api-call';

/**
 * Fires a configured notification as a live toast, for builder previews.
 * `${name}` placeholders in the title and description are filled from the
 * workflow's variables.
 */
export function fireToast(
  config: ToastConfig,
  variables: Variables = {},
): void {
  const title = interpolate(config.title, variables);
  const options = {
    description: interpolate(config.description, variables),
    duration: config.duration,
    closeButton: config.closeButton,
    dismissible: config.dismissible,
    position: config.position === 'default' ? undefined : config.position,
    invert: config.invert,
    important: config.important,
  };

  switch (config.variant) {
    case 'success':
      toast.success(title, options);
      break;
    case 'error':
      toast.error(title, options);
      break;
    case 'warning':
      toast.warning(title, options);
      break;
    default:
      toast.info(title, options);
      break;
  }
}
