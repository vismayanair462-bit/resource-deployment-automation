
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

  useEffect(() => {
    fetchEmailLogs();
    fetchPreferences();
  }, []);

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

      {emails.length === 0 ? (
        <p>No email records found.</p>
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
              {emails.map((email) => (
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
        </div>
      )}
    </div>
  );
}

export default EmailLogs;
