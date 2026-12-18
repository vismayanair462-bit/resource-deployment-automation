
import { CheckCircle, BarChart3 } from "lucide-react";

function ProcessingSummary({results}) {
 const completed = Boolean(results);

const steps = [
  {
    name: "File Validation",
    status: completed ? "Completed" : "Pending",
    details: completed
      ? "Resource Master file validated"
      : "Waiting for file upload"
  },
  {
    name: "Filtering",
    status: completed ? "Completed" : "Pending",
    details: completed
      ? `${results.originalRecords} → ${results.filteredRecords} records after filtering`
      : "Waiting for processing"
  },
  {
    name: "Mapping",
    status: completed ? "Completed" : "Pending",
    details: completed
      ? `${results.finalRecords} employee records mapped successfully`
      : "Waiting for processing"
  },
  {
    name: "Excel Generation",
    status: completed ? "Completed" : "Pending",
    details: completed
      ? "Deployment List generated successfully"
      : "Waiting for processing"
  }
];

  return (
    <section className="dashboard-card processing-summary">

      <div className="summary-heading">
        <BarChart3 size={22} color="#5946dc" />
        <h2>Processing Summary</h2>
      </div>

      <table className="summary-table">
        <thead>
          <tr>
            <th>Step</th>
            <th>Status</th>
            <th>Details</th>
          </tr>
        </thead>

        <tbody>
          {steps.map((step) => (
            <tr key={step.name}>
              <td>
                <div className="summary-step">
                  <CheckCircle size={18} color="#20a45b" />
                  <strong>{step.name}</strong>
                </div>
              </td>

              <td>
               <span className={completed ? "status-completed" : "status-pending"}>
                    {step.status}
                </span>
              </td>

              <td>{step.details}</td>
            </tr>
          ))}
        </tbody>
      </table>

    </section>
  );
}

export default ProcessingSummary;
