import Form from "next/form";

/**
 * GET form to /search?q=. next/form navigates client-side when JavaScript has loaded
 * and falls back to a normal form submit when it hasn't.
 * `id` must be unique on the page: the header and the search page each render one.
 */
export function SearchForm({
  id,
  label,
  defaultValue,
  className = "",
}: {
  id: string;
  label: string;
  defaultValue?: string;
  className?: string;
}) {
  return (
    <Form
      action="/search"
      role="search"
      aria-label={label}
      className={`flex gap-2 ${className}`}
    >
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <input
        id={id}
        name="q"
        type="search"
        defaultValue={defaultValue}
        placeholder="Search candidates"
        autoComplete="off"
        spellCheck={false}
        enterKeyHint="search"
        className="h-11 w-full min-w-0 rounded-md border border-control bg-surface px-3 text-base text-ink placeholder:text-muted"
      />
      <button
        type="submit"
        className="h-11 shrink-0 cursor-pointer rounded-md bg-action px-4 text-sm font-semibold text-on-action hover:bg-action-hover"
      >
        Search
      </button>
    </Form>
  );
}
