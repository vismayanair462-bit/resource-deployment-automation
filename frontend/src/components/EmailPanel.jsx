
import { useEffect, useState } from "react";
import { Paperclip, Send, FileSpreadsheet } from "lucide-react";
import API, { getEmailConfiguration } from "../services/api";
import { useAuth } from "../context/AuthContext";


const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeEmailList(value) {
  return [...new Set(
    String(value || "")
      .split(/[;,\n]+/)
      .map((email) => email.trim())
      .filter(Boolean)
  )];
}

function EmailChipInput({ value, onChange, placeholder, id }) {
  const [draft, setDraft] = useState("");
  const emails = normalizeEmailList(value);

  function addDraft() {
    const candidates = draft.split(/[;,\n]+/).map((email) => email.trim()).filter(Boolean);
    if (!candidates.length) return;

    const invalid = candidates.find((email) => !EMAIL_PATTERN.test(email));
    if (invalid) {
      window.alert(`\"${invalid}\" is not a valid email address.`);
      return;
    }

    onChange([...new Set([...emails, ...candidates])].join(", "));
    setDraft("");
  }

  function removeEmail(emailToRemove) {
    onChange(emails.filter((email) => email !== emailToRemove).join(", "));
  }

  function handleKeyDown(event) {
    if (event.key === "Enter" || event.key === "," || event.key === ";") {
      event.preventDefault();
      addDraft();
    } else if (event.key === "Backspace" && !draft && emails.length) {
      removeEmail(emails[emails.length - 1]);
    }
  }

  function handlePaste(event) {
    const pasted = event.clipboardData.getData("text");
    if (/[;,\n]/.test(pasted)) {
      event.preventDefault();
      const candidates = pasted.split(/[;,\n]+/).map((email) => email.trim()).filter(Boolean);
      const invalid = candidates.find((email) => !EMAIL_PATTERN.test(email));
      if (invalid) {
        window.alert(`\"${invalid}\" is not a valid email address.`);
        return;
      }
      onChange([...new Set([...emails, ...candidates])].join(", "));
    }
  }

  return (
    <div className="email-chip-input" onClick={() => document.getElementById(`${id}-draft`)?.focus()}>
      {emails.map((email) => (
        <span className="email-chip" key={email}>
          {email}
          <button type="button" aria-label={`Remove ${email}`} onClick={(event) => { event.stopPropagation(); removeEmail(email); }}>×</button>
        </span>
      ))}
      <input
        id={`${id}-draft`}
        type="text"
        value={draft}
        placeholder={emails.length ? "Add another email..." : placeholder}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={handleKeyDown}
        onPaste={handlePaste}
        onBlur={addDraft}
        aria-label={placeholder}
      />
    </div>
  );
}

function EmailPanel({
  generatedFile,
  results,
  onSendStart,
  onEmailSent
}) {
  const [to, setTo] = useState("");
  const [cc, setCc] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState(
    `Hi Team,

Please find attached the Resource Deployment List.

Please review the attached file and let us know if any corrections are required.

Regards,
Resource Deployment Team`
  );

  const [isSending, setIsSending] = useState(false);
  const [sendStatus, setSendStatus] = useState("");
  const [configLoading, setConfigLoading] = useState(true);
  const reportingMonth = results?.reportingMonth;
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  // Load saved email configuration
  useEffect(() => {
  async function loadEmailConfiguration() {
    if (!isAdmin) {
      setConfigLoading(false);
      return;
    }

    try {
      setConfigLoading(true);

      const response = await getEmailConfiguration();
      const config = response.data;

      setTo(normalizeEmailList(config.default_to || "").join(", "));
      setCc(normalizeEmailList(config.default_cc || "").join(", "));
      setSubject(config.default_subject || "");

      if (config.default_body) {
        setBody(config.default_body);
      }
    } catch (error) {
      console.error(
        "Unable to load email configuration:",
        error
      );
    } finally {
      setConfigLoading(false);
    }
  }

  loadEmailConfiguration();
}, [isAdmin]);

  // Use reporting month if no default subject is configured
  const emailSubject =
    subject || `Resource Deployment List - ${reportingMonth || ""}`;

  // Send email
  async function handleSendEmail() {
    const toRecipients = normalizeEmailList(to);
    const ccRecipients = normalizeEmailList(cc);
    const invalidRecipient = [...toRecipients, ...ccRecipients].find(
      (email) => !EMAIL_PATTERN.test(email)
    );

    if (!toRecipients.length || !results?.fileId) {
      setSendStatus(
        "Please add at least one valid To recipient and generate the Excel file."
      );
      return;
    }

    if (invalidRecipient) {
      setSendStatus(`Invalid email address: ${invalidRecipient}`);
      return;
    }

    try {
      setIsSending(true);
      setSendStatus("");

      onSendStart?.();

      const response = await API.post("/send-email", {
        to: toRecipients.join(", "),
        cc: ccRecipients.length ? ccRecipients.join(", ") : null,
        subject: emailSubject,
        body: body,
        file_id: results.fileId
      });

      setSendStatus(response.data.message);
      onEmailSent?.();

    } catch (error) {
      console.error("Email sending failed:", error);

      setSendStatus(
        error.response?.data?.detail ||
        "Unable to send email. Please try again."
      );
    } finally {
      setIsSending(false);
    }
  }

  return (
    <section className="dashboard-card">
      <div className="card-heading">
        <span className="step-number">3</span>
        <h2>Email & Send</h2>
      </div>

      <div className="email-form">

        {configLoading && (
          <p className="email-status">
            Loading saved email configuration...
          </p>
        )}

        <label>To</label>
        <EmailChipInput
          id="dashboard-to"
          value={to}
          onChange={setTo}
          placeholder="Enter recipient email and press Enter"
        />

        <label>CC</label>
        <EmailChipInput
          id="dashboard-cc"
          value={cc}
          onChange={setCc}
          placeholder="Enter CC email and press Enter"
        />

        <label>Subject</label>
        <input
          type="text"
          value={emailSubject}
          onChange={(e) => setSubject(e.target.value)}
        />

        <label>Email Body</label>
        <textarea
          rows="8"
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />

        {/* Attachment information */}
        <div className="attachment">
          {generatedFile ? (
            <>
              <FileSpreadsheet size={18} color="#159653" />
              <span>
                Deployment List - {reportingMonth}.xlsx
              </span>
            </>
          ) : (
            <>
              <Paperclip size={18} />
              <span>
                Generate Deployment List to attach file
              </span>
            </>
          )}
        </div>

        {/* Send email */}
        <button
          className="primary-button"
          disabled={
            !generatedFile ||
            !results?.fileId ||
            !normalizeEmailList(to).length ||
            isSending ||
            configLoading
          }
          type="button"
          onClick={handleSendEmail}
        >
          <Send size={17} />
          {isSending ? "Sending..." : "Send Email"}
        </button>

        {sendStatus && (
          <p className="email-status">
            {sendStatus}
          </p>
        )}

      </div>
    </section>
  );
}

export default EmailPanel;
