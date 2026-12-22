
import { useEffect, useState } from "react";
import { Info } from "lucide-react";
import {
  getProcessingHistory,
  getApplicationPreferences,
} from "../services/api";
import { formatProcessingError } from "../utils/formatProcessingError";
import { formatDate } from "../utils/formatDate";

function ProcessingHistory() {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dateFormat, setDateFormat] = useState("DD-MM-YYYY");
  const [recordsPerPage, setRecordsPerPage] = useState(10);
  const [statusFilter, setStatusFilter] = useState("All");
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    fetchHistory();
    fetchPreferences();
  }, []);

  // Reset to page 1 whenever the status filter or the records-per-page
  // preference changes, so the user never lands on a stale/out-of-range page.
  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter, recordsPerPage]);

  async function fetchHistory() {
    try {
      const response = await getProcessingHistory();
      setHistory(response.data);
    } catch (err) {
      setError("Unable to fetch processing history.");
    } finally {
      setLoading(false);
    }
  }

  async function fetchPreferences() {
    try {
      const response = await getApplicationPreferences();
      setDateFormat(response.data.date_format || "DD-MM-YYYY");
      setRecordsPerPage(Number(response.data.records_per_page) || 10);
    } catch (err) {
      console.error("Unable to fetch date format preference:", err);
    }
  }

  if (loading) return <p>Loading processing history...</p>;

  if (error) return <p>{error}</p>;

  const totalRuns = history.length;

  const totalRecords = history.reduce(
    (sum, record) => sum + (record.final_records || 0),
    0
  );

  const successfulRuns = history.filter(
    (record) => record.status === "Success"
  ).length;

  const failedRuns = history.filter(
    (record) => record.status === "Failed"
  ).length;

  // Apply the status filter before pagination. "status" comes straight from
  // the API response, which maps the backend's processing_status column to
  // exactly two literal values: "Success" and "Failed".
  const filteredHistory =
    statusFilter === "All"
      ? history
      : history.filter((record) => record.status === statusFilter);

  const totalPages = Math.max(
    Math.ceil(filteredHistory.length / recordsPerPage),
    1
  );
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const startIndex = (safeCurrentPage - 1) * recordsPerPage;
  const paginatedHistory = filteredHistory.slice(
    startIndex,
    startIndex + recordsPerPage
  );

  return (
    <div className="processing-history">
      <div className="page-heading-with-info">
        <h2>Processing History</h2>

        <div className="page-info-tooltip">
          <Info size={15} strokeWidth={2} />

          <span className="page-info-tooltip-text" role="tooltip">
            View previous processing runs, including record counts,
            reporting months, completion status, and error details.
          </span>
        </div>
      </div>

      <div className="history-summary-cards">
        <div className="history-summary-card">
          <h4>Total Runs</h4>
          <h2>{totalRuns}</h2>
          <p>Processing attempts</p>
        </div>

        <div className="history-summary-card">
          <h4>Total Records</h4>
          <h2>{totalRecords}</h2>
          <p>Across all runs</p>
        </div>

        <div className="history-summary-card">
          <h4>Successful Runs</h4>
          <h2>{successfulRuns}</h2>
          <p>Completed successfully</p>
        </div>

        <div className="history-summary-card">
          <h4>Failed Runs</h4>
          <h2>{failedRuns}</h2>
          <p>Processing failures</p>
        </div>
      </div>

      <div>
        <label htmlFor="history-status-filter-select">Status</label>
        <select
          id="history-status-filter-select"
          className="bulk-import-search"
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
        >
          <option value="All">All</option>
          <option value="Success">Success</option>
          <option value="Failed">Failed</option>
        </select>
      </div>

      {history.length === 0 ? (
        <p>No processing records found.</p>
      ) : filteredHistory.length === 0 ? (
        <p>No processing records match the selected status filter.</p>
      ) : (
        <div className="history-table-container">
          <table className="history-table">
            <thead>
              <tr>
                <th>File Name</th>
                <th>Reporting Month</th>
                <th>Processed Date</th>
                <th>Created By</th>
                <th>Original Records</th>
                <th>Filtered Records</th>
                <th>Final Records</th>
                <th>Active</th>
                <th>Inactive</th>
                <th>Status</th>
                <th>Error Details</th>
              </tr>
            </thead>

            <tbody>
              {paginatedHistory.map((record) => (
                <tr key={record.id}>
                  <td>{record.filename}</td>
                  <td>{record.reporting_month}</td>
                  <td>{formatDate(record.processed_at, dateFormat)}</td>
                  <td>{record.created_by || "Unknown"}</td>
                  <td>{record.original_records}</td>
                  <td>{record.filtered_records}</td>
                  <td>{record.final_records}</td>
                  <td>{record.active_records}</td>
                  <td>{record.inactive_records}</td>

                  <td className="status-cell">
                    <span
                      className={`status-badge ${
                        record.status === "Success"
                          ? "status-success"
                          : "status-failed"
                      }`}
                    >
                      {record.status}
                    </span>
                  </td>

                  <td className="error-details">
                    {record.error_message
                      ? formatProcessingError(record.error_message)
                      : "-"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="bulk-import-pagination">
            <span>
              Showing{" "}
              {filteredHistory.length === 0 ? 0 : startIndex + 1}
              {" - "}
              {Math.min(startIndex + recordsPerPage, filteredHistory.length)}
              {" of "}
              {filteredHistory.length} records
            </span>

            <div>
              <button
                disabled={safeCurrentPage === 1}
                onClick={() => setCurrentPage(safeCurrentPage - 1)}
              >
                Previous
              </button>
              <span>
                {" "}
                Page {safeCurrentPage} of {totalPages}{" "}
              </span>
              <button
                disabled={safeCurrentPage >= totalPages}
                onClick={() => setCurrentPage(safeCurrentPage + 1)}
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default ProcessingHistory;
