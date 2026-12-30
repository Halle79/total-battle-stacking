import { createContext, useContext } from "react";
export const Language = createContext(false);
export const useText = () => {
  const sv = useContext(Language);
  return (en: string, se: string) => (sv ? se : en);
};
export const fmt = (n: number) => n.toLocaleString("sv-SE");
export function Amount({
  label,
  value,
  onChange,
  max = 999999999,
}: {
  label: string;
  value?: number;
  onChange: (n: number | undefined) => void;
  max?: number;
}) {
  return (
    <input
      aria-label={label}
      inputMode="numeric"
      placeholder="–"
      value={value ?? ""}
      onFocus={(e) => e.target.select()}
      onChange={(e) => {
        const text = e.target.value.replace(/[\s,]/g, "");
        if (/^\d*$/.test(text) && Number(text) <= max)
          onChange(text ? Number(text) : undefined);
      }}
    />
  );
}
