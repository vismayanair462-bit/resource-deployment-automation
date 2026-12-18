
import { Check } from "lucide-react";

function StepIndicator({ currentStep = 1 }) {
  const steps = [
    "Upload & Process",
    "Review Results",
    "Email & Send"
  ];

  return (
    <div className="step-indicator">
      {steps.map((step, index) => {
        const stepNumber = index + 1;
        const isCompleted = stepNumber < currentStep;
        const isCurrent = stepNumber === currentStep;

        return (
          <div className="workflow-step" key={step}>
            <div
              className={`workflow-number ${
                isCompleted ? "completed" : ""
              } ${isCurrent ? "current" : ""}`}
            >
              {isCompleted ? <Check size={16} /> : stepNumber}
            </div>

            <span
              className={isCurrent || isCompleted ? "current-label" : ""}
            >
              {step}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export default StepIndicator;
