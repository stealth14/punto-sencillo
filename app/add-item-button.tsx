import { useRef } from "react";
import { Icon } from "./icons";

export default function AddItemButton({ label, disabled, add }: { label: string; disabled: boolean; add: () => void }) {
  const gesture = useRef<{ x: number; y: number; moved: boolean } | null>(null);

  return <button className="item-add-button" type="button" aria-label={label} disabled={disabled}
    onPointerDown={event => { gesture.current = { x: event.clientX, y: event.clientY, moved: !event.isPrimary }; }}
    onPointerMove={event => {
      const start = gesture.current;
      if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 10) start.moved = true;
    }}
    onPointerCancel={() => { if (gesture.current) gesture.current.moved = true; }}
    onClick={event => {
      const moved = gesture.current?.moved;
      gesture.current = null;
      // Keyboard and assistive-technology activation have no pointer click count.
      if (event.detail === 0 || !moved) add();
    }}>
    <Icon name="plus"/>
  </button>;
}
