import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import styles from './SaveToast.module.css';

/** Show "✓ Saved to history" toast for 2s whenever a detection is saved */
export default function SaveToast({ show, onHide }) {
  useEffect(() => {
    if (show) {
      const t = setTimeout(onHide, 2000);
      return () => clearTimeout(t);
    }
  }, [show, onHide]);

  if (!show) return null;

  return (
    <div className={styles.toast}>
      <Check size={15} />
      Saved to history
    </div>
  );
}
