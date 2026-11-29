import { toast } from '@spartan-ng/brain/sonner';
import { ToastConfig } from '../models/notification.schema';

/** Fires a configured notification as a live toast, for builder previews. */
export function fireToast(config: ToastConfig): void {
  const options = {
    description: config.description,
    duration: config.duration,
    closeButton: config.closeButton,
    dismissible: config.dismissible,
    position: config.position === 'default' ? undefined : config.position,
    invert: config.invert,
    important: config.important,
  };

  switch (config.variant) {
    case 'success':
      toast.success(config.title, options);
      break;
    case 'error':
      toast.error(config.title, options);
      break;
    case 'warning':
      toast.warning(config.title, options);
      break;
    default:
      toast.info(config.title, options);
      break;
  }
}
