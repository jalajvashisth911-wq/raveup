import { useSearchParams } from "react-router-dom";

// The search and filter choices live in the address bar, so going back from an
// event to the list or the map shows the same results instead of resetting them.
export default function useEventFilters({ genre: defaultGenre = "", datePreset: defaultDatePreset = "all" } = {}) {
  const [params, setParams] = useSearchParams();

  const search = params.get("q") || "";
  const genre = params.get("genre") || defaultGenre;
  const datePreset = params.get("date") || defaultDatePreset;

  const setFilter = (key, value, fallback) => {
    const next = new URLSearchParams(params);
    if (!value || value === fallback) next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };

  return {
    search,
    genre,
    datePreset,
    setSearch: (value) => setFilter("q", value, ""),
    setGenre: (value) => setFilter("genre", value, defaultGenre),
    setDatePreset: (value) => setFilter("date", value, defaultDatePreset),
  };
}