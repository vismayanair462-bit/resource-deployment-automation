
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

  useEffect(() => {
    fetchHistory();
    fetchPreferences();
  }, []);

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

      {history.length === 0 ? (
        <p>No processing records found.</p>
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
              {history.map((record) => (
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
        </div>
      )}
    </div>
  );
}

export default ProcessingHistory;
