import { useEffect, useState } from 'react';
import { IDLE_PLACEHOLDER_COMMANDS } from '../utils/easterEggs';

export function useIdlePlaceholder(active: boolean): string {
  const [index, setIndex] = useState(0);
  const [text, setText] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!active) return;

    const full = IDLE_PLACEHOLDER_COMMANDS[index];
    const tick = () => {
      if (!deleting) {
        if (text.length < full.length) {
          setText(full.slice(0, text.length + 1));
        } else {
          setTimeout(() => setDeleting(true), 1200);
        }
      } else if (text.length > 0) {
        setText(full.slice(0, text.length - 1));
      } else {
        setDeleting(false);
        setIndex((i) => (i + 1) % IDLE_PLACEHOLDER_COMMANDS.length);
      }
    };

    const id = window.setTimeout(tick, deleting ? 24 : 38);
    return () => clearTimeout(id);
  }, [active, index, text, deleting]);

  return active ? text : '';
}
