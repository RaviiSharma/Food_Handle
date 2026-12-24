interface PaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
}

export default function Pagination({
  page,
  totalPages,
  onPageChange,
}: PaginationProps) {
  const safeTotal = Math.max(1, totalPages || 1);
  const firstVisible = Math.max(1, Math.min(page - 2, safeTotal - 4));
  const lastVisible = Math.min(safeTotal, firstVisible + 4);
  const visiblePages = Array.from(
    { length: lastVisible - firstVisible + 1 },
    (_, i) => firstVisible + i,
  );

  return (
    <div className="pagination">
      <span>
        Page {page} of {safeTotal}
      </span>
      <div className="page-buttons">
        <button
          type="button"
          className="page-btn"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          ‹ Prev
        </button>
        {visiblePages.map((num) => (
          <button
            key={num}
            type="button"
            className={`page-btn tabular${page === num ? " is-current" : ""}`}
            aria-current={page === num ? "page" : undefined}
            onClick={() => onPageChange(num)}
          >
            {num}
          </button>
        ))}
        <button
          type="button"
          className="page-btn"
          disabled={page >= safeTotal}
          onClick={() => onPageChange(page + 1)}
        >
          Next ›
        </button>
      </div>
    </div>
  );
}
