import { useId, useRef, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";

const categoryHues = new Map<string, number | null>([
  ["Desayunos", 220], ["Extras", null], ["Bebidas", 330], ["Almuerzos", 35],
]);

function categoryColors(category: string, index: number): CSSProperties {
  if (category === "Secos") return {
    "--tab-bg": "#c6ecda",
    "--panel-bg": "#f0faf5",
    "--tile-bg": "#ddf3e7",
    "--tile-ink": "#246047",
    "--tile-border": "#b5dfc8",
  } as CSSProperties;
  const categoryHue = categoryHues.get(category);
  if (categoryHue === null) return {
    "--tab-bg": "#d4d4d4",
    "--panel-bg": "#f5f5f5",
    "--tile-bg": "#e8e8e8",
    "--tile-ink": "#333333",
    "--tile-border": "#c4c4c4",
  } as CSSProperties;
  const hue = categoryHue ?? (index * 137.508) % 360;
  return {
    "--tab-bg": `hsl(${hue} 63% 89%)`,
    "--panel-bg": `hsl(${hue} 65% 97%)`,
    "--tile-bg": `hsl(${hue} 65% 94%)`,
    "--tile-ink": `hsl(${hue} 53% 32%)`,
    "--tile-border": `hsl(${hue} 48% 83%)`,
  } as CSSProperties;
}

export default function CategoryTabs({ categories, activeCategory, select, children }: {
  categories: string[];
  activeCategory: string;
  select: (category: string) => void;
  children: (category: string) => ReactNode;
}) {
  const id = useId();
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next: number;
    switch (event.key) {
      case "ArrowRight": next = (index + 1) % categories.length; break;
      case "ArrowLeft": next = (index + categories.length - 1) % categories.length; break;
      case "Home": next = 0; break;
      case "End": next = categories.length - 1; break;
      default: return;
    }
    event.preventDefault();
    select(categories[next]);
    tabs.current[next]?.focus();
  }

  return <div className="category-tabs">
    <div className="category-tab-strip" role="tablist" aria-label="Categorías de productos">
      {categories.map((category, index) => <button key={category} ref={element => { tabs.current[index] = element; }}
        id={`${id}-tab-${index}`} role="tab" type="button" className="category-tab" style={categoryColors(category, index)}
        aria-selected={category === activeCategory} aria-controls={`${id}-panel-${index}`} tabIndex={category === activeCategory ? 0 : -1}
        onClick={() => select(category)} onKeyDown={event => navigate(event, index)}>{category}</button>)}
    </div>
    {categories.map((category, index) => <section key={category} id={`${id}-panel-${index}`} role="tabpanel"
      aria-labelledby={`${id}-tab-${index}`} hidden={category !== activeCategory} className="product-group category-tab-panel" style={categoryColors(category, index)}>
      {children(category)}
    </section>)}
  </div>;
}
