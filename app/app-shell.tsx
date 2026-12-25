import type { ReactNode, Ref } from "react";

export default function AppShell({ header, children, scrollRef }: {
  header: ReactNode;
  children: ReactNode;
  scrollRef?: Ref<HTMLDivElement>;
}) {
  return <div className="app-shell">
    {header}
    <div className="app-page-scroll" ref={scrollRef} tabIndex={0} aria-label="Contenido de la página">
      {children}
    </div>
  </div>;
}
