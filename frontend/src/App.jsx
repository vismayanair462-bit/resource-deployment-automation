
import { useState } from "react";
import Sidebar from "./components/Sidebar";
import Header from "./components/Header";
import UploadPanel from "./components/UploadPanel";
import ResultsPanel from "./components/ResultsPanel";
import EmailPanel from "./components/EmailPanel";
import ProcessingSummary from "./components/ProcessingSummary";
import StepIndicator from "./components/StepIndicator";
import ReportingMonth from "./components/ReportingMonth";
import ProcessingHistory from "./components/ProcessingHistory";
import EmailLogs from "./components/EmailLogs";
import BulkImport from "./components/BulkImport";
import Settings from "./components/Settings";
import Login from "./components/Login";
import UserManagement from "./components/UserManagement";

import { useAuth } from "./context/AuthContext";
import "./App.css";

function App() {
  const { user, isAuthenticated } = useAuth();

  const [results, setResults] = useState(null);
  const [generatedFile, setGeneratedFile] = useState(null);
  const [activePage, setActivePage] = useState("dashboard");
  const [currentStep, setCurrentStep] = useState(1);

  const canProcess = ["admin", "operator"].includes(user?.role);
  const isAdmin = user?.role === "admin";

  function handleProcessed(stats, file) {
    setResults(stats);
    setGeneratedFile(file);
    setCurrentStep(2);
  }

  function handleProcessingStart() {
    setCurrentStep(1);
    setResults(null);
    setGeneratedFile(null);
  }

  function handleEmailSendStart() {
    setCurrentStep(3);
  }

  function handleEmailSent() {
    setCurrentStep(4);
  }

  if (!isAuthenticated) {
    return <Login />;
  }

  // Prevent access to pages that the user's role cannot access.
  const allowedPages = {
    admin: ["dashboard", "history", "emailLogs", "bulkImport","userManagement", "settings"],
    operator: ["dashboard", "history", "emailLogs"],
    viewer: ["dashboard", "history", "emailLogs"],
  };

  const userAllowedPages = allowedPages[user?.role] || [];

  const currentPage = userAllowedPages.includes(activePage)
    ? activePage
    : "dashboard";

  return (
    <div className="app-container">
      <Sidebar
        activePage={currentPage}
        onNavigate={setActivePage}
      />

      <main className="main-content">
        <Header />

        <section className="dashboard-content">
          {currentPage === "dashboard" && (
            <>
              <div className="workflow-header">
                {canProcess && (
                  <StepIndicator currentStep={currentStep} />
                )}
                <ReportingMonth />
              </div>

              <div className="dashboard-grid">
                {canProcess && (
                  <UploadPanel
                    onProcessed={handleProcessed}
                    onProcessingStart={handleProcessingStart}
                  />
                )}

                <ResultsPanel
                  results={results}
                  generatedFile={generatedFile}
                />

                {canProcess && (
                  <EmailPanel
                    generatedFile={generatedFile}
                    results={results}
                    onSendStart={handleEmailSendStart}
                    onEmailSent={handleEmailSent}
                  />
                )}

                <ProcessingSummary results={results} />
              </div>
            </>
          )}

          {currentPage === "history" && <ProcessingHistory />}

          {currentPage === "emailLogs" && <EmailLogs />}

          {currentPage === "bulkImport" && isAdmin && <BulkImport />}

          {currentPage === "settings" && isAdmin && <Settings />}

          {currentPage === "userManagement" && isAdmin && (<UserManagement />)}
        </section>
      </main>
    </div>
  );
}

export default App;
