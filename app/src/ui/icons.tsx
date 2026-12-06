import { ICONS, type IconName } from "./iconData.ts";

export type AnyIcon = IconName | "duplicate" | "more" | "grip" | "exit";

export function Icon({ name, size = 18 }: { name: AnyIcon; size?: number }) {
  if (name === "duplicate" || name === "more" || name === "grip" || name === "exit") return <LocalIcon name={name} size={size} />;
  const icon = ICONS[name];
  return (
    <svg className="icon" viewBox="0 0 512 512" width={size} height={size} aria-hidden="true">
      {icon.paths.map((d, index) => (
        <path key={index} fill="currentColor" d={d} />
      ))}
    </svg>
  );
}

function LocalIcon({ name, size }: { name: "duplicate" | "more" | "grip" | "exit"; size: number }) {
  if (name === "exit") {
    return (
      <svg className="icon" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
        <path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M14 8l4 4-4 4M18 12H9" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (name === "more") {
    return (
      <svg className="icon" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
        <circle cx="5" cy="12" r="1.6" fill="currentColor" />
        <circle cx="12" cy="12" r="1.6" fill="currentColor" />
        <circle cx="19" cy="12" r="1.6" fill="currentColor" />
      </svg>
    );
  }
  if (name === "grip") {
    return (
      <svg className="icon" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
        <circle cx="9" cy="6" r="1.4" fill="currentColor" />
        <circle cx="15" cy="6" r="1.4" fill="currentColor" />
        <circle cx="9" cy="12" r="1.4" fill="currentColor" />
        <circle cx="15" cy="12" r="1.4" fill="currentColor" />
        <circle cx="9" cy="18" r="1.4" fill="currentColor" />
        <circle cx="15" cy="18" r="1.4" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg className="icon" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <rect x="7" y="7" width="12" height="12" rx="2" fill="none" stroke="currentColor" strokeWidth="1.7" />
      <rect x="4" y="4" width="12" height="12" rx="2" fill="none" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  );
}
