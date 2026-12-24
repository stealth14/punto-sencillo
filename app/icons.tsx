const paths = {
  arrowLeft: "M19 12H5m0 0 7-7m-7 7 7 7",
  arrowRight: "M5 12h14m0 0-7-7m7 7-7 7",
  menu: "M4 6h16M4 12h16M4 18h16",
  close: "M6 6l12 12M18 6 6 18",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  history: "M3 11a9 9 0 1 1 2 7M3 4v7h7M12 7v5l3 2",
  bag: "M4 7h16l1 14H3L4 7ZM8 9V6a4 4 0 1 1 8 0v3",
  box: "m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5",
  receipt: "M5 3l3 2 4-2 4 2 3-2v18l-3-2-4 2-4-2-3 2zM9 10h6M9 14h4",
  calendar: "M4 5h16v16H4zM4 10h16M8 3v4M16 3v4",
  trash: "M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7",
  edit: "m4 16 13-13 4 4L8 20l-5 1zM14 6l4 4",
  check: "m5 12 5 5L20 7",
};

export function Icon({ name }: { name: keyof typeof paths }) {
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>;
}

export function EmptyReceipt() {
  return <svg className="illustration" aria-hidden="true" viewBox="0 0 220 124" fill="none">
    <ellipse cx="110" cy="108" rx="62" ry="6" fill="#e2e9ff"/>
    <g stroke="#345ce9" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round">
      <path d="M66 44q3-26 17-26h57q-12 5-13 26Z" fill="#aec3ff"/>
      <path d="M80 18q14 0 12 21l-7 50q-1 11-10 15l10 4 8-5 8 5 8-5 8 5 8-5 8 5q10-3 12-19l7-50q2-21-12-21Z" fill="white"/>
      <path d="M106 36h30m-32 10h15m-17 14h15m9 0h6m-32 10h15m9 0h6" stroke="#94adff" strokeWidth="4"/>
      <path d="M99 86h28" strokeWidth="4"/>
      <path d="M53 67q0 9-9 9 9 0 9 9 0-9 9-9-9 0-9-9ZM177 28q0 7-7 7 7 0 7 7 0-7 7-7-7 0-7-7Z" fill="#b5cbff" strokeWidth="1.7"/>
      <path d="m53 32-6-5m5 16-10 1m126 39 9 4m-8-13 12-3"/>
    </g>
  </svg>;
}
