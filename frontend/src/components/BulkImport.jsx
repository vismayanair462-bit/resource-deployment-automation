
import { useState } from "react";
import axios from "axios";

const API_URL = "http://127.0.0.1:8000";

function getErrorMessage(err, fallbackMessage) {
  const detail = err.response?.data?.detail;

  if (Array.isArray(detail)) {
    return detail
      .map((item) => {
        const field = item.loc?.slice(1).join(" → ") || "Input";
        return `${field}: ${item.msg}`;
      })
      .join("; ");
  }

  if (typeof detail === "string") {
    return detail;
  }

  if (detail && typeof detail === "object") {
    return detail.message || fallbackMessage;
  }

  return fallbackMessage;
}


function SearchableTable({ records = [], columns }) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const pageSize = 10;

  const filteredRecords = records.filter((record) =>
    Object.values(record).some((value) =>
      String(value ?? "")
        .toLowerCase()
        .includes(search.toLowerCase())
    )
  );

  const totalPages = Math.ceil(filteredRecords.length / pageSize);

  const currentRecords = filteredRecords.slice(
    (page - 1) * pageSize,
    page * pageSize
  );

  return (
    <div>
      <input
        type="text"
        placeholder="Search employee number, name or Apexon ID..."
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
          setPage(1);
        }}
        className="bulk-import-search"
      />

      <div className="bulk-import-table-wrapper">
        <table className="bulk-import-table">
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column.key}>{column.label}</th>
              ))}
            </tr>
          </thead>

          <tbody>
            {currentRecords.length > 0 ? (
              currentRecords.map((record, index) => (
                <tr key={record.employee_number || index}>
                  {columns.map((column) => (
                    <td key={column.key}>
                      {record[column.key] ?? "-"}
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={columns.length}>
                  No matching records found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="bulk-import-pagination">
        <span>
          Showing {filteredRecords.length === 0 ? 0 : (page - 1) * pageSize + 1}
          {" - "}
          {Math.min(page * pageSize, filteredRecords.length)}
          {" of "}
          {filteredRecords.length} records
        </span>

        <div>
          <button
            disabled={page === 1}
            onClick={() => setPage(page - 1)}
          >
            Previous
          </button>

          <span> Page {page} of {Math.max(totalPages, 1)} </span>

          <button
            disabled={page >= totalPages || totalPages === 0}
            onClick={() => setPage(page + 1)}
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}


function SearchableConflictTable({
  records = [],
  selectedConflicts,
  onToggle
}) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const pageSize = 10;

  const filteredRecords = records.filter((record) =>
    Object.values(record).some((value) =>
      String(value ?? "")
        .toLowerCase()
        .includes(search.toLowerCase())
    )
  );

  const totalPages = Math.ceil(filteredRecords.length / pageSize);

  const currentRecords = filteredRecords.slice(
    (page - 1) * pageSize,
    page * pageSize
  );

  return (
    <div>
      <input
        type="text"
        placeholder="Search employee number or name..."
        className="bulk-import-search"
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
          setPage(1);
        }}
      />

      <div className="bulk-import-table-wrapper">
        <table className="bulk-import-table">
          <thead>
            <tr>
              <th>Approve</th>
              <th>Employee Number</th>
              <th>Employee Name</th>
              <th>Existing Apexon ID</th>
              <th>New Apexon ID</th>
            </tr>
          </thead>

          <tbody>
            {currentRecords.length > 0 ? (
              currentRecords.map((item) => (
                <tr key={item.employee_number}>
                  <td>
                    <input
                      type="checkbox"
                      checked={selectedConflicts.includes(
                        item.employee_number
                      )}
                      onChange={() => onToggle(item.employee_number)}
                    />
                  </td>
                  <td>{item.employee_number}</td>
                  <td>{item.employee_name}</td>
                  <td>{item.existing_apexon_emp_id || "-"}</td>
                  <td>{item.uploaded_apexon_emp_id}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan="5">No matching conflicts found.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="bulk-import-pagination">
        <span>
          Showing {filteredRecords.length === 0 ? 0 : (page - 1) * pageSize + 1}
          {" - "}
          {Math.min(page * pageSize, filteredRecords.length)}
          {" of "}
          {filteredRecords.length} records
        </span>

        <div>
          <button
            disabled={page === 1}
            onClick={() => setPage(page - 1)}
          >
            Previous
          </button>

          <span>Page {page} of {Math.max(totalPages, 1)}</span>

          <button
            disabled={page >= totalPages || totalPages === 0}
            onClick={() => setPage(page + 1)}
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}

function BulkImport() {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [selectedConflicts, setSelectedConflicts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [importResult, setImportResult] = useState(null);

  async function handlePreview() {
    if (!file) {
      setError("Please select a Deployment List Excel file.");
      return;
    }

    setLoading(true);
    setError("");
    setMessage("");
    setPreview(null);
    setSelectedConflicts([]);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await axios.post(
        `${API_URL}/employee-mappings/import-preview`,
        formData
      );

      setPreview(response.data);
      setMessage("Preview generated successfully.");
    } catch (err) {
        setError(
            getErrorMessage(err, "Unable to generate import preview.")
        );
        }
  }

  function toggleConflict(employeeNumber) {
    setSelectedConflicts((previous) =>
      previous.includes(employeeNumber)
        ? previous.filter((id) => id !== employeeNumber)
        : [...previous, employeeNumber]
    );
  }

  
function handleConfirmImport() {
  if (!preview) return;

  const newCount = preview.new_mappings?.length || 0;
  const updateCount = (preview.conflicts || []).filter((item) => selectedConflicts.includes(item.employee_number)).length;

  if (newCount === 0 && updateCount === 0) {
    setError("There are no new mappings or approved conflicts to import.");
    return;
  }

  setShowConfirmDialog(true);
}

async function executeConfirmImport() {
  if (!preview) return;

  const approvedConflicts = (preview.conflicts || [])
    .filter((item) =>
      selectedConflicts.includes(item.employee_number)
    )
    .map((item) => ({
      employee_number: item.employee_number,
      employee_name: item.employee_name,
      apexon_emp_id: item.uploaded_apexon_emp_id
    }));

  const payload = {
    new_mappings: preview.new_mappings || [],
    approved_conflicts: approvedConflicts
  };

  setLoading(true);
  setError("");
  setMessage("");
  setShowConfirmDialog(false);

  try {
    const response = await axios.post(
      `${API_URL}/employee-mappings/import-confirm`,
      payload
    );

    setMessage(
      response.data.message || "Mappings imported successfully."
    );

    const summary = response.data.summary || {};

    const skippedCount =
    (preview.already_exists?.length || 0) +
    (preview.invalid_records?.length || 0) +
    Math.max(
        0,
        (preview.conflicts?.length || 0) - approvedConflicts.length
    );

    setImportResult({
    inserted: summary.inserted || 0,
    updated: summary.updated || 0,
    skipped: skippedCount
    });

    setPreview(null);
    setFile(null);
    setSelectedConflicts([]);
  } catch (err) {
  setError(
    getErrorMessage(
      err,
      "Import failed. Please review the records and try again."
    )
  );
}
}


  function renderTable(records, columns) {
    if (!records || records.length === 0) {
      return <p>No records found.</p>;
    }

    return (
      <div className="bulk-import-table-wrapper">
        <table className="bulk-import-table">
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column.key}>{column.label}</th>
              ))}
            </tr>
          </thead>

          <tbody>
            {records.map((record, index) => (
              <tr key={record.employee_number || index}>
                {columns.map((column) => (
                  <td key={column.key}>
                    {record[column.key] ?? "-"}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <div className="bulk-import-page">
      <div className="bulk-import-header">
        <h2>Bulk Import</h2>
      </div>

      <div className="bulk-import-card">
        <h3>Upload Deployment List</h3>

        <input
          type="file"
          accept=".xlsx"
          onChange={(event) => {
            setFile(event.target.files[0] || null);
            setPreview(null);
            setMessage("");
            setError("");
            setImportResult(null);
          }}
        />

        {file && <p>Selected file: {file.name}</p>}

        <button
          onClick={handlePreview}
          disabled={!file || loading}
        >
          {loading ? "Processing..." : "Generate Preview"}
        </button>

        {message && <p className="success-message">{message}</p>}
        {error && <p className="error-message">{String(error)}</p>}
      </div>
      {importResult && (
        <div className="bulk-import-results">
            <h3>Import Completed Successfully</h3>

            <div className="bulk-import-summary">
            <div>
                <strong>{importResult.inserted}</strong>
                <span>New Mappings Inserted</span>
            </div>

            <div>
                <strong>{importResult.updated}</strong>
                <span>Existing Mappings Updated</span>
            </div>

            <div>
                <strong>{importResult.skipped}</strong>
                <span>Records Skipped</span>
            </div>
            </div>
        </div>
        )}

      {preview && (
        <div className="bulk-import-results">
          <h3>Import Preview</h3>

          <div className="bulk-import-summary">
            <div>
              <strong>{preview.summary?.new_mappings ?? preview.new_mappings?.length ?? 0}</strong>
              <span>New mappings</span>
            </div>

            <div>
              <strong>{preview.summary?.already_exists ?? preview.already_exists?.length ?? 0}</strong>
              <span>Already exist</span>
            </div>

            <div>
              <strong>{preview.summary?.conflicts ?? preview.conflicts?.length ?? 0}</strong>
              <span>Conflicts</span>
            </div>

            <div>
              <strong>{preview.summary?.invalid_records ?? preview.invalid_records?.length ?? 0}</strong>
              <span>Invalid records</span>
            </div>
          </div>

          <SearchableTable
                records={preview.new_mappings}
                columns={[
                    { key: "employee_number", label: "Employee Number" },
                    { key: "employee_name", label: "Employee Name" },
                    { key: "apexon_emp_id", label: "Apexon EMP ID" }
                ]}
            />

          <h3>Already Existing Mappings</h3>
         <SearchableTable
                records={preview.already_exists}
                columns={[
                    { key: "employee_number", label: "Employee Number" },
                    { key: "employee_name", label: "Employee Name" },
                    { key: "apexon_emp_id", label: "Apexon EMP ID" }
                ]}
        />

          <h3>Conflicts – Approval Required</h3>

          {(preview.conflicts || []).length === 0 ? (
            <p>No conflicts found.</p>
            ) : (
            <SearchableConflictTable
                records={preview.conflicts}
                selectedConflicts={selectedConflicts}
                onToggle={toggleConflict}
            />
            )}

          <h3>Invalid Records</h3>
          <SearchableTable
                records={preview.invalid_records}
                columns={[
                    { key: "employee_number", label: "Employee Number" },
                    { key: "employee_name", label: "Employee Name" },
                    { key: "reason", label: "Reason" }
                ]}
         />

          <button
            onClick={handleConfirmImport}
            disabled={loading}
          >
            {loading ? "Importing..." : "Confirm Import"}
          </button>

          <p>
            New mappings will be inserted. Only conflicts you select
            will be submitted for approval.
          </p>
        </div>
      )}
        {showConfirmDialog && (
        <div className="import-modal-overlay">
            <div className="import-confirm-modal">

            <div className="import-modal-icon">
                <span>!</span>
            </div>
            <h2>Confirm Employee Mapping Import</h2>
            <p>
                Please review the changes before updating the database.
            </p>
            <div className="import-modal-summary">
                <div>
                <span>New mappings to insert</span>
                <strong>
                    {preview?.new_mappings?.length || 0}
                </strong>
                </div>
                <div>
                <span>Approved conflicts to update</span>
                <strong>
                    {selectedConflicts.length}
                </strong>
                </div>
                <div>
                <span>Already existing mappings</span>
                <strong>
                    {preview?.already_exists?.length || 0}
                </strong>
                </div>
                <div>
                <span>Invalid records (not imported)</span>
                <strong>
                    {preview?.invalid_records?.length || 0}
                </strong>
                </div>
            </div>
            <div className="import-modal-warning">
                Approved conflicts will replace their existing
                Apexon EMP IDs. This action will update the database.
            </div>
            <div className="import-modal-actions">
                <button
                className="cancel-import-btn"
                onClick={() => setShowConfirmDialog(false)}
                disabled={loading}
                >
                Go Back
                </button>
                <button
                className="confirm-import-btn"
                onClick={executeConfirmImport}
                disabled={loading}
                >
                {loading ? "Importing..." : "Yes, Confirm Import"}
                </button>
            </div>
            </div>
        </div>
        )}
    </div>
  );
}

export default BulkImport;
