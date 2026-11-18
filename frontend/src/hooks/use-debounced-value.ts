import { useEffect, useState } from "react";

export function useDebouncedValue<T>(value: T, delay = 300) {
  const [debouncedValue, setDebouncedValue] = useState(value);
  useEffect(() => {
    const debounceTimeout = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(debounceTimeout);
  }, [value, delay]);
  return debouncedValue;
}
