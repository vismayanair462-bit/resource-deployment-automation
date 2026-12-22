
import { useEffect, useState } from "react";
import { Info } from "lucide-react";
import {
  getEmailLogs,
  getApplicationPreferences,
} from "../services/api";
import { formatDate } from "../utils/formatDate";

function EmailLogs() {
  const [emails, setEmails] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dateFormat, setDateFormat] = useState("DD-MM-YYYY");
  const [recordsPerPage, setRecordsPerPage] = useState(10);
  const [statusFilter, setStatusFilter] = useState("All");
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    fetchEmailLogs();
    fetchPreferences();
  }, []);

  // Reset to page 1 whenever the status filter or the records-per-page
  // preference changes, so the user never lands on a stale/out-of-range page.
  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter, recordsPerPage]);

  async function fetchEmailLogs() {
    try {
      const response = await getEmailLogs();
      setEmails(response.data);
    } catch (err) {
      setError("Unable to fetch email logs.");
    } finally {
      setLoading(false);
    }
  }

  async function fetchPreferences() {
    try {
      const response = await getApplicationPreferences();

      setDateFormat(
        response.data.date_format || "DD-MM-YYYY"
      );
      setRecordsPerPage(Number(response.data.records_per_page) || 10);
    } catch (err) {
      console.error("Unable to fetch date format preference:", err);
    }
  }

  if (loading) return <p>Loading email logs...</p>;

  if (error) return <p>{error}</p>;

  const totalEmails = emails.length;

  const sentEmails = emails.filter(
    (email) => email.status === "Sent"
  ).length;

  const failedEmails = emails.filter(
    (email) => email.status === "Failed"
  ).length;

  // Apply the status filter before pagination. "status" comes straight from
  // the API response, which exposes the backend's EmailLog.status column
  // verbatim — verified against its only two write sites (main.py) to be
  // exactly "Sent" or "Failed", nothing else.
  const filteredEmails =
    statusFilter === "All"
      ? emails
      : emails.filter((email) => email.status === statusFilter);

  const totalPages = Math.max(
    Math.ceil(filteredEmails.length / recordsPerPage),
    1
  );
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const startIndex = (safeCurrentPage - 1) * recordsPerPage;
  const paginatedEmails = filteredEmails.slice(
    startIndex,
    startIndex + recordsPerPage
  );

  return (
    <div className="email-logs">

      <div className="page-heading-with-info">
        <h2>Email Logs</h2>

        <div className="page-info-tooltip">
          <Info size={15} strokeWidth={2} />

          <span className="page-info-tooltip-text" role="tooltip">
            View all email attempts, including recipients, attachments,
            sent dates, delivery status, and failure details.
          </span>
        </div>
      </div>

      <div className="email-summary-cards">

        <div className="email-summary-card">
          <h4>Total Emails</h4>
          <h2>{totalEmails}</h2>
          <p>All email attempts</p>
        </div>

        <div className="email-summary-card">
          <h4>Successfully Sent</h4>
          <h2>{sentEmails}</h2>
          <p>Emails sent successfully</p>
        </div>

        <div className="email-summary-card">
          <h4>Failed Emails</h4>
          <h2>{failedEmails}</h2>
          <p>Emails that failed</p>
        </div>

      </div>

      <div>
        <label htmlFor="email-status-filter-select">Status</label>
        <select
          id="email-status-filter-select"
          className="bulk-import-search"
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
        >
          <option value="All">All</option>
          <option value="Sent">Sent</option>
          <option value="Failed">Failed</option>
        </select>
      </div>

      {emails.length === 0 ? (
        <p>No email records found.</p>
      ) : filteredEmails.length === 0 ? (
        <p>No email records match the selected status filter.</p>
      ) : (
        <div className="email-table-container">
          <table className="email-table">
            <thead>
              <tr>
                <th>Recipient</th>
                <th>CC</th>
                <th>Subject</th>
                <th>Attachment</th>
                <th>Sent Date</th>
                <th>Sent By</th>
                <th>Status</th>
                <th>Message ID</th>
                <th>Error Details</th>
              </tr>
            </thead>

            <tbody>
              {paginatedEmails.map((email) => (
                <tr key={email.id}>
                  <td>{email.recipient}</td>
                  <td>{email.cc || "-"}</td>
                  <td>{email.subject}</td>
                  <td>{email.attachment_filename || "-"}</td>
                  <td>{formatDate(email.sent_at, dateFormat)}</td>
                  <td>{email.sent_by || "Unknown"}</td>

                  <td>
                    <span
                      className={`email-status-badge ${
                        email.status === "Sent" ? "sent" : "failed"
                      }`}
                    >
                      {email.status}
                    </span>
                  </td>

                  <td>{email.gmail_message_id || "-"}</td>

                  <td>
                    {email.status === "Failed"
                      ? email.error_message || "Unknown error"
                      : "-"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="bulk-import-pagination">
            <span>
              Showing{" "}
              {filteredEmails.length === 0 ? 0 : startIndex + 1}
              {" - "}
              {Math.min(startIndex + recordsPerPage, filteredEmails.length)}
              {" of "}
              {filteredEmails.length} records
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

export default EmailLogs;
