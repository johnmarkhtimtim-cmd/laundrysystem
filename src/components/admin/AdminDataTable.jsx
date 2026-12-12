import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MoreHorizontal, Search, SlidersHorizontal } from "lucide-react";
import StatusBadge from "./StatusBadge";

const statuses = [
  "Active",
  "Inactive",
  "Paid",
  "Pending",
  "Failed",
  "Scheduled",
  "Assigned",
  "In Progress",
];

export default function AdminDataTable({ config }) {
  const [query, setQuery] = useState("");
  const [openRow, setOpenRow] = useState(null);
  const [viewRow, setViewRow] = useState(null);
  const menuRef = useRef(null);
  const hasActionColumn = config.columns.some(
    (column) => column.toLowerCase() === "actions",
  );
  const rows = useMemo(
    () =>
      config.rows.filter((row) =>
        row.join(" ").toLowerCase().includes(query.toLowerCase()),
      ),
    [config.rows, query],
  );

  useEffect(() => {
    if (openRow === null) return undefined;
    const handleClick = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setOpenRow(null);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [openRow]);

  const openDetails = (row) => {
    setOpenRow(null);
    setViewRow({ columns: config.columns, row });
  };

  return (
    <section className="portal-card">
      <div className="table-tools">
        <label>
          <Search size={17} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={`Search ${config.title.toLowerCase()}...`}
          />
        </label>
        <button className="light-action" type="button">
          <SlidersHorizontal size={16} />
          Filter
        </button>
      </div>
      <div className="portal-table-wrap">
        <table>
          <thead>
            <tr>
              {config.columns.map((column) => (
                <th key={column}>{column}</th>
              ))}
              {!hasActionColumn && <th>Actions</th>}
            </tr>
          </thead>
          <tbody>
            {rows.length ? (
              rows.map((row, rowIndex) => (
                <tr key={rowIndex}>
                  {row.map((value, cellIndex) => (
                    <td key={cellIndex}>
                      {statuses.includes(value) ? (
                        <StatusBadge value={value} />
                      ) : (
                        value
                      )}
                    </td>
                  ))}
                  <td className="row-action-cell">
                    <div className="row-action-wrap" ref={openRow === rowIndex ? menuRef : undefined}>
                      <button
                        className="row-action"
                        type="button"
                        aria-label={`Actions for ${row[0]}`}
                        aria-expanded={openRow === rowIndex}
                        onClick={(event) => {
                          event.stopPropagation();
                          setOpenRow(openRow === rowIndex ? null : rowIndex);
                        }}
                      >
                        <MoreHorizontal size={18} />
                      </button>
                      {openRow === rowIndex && (
                        <div className="row-action-menu" role="menu">
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => openDetails(row)}
                          >
                            View details
                          </button>
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={config.columns.length + (hasActionColumn ? 0 : 1)}>
                  No {config.title.toLowerCase()} found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {viewRow &&
        createPortal(
          <div
            className="row-details-overlay"
            onClick={() => setViewRow(null)}
          >
            <div
              className="row-details-modal"
              role="dialog"
              aria-modal="true"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="row-details-head">
                <strong>Details</strong>
                <button
                  type="button"
                  aria-label="Close"
                  onClick={() => setViewRow(null)}
                >
                  ×
                </button>
              </div>
              <dl className="row-details-list">
                {viewRow.columns.map((column, index) => (
                  <div className="row-details-item" key={column}>
                    <dt>{column}</dt>
                    <dd>{viewRow.row[index] ?? "—"}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>,
          document.body,
        )}
    </section>
  );
}
