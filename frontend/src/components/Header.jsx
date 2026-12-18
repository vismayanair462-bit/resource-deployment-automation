
import { Users, Bell, LogOut } from "lucide-react";
import { useAuth } from "../context/AuthContext";

function Header() {
  const { user, logout } = useAuth();

  const initials = user?.name
    ?.split(" ")
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase() || "U";

  const formattedRole = user?.role
    ? user.role.charAt(0).toUpperCase() + user.role.slice(1)
    : "User";

  return (
    <header className="header">
      <div className="header-title">
        <Users size={30} />

        <div>
          <h1>Resource Deployment Automation</h1>
          <p>
            Automate monthly resource deployment list
            generation and communication
          </p>
        </div>
      </div>

      <div className="header-profile">
        <button
          className="header-notification"
          type="button"
          title="Notifications"
          aria-label="Notifications"
        >
          <Bell size={19} />
        </button>

        <div className="profile-avatar">
          {initials}
        </div>

        <div className="profile-info">
          <span className="profile-name">{user?.name || "User"}</span>
          <small className="profile-role">{formattedRole}</small>
        </div>

        <button
          className="header-logout"
          onClick={logout}
          type="button"
        >
          <LogOut size={16} />
          <span>Logout</span>
        </button>
      </div>
    </header>
  );
}

export default Header;
