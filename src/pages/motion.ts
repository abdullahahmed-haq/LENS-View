import { animate } from 'motion/mini';
import { enterEase, primitives } from '../design-system/tokens/primitives';

export function revealContent(element: Element | null) {
  if (!element || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const animation = animate(element, { opacity: [.85, 1], translate: [`0 ${primitives['s-1']}`, 'none'] }, {
    duration: parseFloat(primitives['motion-standard']) / 1000,
    ease: enterEase,
  });
  void animation.then(() => {
    if (element instanceof HTMLElement) {
      element.style.removeProperty('opacity');
      element.style.removeProperty('translate');
    }
  });
}
