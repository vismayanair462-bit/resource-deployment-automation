
import { CalendarDays } from "lucide-react";

function ReportingMonth() {
  return (
    <div className="reporting-month">
      <CalendarDays size={28} />

      <div>
        <span>Reporting Month</span>
        <h3>November 2026</h3>
      </div>
    </div>
  );
}

export default ReportingMonth;
