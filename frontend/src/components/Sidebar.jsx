
import {LayoutDashboard, History, Mail, Settings, Database, Users } from "lucide-react";
import { useAuth } from "../context/AuthContext";


function Sidebar({ activePage, onNavigate }) {
  const { user } = useAuth();
  const role = user?.role;
  const navigationItems = [
    {
      id: "dashboard",
      label: "Dashboard",
      icon: LayoutDashboard,
      roles: ["admin", "operator", "viewer"]
    },
    {
      id: "history",
      label: "Processing History",
      icon: History,
      roles: ["admin", "operator", "viewer"]
    },
    {
      id: "emailLogs",
      label: "Email Logs",
      icon: Mail,
      roles: ["admin", "operator", "viewer"]
    },
    {
      id: "bulkImport",
      label: "Bulk Import",
      icon: Database,
      roles: ["admin"]
    },
    {
      id: "settings",
      label: "Settings",
      icon: Settings,
      roles: ["admin"]
    },
    {
      id: "userManagement",
      label: "User Management",
      icon: Users,
      roles: ["admin"]
    }
  ];

  const visibleItems = navigationItems.filter((item) =>
    item.roles.includes(role)
  );

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <h2>Apexon</h2>
      </div>

      <nav className="sidebar-nav">
        {visibleItems.map((item) => {
          const Icon = item.icon;

          return (
            <div
              key={item.id}
              className={`nav-item ${
                activePage === item.id ? "active" : ""
              }`}
              onClick={() => onNavigate(item.id)}
            >
              <Icon size={20} />
              <span>{item.label}</span>
            </div>
          );
        })}
      </nav>
    </aside>
  );
}

export default Sidebar;
