
import {
  CheckCircle,
  Users,
  Clock,
  Download,
  FileSpreadsheet,
  Eye,
  X
} from "lucide-react";
import { useState, useEffect } from "react";
import ExcelJS from "exceljs";

function ResultsPanel({ results, generatedFile }) {
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewRows, setPreviewRows] = useState([]);
  const [previewError, setPreviewError] = useState("");

  useEffect(() => {
    async function loadPreviewData() {
      if (!generatedFile || !results) {
        setPreviewRows([]);
        setPreviewError("");
        return;
      }

      try {
        setPreviewError("");

        const arrayBuffer = await generatedFile.arrayBuffer();

        const workbook = new ExcelJS.Workbook();
        await workbook.xlsx.load(arrayBuffer);

        const worksheet = workbook.getWorksheet("Sheet1");

        if (!worksheet) {
          throw new Error("Sheet1 was not found.");
        }

        const rows = [];

        const lastRow = Math.min(
          worksheet.rowCount,
          (results.finalRecords ?? worksheet.rowCount - 1) + 1
        );

        for (let rowNumber = 1; rowNumber <= lastRow; rowNumber++) {
          const row = worksheet.getRow(rowNumber);
          const rowData = [];

          for (let colNumber = 1; colNumber <= 9; colNumber++) {
            const cell = row.getCell(colNumber);
            rowData.push(cell.text ?? "");
          }

          rows.push(rowData);
        }

        setPreviewRows(rows);
      } catch (error) {
        console.error("Preview error:", error);
        setPreviewRows([]);
        setPreviewError("Unable to generate Excel preview.");
      }
    }

    loadPreviewData();
  }, [generatedFile, results]);

  function handleDownload() {
    if (!generatedFile || !results) return;

    const downloadUrl = window.URL.createObjectURL(generatedFile);

    const link = document.createElement("a");
    link.href = downloadUrl;
    link.download = `Deployment_List_${results.reportingMonth.replace(" ", "_")}.xlsx`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    window.URL.revokeObjectURL(downloadUrl);
  }

  function handlePreview() {
    if (!generatedFile || previewRows.length === 0) return;

    setPreviewOpen(true);
  }

  return (
    <section className="dashboard-card">
      <div className="card-heading">
        <span className="step-number">2</span>
        <h2>Processing Results</h2>
      </div>

      <div className="success-message">
        <CheckCircle size={25} />
        <div>
          <h3>
            {results
              ? "Processing Completed Successfully!"
              : "Waiting for Resource Master"}
          </h3>

          <p>
            {results
              ? `Your Deployment List for ${results.reportingMonth} is ready.`
              : "Upload and process your Resource Master to view results."}
          </p>
        </div>
      </div>

      <div className="metrics">
        <div className="metric-card">
          <Users />
          <h2>{results?.finalRecords ?? "--"}</h2>
          <p>Total Records</p>
        </div>

        <div className="metric-card active-metric">
          <CheckCircle />
          <h2>{results?.activeRecords ?? "--"}</h2>
          <p>Active Employees</p>
        </div>

        <div className="metric-card inactive-metric">
          <Clock />
          <h2>{results?.inactiveRecords ?? "--"}</h2>
          <p>Inactive (Nov LWD)</p>
        </div>
      </div>

      <div className="download-section">
        <FileSpreadsheet color="#159653" />
        <span>Deployment List</span>

        <button
          className="secondary-button"
          onClick={handlePreview}
          disabled={!generatedFile || previewRows.length === 0}
        >
          <Eye size={17} />
          Preview
        </button>

        <button
          className="secondary-button"
          onClick={handleDownload}
          disabled={!generatedFile}
        >
          <Download size={17} />
          Download
        </button>
      </div>

      {generatedFile && previewRows.length > 1 && (
        <div className="quick-preview">
          <div className="quick-preview-header">
            <div>
              <h3>Deployment List Preview</h3>
              <p>First 5 employee records</p>
            </div>

            <span>
              5 of {previewRows.length - 1} records
            </span>
          </div>

          <div className="quick-preview-table-container">
            <table className="preview-table">
              <thead>
                <tr>
                  {previewRows[0]?.map((header, index) => (
                    <th key={index}>{header}</th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {previewRows.slice(1, 6).map((row, rowIndex) => (
                  <tr key={rowIndex}>
                    {previewRows[0].map((_, colIndex) => (
                      <td key={colIndex}>
                        {row[colIndex] ?? ""}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="quick-preview-footer">
            Showing 5 of {previewRows.length - 1} records.
            Use Preview to view the complete deployment list.
          </p>
        </div>
      )}

      {previewOpen && (
        <div className="preview-overlay">
          <div className="preview-modal">
            <div className="preview-header">
              <div>
                <h2>Deployment List Preview</h2>
                <p>
                  {previewRows.length - 1} employee records
                </p>
              </div>

              <button
                className="remove-file"
                onClick={() => setPreviewOpen(false)}
              >
                <X size={20} />
              </button>
            </div>

            <div className="preview-table-container">
              <table className="preview-table">
                <thead>
                  <tr>
                    {previewRows[0]?.map((header, index) => (
                      <th key={index}>{header}</th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {previewRows.slice(1).map((row, rowIndex) => (
                    <tr key={rowIndex}>
                      {previewRows[0].map((_, colIndex) => (
                        <td key={colIndex}>
                          {row[colIndex] ?? ""}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="preview-footer">
              <span>
                Showing {previewRows.length - 1} records
              </span>

              <button
                className="primary-button"
                onClick={() => setPreviewOpen(false)}
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}

      {previewError && (
        <p className="upload-error">{previewError}</p>
      )}
    </section>
  );
}

export default ResultsPanel;
