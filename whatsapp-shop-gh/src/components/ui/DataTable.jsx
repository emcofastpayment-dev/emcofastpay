export default function DataTable({ columns, rows, empty }) {
  if (!rows || rows.length === 0) {
    return <div className="py-12 text-center text-sm text-ink-500">{empty || "No data yet."}</div>;
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-line-subtle">
            {columns.map((c) => (
              <th
                key={c.key}
                className={`text-left font-medium text-ink-500 text-[12px] uppercase tracking-wide px-4 py-3 ${
                  c.align === "right" ? "text-right" : ""
                }`}
              >
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className="row-hover border-b border-line-subtle last:border-0">
              {columns.map((c) => (
                <td
                  key={c.key}
                  className={`px-4 py-3 text-ink-900 ${c.align === "right" ? "text-right" : ""}`}
                >
                  {c.render ? c.render(row) : row[c.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}