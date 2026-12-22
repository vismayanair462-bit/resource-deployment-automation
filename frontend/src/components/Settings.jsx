
import { useEffect, useState } from "react";
import { Info } from "lucide-react";
import {
  getEmployeeMappings,
  updateEmployeeMapping,
  deleteEmployeeMapping,
  getEmailConfiguration,
  saveEmailConfiguration,
  getApplicationPreferences,
  saveApplicationPreferences
} from "../services/api";

function Settings() {
  // Employee mapping states
  const [mappings, setMappings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editingMapping, setEditingMapping] = useState(null);
  const [saving, setSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  // Email configuration states
  const [emailConfig, setEmailConfig] = useState({
    default_to: "",
    default_cc: "",
    default_subject: "",
    default_body: ""
  });

  const [emailLoading, setEmailLoading] = useState(true);
  const [emailSaving, setEmailSaving] = useState(false);
  const [emailError, setEmailError] = useState("");
  const [emailSuccess, setEmailSuccess] = useState("");

  // Application preferences
  const [preferences, setPreferences] = useState({
    date_format: "DD-MM-YYYY",
    records_per_page: 10,
    confirm_before_delete: "true"
  });

  const [preferencesLoading, setPreferencesLoading] = useState(true);
  const [preferencesSaving, setPreferencesSaving] = useState(false);
  const [preferencesError, setPreferencesError] = useState("");
  const [preferencesSuccess, setPreferencesSuccess] = useState("");

  useEffect(() => {
    fetchMappings();
    fetchEmailConfiguration();
    fetchApplicationPreferences();
  }, []);

  // EMPLOYEE MAPPING FUNCTIONS

  async function fetchMappings() {
    try {
      setLoading(true);
      setError("");

      const response = await getEmployeeMappings();
      setMappings(response.data);
    } catch (err) {
      console.error("Error loading employee mappings:", err);
      setError("Unable to load employee mappings.");
    } finally {
      setLoading(false);
    }
  }

  function handleEdit(mapping) {
    setEditingMapping({ ...mapping });
    setError("");
  }

  function handleInputChange(event) {
    const { name, value } = event.target;

    setEditingMapping((previous) => ({
      ...previous,
      [name]: value
    }));
  }

  async function handleUpdate(event) {
    event.preventDefault();

    try {
      setSaving(true);
      setError("");

      await updateEmployeeMapping(editingMapping.id, {
        employee_number: editingMapping.employee_number.trim(),
        employee_name: editingMapping.employee_name.trim(),
        apexon_emp_id: editingMapping.apexon_emp_id.trim()
      });

      setEditingMapping(null);
      await fetchMappings();
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        "Unable to update employee mapping."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(mapping) {
    if (preferences.confirm_before_delete === "true") {
      const confirmed = window.confirm(
        `Are you sure you want to delete the mapping for ${mapping.employee_name}?`
      );

      if (!confirmed) return;
    }

    try {
      setError("");

      await deleteEmployeeMapping(mapping.id);

      setMappings((previous) =>
        previous.filter((item) => item.id !== mapping.id)
      );

      if (editingMapping?.id === mapping.id) {
        setEditingMapping(null);
      }
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        "Unable to delete employee mapping."
      );
    }
  }

  // EMAIL CONFIGURATION FUNCTIONS

  async function fetchEmailConfiguration() {
    try {
      setEmailLoading(true);
      setEmailError("");

      const response = await getEmailConfiguration();

      setEmailConfig({
        default_to: response.data.default_to || "",
        default_cc: response.data.default_cc || "",
        default_subject: response.data.default_subject || "",
        default_body: response.data.default_body || ""
      });
    } catch (err) {
      console.error("Error loading email configuration:", err);

      setEmailError(
        err.response?.data?.detail ||
        "Unable to load email configuration."
      );
    } finally {
      setEmailLoading(false);
    }
  }

  function handleEmailInputChange(event) {
    const { name, value } = event.target;

    setEmailConfig((previous) => ({
      ...previous,
      [name]: value
    }));

    setEmailSuccess("");
    setEmailError("");
  }

  async function handleSaveEmailConfiguration(event) {
    event.preventDefault();

    try {
      setEmailSaving(true);
      setEmailError("");
      setEmailSuccess("");

      const response = await saveEmailConfiguration(emailConfig);

      setEmailConfig({
        default_to: response.data.default_to || "",
        default_cc: response.data.default_cc || "",
        default_subject: response.data.default_subject || "",
        default_body: response.data.default_body || ""
      });

      setEmailSuccess("Email configuration saved successfully.");
    } catch (err) {
      console.error("Error saving email configuration:", err);

      setEmailError(
        err.response?.data?.detail ||
        "Unable to save email configuration."
      );
    } finally {
      setEmailSaving(false);
    }
  }

  // APPLICATION PREFERENCES FUNCTIONS

  async function fetchApplicationPreferences() {
    try {
      setPreferencesLoading(true);

      const response = await getApplicationPreferences();

      setPreferences({
        date_format: response.data.date_format || "DD-MM-YYYY",
        records_per_page: response.data.records_per_page || 10,
        confirm_before_delete:
          response.data.confirm_before_delete || "true"
      });
    } catch (err) {
      console.error("Error loading application preferences:", err);
      setPreferencesError("Unable to load application preferences.");
    } finally {
      setPreferencesLoading(false);
    }
  }

  function handlePreferenceChange(event) {
    const { name, value } = event.target;

    if (name === "records_per_page") {
      setCurrentPage(1);
    }

    setPreferences((previous) => ({
      ...previous,
      [name]: value
    }));

    setPreferencesSuccess("");
    setPreferencesError("");
  }

  async function handleSavePreferences(event) {
    event.preventDefault();

    try {
      setPreferencesSaving(true);
      setPreferencesError("");
      setPreferencesSuccess("");

      const payload = {
        ...preferences,
        records_per_page: Number(preferences.records_per_page)
      };

      const response = await saveApplicationPreferences(payload);

      setPreferences(response.data.preferences);

      setPreferencesSuccess(
        "Application preferences saved successfully."
      );
    } catch (err) {
      console.error("Error saving application preferences:", err);

      setPreferencesError(
        err.response?.data?.detail ||
        "Unable to save application preferences."
      );
    } finally {
      setPreferencesSaving(false);
    }
  }

  // SEARCH AND PAGINATION

  const filteredMappings = mappings.filter((mapping) =>
    [
      mapping.employee_number,
      mapping.employee_name,
      mapping.apexon_emp_id
    ]
      .join(" ")
      .toLowerCase()
      .includes(searchTerm.trim().toLowerCase())
  );

  const recordsPerPage = Number(preferences.records_per_page);
  const totalPages = Math.ceil(filteredMappings.length / recordsPerPage);

  const startIndex = (currentPage - 1) * recordsPerPage;

  const paginatedMappings = filteredMappings.slice(
    startIndex,
    startIndex + recordsPerPage
  );

  // UI

  return (
    <div className="settings-page">

      <div className="page-heading">
        <div className="page-title-with-info">
          <h2>Settings</h2>

          <div className="page-info-tooltip">
            <Info size={15} strokeWidth={2} />

            <span className="page-info-tooltip-text">
              Manage default email settings, employee mappings,
              and application preferences such as date format
              and records per page.
            </span>
          </div>
        </div>
      </div>

      {/* EMAIL CONFIGURATION */}

      <div className="settings-section">
        <h3>Email Configuration</h3>

        <p>
          Configure default recipients and email content
          for deployment emails.
        </p>

        {emailLoading ? (
          <p>Loading email configuration...</p>
        ) : (
          <form
            className="email-configuration-form"
            onSubmit={handleSaveEmailConfiguration}
          >
            <div className="email-config-field">
              <label htmlFor="default_to">Default To</label>

              <input
                id="default_to"
                type="email"
                name="default_to"
                value={emailConfig.default_to}
                onChange={handleEmailInputChange}
                placeholder="Enter default recipient email"
              />
            </div>

            <div className="email-config-field">
              <label htmlFor="default_cc">Default CC</label>

              <input
                id="default_cc"
                type="text"
                name="default_cc"
                value={emailConfig.default_cc}
                onChange={handleEmailInputChange}
                placeholder="Enter CC email addresses"
              />
            </div>

            <div className="email-config-field">
              <label htmlFor="default_subject">Default Subject</label>

              <input
                id="default_subject"
                type="text"
                name="default_subject"
                value={emailConfig.default_subject}
                onChange={handleEmailInputChange}
                placeholder="Enter default email subject"
              />
            </div>

            <div className="email-config-field">
              <label htmlFor="default_body">Default Email Body</label>

              <textarea
                id="default_body"
                name="default_body"
                value={emailConfig.default_body}
                onChange={handleEmailInputChange}
                placeholder="Enter default email message"
                rows={7}
              />
            </div>

            {emailError && (
              <p className="error-message">{emailError}</p>
            )}

            {emailSuccess && (
              <p className="success-message">{emailSuccess}</p>
            )}

            <button type="submit" disabled={emailSaving}>
              {emailSaving ? "Saving..." : "Save Email Configuration"}
            </button>
          </form>
        )}
      </div>

      {/* EMPLOYEE MAPPING */}

      <div className="settings-section">
        <h3>Employee Mapping</h3>

        <p>View and manage saved employee ID mappings.</p>

        {error && (
          <p className="error-message">{error}</p>
        )}

        {loading ? (
          <p>Loading employee mappings...</p>
        ) : (
          <>
            <div className="mapping-search">
              <input
                type="text"
                placeholder="Search by employee number, name or Apexon ID..."
                value={searchTerm}
                onChange={(event) => {
                  setSearchTerm(event.target.value);
                  setCurrentPage(1);
                }}
              />
            </div>

            <p>
              Showing {paginatedMappings.length} of{" "}
              {filteredMappings.length} matching mappings
            </p>

            <div className="mapping-table-container">
              <table className="mapping-table">
                <thead>
                  <tr>
                    <th>Employee Number</th>
                    <th>Employee Name</th>
                    <th>Apexon EMP ID</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredMappings.length > 0 ? (
                    paginatedMappings.map((mapping) => (
                      <tr key={mapping.id}>
                        <td>{mapping.employee_number}</td>
                        <td>{mapping.employee_name}</td>
                        <td>{mapping.apexon_emp_id}</td>

                        <td>
                          <button
                            type="button"
                            onClick={() => handleEdit(mapping)}
                          >
                            Edit
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDelete(mapping)}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="4">
                        No matching employee mappings found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="pagination-controls">
              <button
                type="button"
                onClick={() => setCurrentPage((previous) => previous - 1)}
                disabled={currentPage === 1}
              >
                Previous
              </button>

              <span>
                Page {currentPage} of {totalPages || 1}
              </span>

              <button
                type="button"
                onClick={() => setCurrentPage((previous) => previous + 1)}
                disabled={currentPage >= totalPages}
              >
                Next
              </button>
            </div>
          </>
        )}
      </div>

      {/* EDIT EMPLOYEE MAPPING */}

      {editingMapping && (
        <div className="settings-section">
          <h3>Edit Employee Mapping</h3>

          <form onSubmit={handleUpdate}>
            <div>
              <label>Employee Number</label>

              <input
                type="text"
                name="employee_number"
                value={editingMapping.employee_number}
                onChange={handleInputChange}
                required
              />
            </div>

            <div>
              <label>Employee Name</label>

              <input
                type="text"
                name="employee_name"
                value={editingMapping.employee_name}
                onChange={handleInputChange}
                required
              />
            </div>

            <div>
              <label>Apexon EMP ID</label>

              <input
                type="text"
                name="apexon_emp_id"
                value={editingMapping.apexon_emp_id}
                onChange={handleInputChange}
                required
              />
            </div>

            <button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save Changes"}
            </button>

            <button
              type="button"
              onClick={() => setEditingMapping(null)}
              disabled={saving}
            >
              Cancel
            </button>
          </form>
        </div>
      )}

      {/* APPLICATION PREFERENCES */}

      <div className="settings-section application-preferences-section">
        <h3>Application Preferences</h3>

        <p>
          Customize how the application displays and manages information.
        </p>

        {preferencesLoading ? (
          <p>Loading application preferences...</p>
        ) : (
          <form
            className="application-preferences-form"
            onSubmit={handleSavePreferences}
          >
            <div className="email-config-field">
              <label htmlFor="date_format">Date Format</label>

              <select
                id="date_format"
                name="date_format"
                value={preferences.date_format}
                onChange={handlePreferenceChange}
              >
                <option value="DD-MM-YYYY">DD-MM-YYYY</option>
                <option value="MM-DD-YYYY">MM-DD-YYYY</option>
                <option value="YYYY-MM-DD">YYYY-MM-DD</option>
              </select>
            </div>

            <div className="email-config-field">
              <label htmlFor="records_per_page">
                Records Per Page
              </label>

              <select
                id="records_per_page"
                name="records_per_page"
                value={preferences.records_per_page}
                onChange={handlePreferenceChange}
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </div>

            <div className="email-config-field">
              <label htmlFor="confirm_before_delete">
                Confirm Before Deleting
              </label>

              <select
                id="confirm_before_delete"
                name="confirm_before_delete"
                value={preferences.confirm_before_delete}
                onChange={handlePreferenceChange}
              >
                <option value="true">Yes</option>
                <option value="false">No</option>
              </select>
            </div>

            {preferencesError && (
              <p className="error-message">{preferencesError}</p>
            )}

            {preferencesSuccess && (
              <p className="success-message">{preferencesSuccess}</p>
            )}

            <button type="submit" disabled={preferencesSaving}>
              {preferencesSaving ? "Saving..." : "Save Preferences"}
            </button>
          </form>
        )}
      </div>

    </div>
  );
}

export default Settings;