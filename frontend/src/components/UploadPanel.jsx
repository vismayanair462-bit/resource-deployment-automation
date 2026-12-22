
import { useState } from "react";
import { Upload, FileSpreadsheet, CheckCircle, X, Save } from "lucide-react";
import API from "../services/api";
import { useAuth } from "../context/AuthContext";

function UploadPanel({ onProcessed, onProcessingStart }) {
  // Resource Master states
  const [selectedFile, setSelectedFile] = useState(null);
  const [error, setError] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [processingError, setProcessingError] = useState("");
  const [unmappedEmployees, setUnmappedEmployees] = useState([]);
  const [apexonIds, setApexonIds] = useState({});
  const [unmappedLocations, setUnmappedLocations] = useState([]);

  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  // -----------------------------------------
  // RESOURCE MASTER UPLOAD
  // -----------------------------------------

  function validateFile(file) {
    setError("");
    setProcessingError("");
    setUnmappedEmployees([]);
    setApexonIds({});
    setUnmappedLocations([]);

    if (!file.name.toLowerCase().endsWith(".xlsx")) {
      setError("Please upload an .xlsx file.");
      setSelectedFile(null);
      return;
    }

    setSelectedFile(file);
  }

  function handleFileChange(event) {
    const file = event.target.files[0];
    if (file) validateFile(file);
  }

  function handleDrop(event) {
    event.preventDefault();
    const file = event.dataTransfer.files[0];
    if (file) validateFile(file);
  }

  function handleDragOver(event) {
    event.preventDefault();
  }

  function removeFile() {
    setSelectedFile(null);
    setError("");
    setProcessingError("");
    setUnmappedEmployees([]);
    setApexonIds({});
    setUnmappedLocations([]);
  }

  function handleApexonIdChange(employeeNumber, value) {
    setApexonIds((previous) => ({
      ...previous,
      [employeeNumber]: value,
    }));
  }

  async function processResourceMaster(file) {
    const formData = new FormData();
    formData.append("file", file);

    const response = await API.post(
      "/upload-resource-master",
      formData,
      { responseType: "blob" }
    );

    const stats = {
      reportingMonth: response.headers["x-reporting-month"],
      originalRecords: Number(response.headers["x-original-records"]),
      filteredRecords: Number(response.headers["x-filtered-records"]),
      finalRecords: Number(response.headers["x-final-records"]),
      activeRecords: Number(response.headers["x-active-records"]),
      inactiveRecords: Number(response.headers["x-inactive-records"]),
      fileId: response.headers["x-generated-file-id"],
    };

    setUnmappedEmployees([]);
    setApexonIds({});
    setUnmappedLocations([]);
    setProcessingError("");

    onProcessed(stats, response.data);
    alert("Resource Master processed successfully!");
  }

  async function handleProcess() {
    if (!selectedFile) return;

    setIsProcessing(true);
    setProcessingError("");
    setUnmappedEmployees([]);
    setApexonIds({});
    setUnmappedLocations([]);

    onProcessingStart?.();

    try {
      await processResourceMaster(selectedFile);
    } catch (error) {
      await handleProcessingError(error);
    } finally {
      setIsProcessing(false);
    }
  }

  async function handleProcessingError(error, extraNote = "") {
    console.error("Processing failed:", error);

    const responseData = error.response?.data;
    const appendNote = (message) =>
      extraNote ? `${message} ${extraNote}` : message;

    if (responseData instanceof Blob) {
      try {
        const errorText = await responseData.text();
        const errorData = JSON.parse(errorText);
        const detail = errorData.detail;

        if (detail?.unmatched_employee_ids) {
          setUnmappedEmployees(detail.unmatched_employee_ids);
          setUnmappedLocations(detail.unmapped_locations || []);
          setProcessingError(appendNote(detail.message || ""));
        } else {
          setProcessingError(
            appendNote(
              detail?.message ||
                "Unable to process the Resource Master file."
            )
          );
        }
      } catch {
        setProcessingError(appendNote("Unable to read the processing error."));
      }
    } else {
      setProcessingError(
        appendNote(
          responseData?.detail ||
            error.message ||
            "Unable to process the Resource Master file."
        )
      );
    }
  }

  async function handleSaveMappings() {
    if (!selectedFile || unmappedEmployees.length === 0) return;

    const missingIds = unmappedEmployees.filter((employee) => {
      const employeeNumber = String(
        employee["Employee Number"]
      ).trim();

      return !apexonIds[employeeNumber]?.trim();
    });

    if (missingIds.length > 0) {
      setProcessingError(
        "Please enter an Apexon EMP ID for every unmapped employee."
      );
      return;
    }

    const enteredIds = unmappedEmployees.map((employee) =>
      apexonIds[
        String(employee["Employee Number"]).trim()
      ].trim()
    );

    if (new Set(enteredIds).size !== enteredIds.length) {
      setProcessingError(
        "Duplicate Apexon EMP IDs were entered. Each employee must have a unique ID."
      );
      return;
    }

    setIsSaving(true);
    setProcessingError("");

    // Track which employees still need saving. If a save fails partway
    // through the loop, only the ones still in this list are kept in the
    // UI for retry - an already-saved employee is never resubmitted (which
    // would otherwise fail with "This employee number is already mapped.").
    const remainingEmployees = [...unmappedEmployees];
    const totalToSave = unmappedEmployees.length;

    try {
      for (const employee of unmappedEmployees) {
        const employeeNumber = String(
          employee["Employee Number"]
        ).trim();

        await API.post("/employee-mappings", {
          employee_number: employeeNumber,
          employee_name: String(
            employee["Employee Name"]
          ).trim(),
          apexon_emp_id: apexonIds[employeeNumber].trim(),
        });

        const savedIndex = remainingEmployees.findIndex(
          (pending) =>
            String(pending["Employee Number"]).trim() === employeeNumber
        );
        if (savedIndex !== -1) remainingEmployees.splice(savedIndex, 1);
      }

      setIsProcessing(true);
      setUnmappedEmployees([]);
      setApexonIds({});

      // Reprocess the original Resource Master. Routed through the same
      // handleProcessingError used for the initial upload, so that if
      // reprocessing surfaces a *new* 422, it repopulates the structured
      // Unmapped Employees/Locations UI instead of a flat error string.
      await processResourceMaster(selectedFile);
    } catch (error) {
      const savedCount = totalToSave - remainingEmployees.length;
      const partiallySaved = savedCount > 0 && remainingEmployees.length > 0;

      if (partiallySaved) {
        setUnmappedEmployees(remainingEmployees);
        setApexonIds((previous) => {
          const next = {};
          for (const employee of remainingEmployees) {
            const employeeNumber = String(
              employee["Employee Number"]
            ).trim();
            if (previous[employeeNumber] !== undefined) {
              next[employeeNumber] = previous[employeeNumber];
            }
          }
          return next;
        });
      }

      await handleProcessingError(
        error,
        partiallySaved
          ? `${savedCount} of ${totalToSave} mapping(s) were saved before this error; the rest are still pending below.`
          : ""
      );
    } finally {
      setIsSaving(false);
      setIsProcessing(false);
    }
  }

  // -----------------------------------------
  // UI
  // -----------------------------------------

  return (
    <section className="dashboard-card">

      {/* RESOURCE MASTER SECTION */}

      <div className="card-heading">
        <span className="step-number">1</span>
        <h2>Upload Resource Master</h2>
      </div>

      <label
        className="upload-area"
        onDrop={handleDrop}
        onDragOver={handleDragOver}
      >
        <FileSpreadsheet size={55} color="#159653" />

        <h3>Upload Resource Master</h3>
        <p>Drag and drop your Excel file here</p>
        <p>or</p>

        <span className="secondary-button">
          <Upload size={17} />
          Browse File
        </span>

        <small>Supported format: .xlsx</small>

        <input
          type="file"
          accept=".xlsx"
          hidden
          onChange={handleFileChange}
        />
      </label>

      {error && <p className="upload-error">{error}</p>}

      {selectedFile && (
        <div className="selected-file">
          <FileSpreadsheet color="#159653" size={24} />

          <div className="file-details">
            <strong>{selectedFile.name}</strong>
            <small>
              {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
            </small>
          </div>

          <CheckCircle color="#20a45b" size={20} />

          <button
            className="remove-file"
            onClick={removeFile}
            type="button"
          >
            <X size={18} />
          </button>
        </div>
      )}

      <button
        className="primary-button"
        onClick={handleProcess}
        disabled={!selectedFile || isProcessing || isSaving}
      >
        {isProcessing
          ? "Processing..."
          : "Process Resource Master"}
      </button>

      {processingError && (
        <p className="upload-error">{processingError}</p>
      )}

      {/* MANUAL EMPLOYEE MAPPING SECTION */}

      {unmappedEmployees.length > 0 && (
        <div className="unmapped-employees">
          <h3>Unmapped Employees Found</h3>

          <p>
            Enter the correct Apexon EMP ID for each employee.
            These mappings will be saved for future uploads.
          </p>

          <p>
            <strong>
              {unmappedEmployees.length} new employee
              {unmappedEmployees.length === 1 ? "" : "s"} require
              {unmappedEmployees.length === 1 ? "s" : ""} mapping
            </strong>
          </p>

          {unmappedEmployees.map((employee) => {
            const employeeNumber = String(
              employee["Employee Number"]
            ).trim();

            return (
              <div
                className="unmapped-employee-row"
                key={employeeNumber}
              >
                <div>
                  <strong>{employee["Employee Name"]}</strong>
                  <small>Employee Number: {employeeNumber}</small>
                  <span className="status-badge status-failed">
                    Mapping Required
                  </span>
                </div>

                <input
                  type="text"
                  placeholder="Enter Apexon EMP ID"
                  value={apexonIds[employeeNumber] || ""}
                  onChange={(event) =>
                    handleApexonIdChange(
                      employeeNumber,
                      event.target.value
                    )
                  }
                  disabled={!isAdmin}
                />
              </div>
            );
          })}

          {isAdmin && (
            <button
              className="primary-button"
              onClick={handleSaveMappings}
              disabled={isSaving || isProcessing}
            >
              <Save size={17} />
              {isSaving
                ? "Saving mappings and processing..."
                : "Save Mapping & Continue"}
            </button>
          )}

          {!isAdmin && (
            <p className="mapping-warning">
              Some employee mappings are missing. Please contact an
              Admin to resolve these mappings before generating the
              deployment file.
            </p>
          )}
        </div>
      )}

      {unmappedLocations.length > 0 && (
        <div className="unmapped-employees">
          <h3>Unmapped Locations Found</h3>

          <p>
            These locations also need to be configured before
            Excel generation can continue.
          </p>

          {unmappedLocations.map((location, index) => (
            <p key={index}>
              {location["Personnel Area"]} —{" "}
              {location["Personnel Subarea"]}
            </p>
          ))}
        </div>
      )}

    </section>
  );
}

export default UploadPanel;
