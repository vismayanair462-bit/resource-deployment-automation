
import { useEffect, useState } from "react";
import {Users, RefreshCw, UserPlus, Pencil, X, UserX, Info} from "lucide-react";
import {getUsers, createUser, updateUser, deleteUser} from "../services/api";

function UserManagement() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [showAddForm, setShowAddForm] = useState(false);

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    role: "viewer",
  });

  const [editingUser, setEditingUser] = useState(null);

  const [editForm, setEditForm] = useState({
    name: "",
    email: "",
    role: "viewer",
    is_active: true,
  });

  const [editError, setEditError] = useState("");
  const [updating, setUpdating] = useState(false);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  async function loadUsers() {
    try {
      setLoading(true);
      setError("");

      const response = await getUsers();
      setUsers(response.data);
    } catch (err) {
      console.error("Unable to fetch users:", err);

      setError(
        err.response?.data?.detail ||
          "Unable to load users. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setFormError("");

    if (formData.password.length < 12) {
      setFormError("Password must contain at least 12 characters.");
      return;
    }

    try {
      setSaving(true);

      await createUser(formData);

      setFormData({
        name: "",
        email: "",
        password: "",
        role: "viewer",
      });

      setShowAddForm(false);

      const response = await getUsers();
      setUsers(response.data);
    } catch (err) {
      setFormError(
        err.response?.data?.detail || "Failed to create user."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleEditUser = (user) => {
    setEditingUser(user);

    setEditForm({
      name: user.name,
      email: user.email,
      role: user.role,
      is_active: user.is_active,
    });

    setEditError("");
  };

  const handleUpdateUser = async (e) => {
    e.preventDefault();
    setEditError("");

    try {
      setUpdating(true);

      await updateUser(editingUser.id, editForm);

      setEditingUser(null);
      await loadUsers();
    } catch (err) {
      setEditError(
        err.response?.data?.detail || "Failed to update user."
      );
    } finally {
      setUpdating(false);
    }
  };

  const handleDeleteUser = async (user) => {
    const confirmed = window.confirm(
      `Are you sure you want to deactivate ${user.name}? They will no longer be able to log in.`
    );

    if (!confirmed) return;

    try {
      await deleteUser(user.id);
      await loadUsers();
    } catch (err) {
      setError(
        err.response?.data?.detail || "Failed to deactivate user."
      );
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const activeUsers = users.filter(
    (user) => user.is_active
  ).length;

  const inactiveUsers = users.filter(
    (user) => !user.is_active
  ).length;

  return (
    <div className="user-management">

      {/* Page heading with information tooltip */}
      <div className="page-heading-with-info">
        <h2>User Management</h2>

        <div className="page-info-tooltip">
          <Info size={15} strokeWidth={2} />

          <span
            className="page-info-tooltip-text"
            role="tooltip"
          >
            Manage application users, assign roles, update account
            details, and activate or deactivate access.
          </span>
        </div>
      </div>

      <div className="user-management-header">
        <div />

        <div className="user-management-actions">
          <button
            className="secondary-button"
            onClick={loadUsers}
            disabled={loading}
          >
            <RefreshCw size={16} />
            Refresh
          </button>

          <button
            className="primary-button"
            onClick={() => {
              setShowAddForm(!showAddForm);
              setFormError("");
            }}
          >
            <UserPlus size={17} />
            Add User
          </button>
        </div>
      </div>

      {/* Add User Form */}
      {showAddForm && (
        <div className="add-user-form-container">
          <h3>Create New User</h3>
          <p>Add a user and assign their application role.</p>

          <form onSubmit={handleCreateUser}>
            <div className="add-user-form-grid">

              <div className="form-group">
                <label>Full Name</label>
                <input
                  type="text"
                  placeholder="Enter full name"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      name: e.target.value,
                    })
                  }
                  required
                />
              </div>

              <div className="form-group">
                <label>Email Address</label>
                <input
                  type="email"
                  placeholder="Enter email address"
                  value={formData.email}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      email: e.target.value,
                    })
                  }
                  required
                />
              </div>

              <div className="form-group">
                <label>Password</label>
                <input
                  type="password"
                  placeholder="Minimum 12 characters"
                  value={formData.password}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      password: e.target.value,
                    })
                  }
                  minLength={12}
                  required
                />
              </div>

              <div className="form-group">
                <label>Application Role</label>
                <select
                  value={formData.role}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      role: e.target.value,
                    })
                  }
                >
                  <option value="admin">Admin</option>
                  <option value="operator">Operator</option>
                  <option value="viewer">Viewer</option>
                </select>
              </div>

            </div>

            {formError && (
              <div className="upload-error">
                {formError}
              </div>
            )}

            <div className="add-user-form-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => {
                  setShowAddForm(false);
                  setFormError("");
                }}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="primary-button"
                disabled={saving}
              >
                {saving ? "Creating..." : "Create User"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit User Form */}
      {editingUser && (
        <div className="add-user-form-container">
          <div className="edit-user-header">
            <div>
              <h3>Edit User</h3>
              <p>Update user details and access permissions.</p>
            </div>

            <button
              type="button"
              className="icon-button"
              onClick={() => setEditingUser(null)}
            >
              <X size={18} />
            </button>
          </div>

          <form onSubmit={handleUpdateUser}>
            <div className="add-user-form-grid">

              <div className="form-group">
                <label>Full Name</label>
                <input
                  type="text"
                  value={editForm.name}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      name: e.target.value,
                    })
                  }
                  required
                />
              </div>

              <div className="form-group">
                <label>Email Address</label>
                <input
                  type="email"
                  value={editForm.email}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      email: e.target.value,
                    })
                  }
                  required
                />
              </div>

              <div className="form-group">
                <label>Application Role</label>
                <select
                  value={editForm.role}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      role: e.target.value,
                    })
                  }
                >
                  <option value="admin">Admin</option>
                  <option value="operator">Operator</option>
                  <option value="viewer">Viewer</option>
                </select>
              </div>

              <div className="form-group">
                <label>Account Status</label>
                <select
                  value={String(editForm.is_active)}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      is_active: e.target.value === "true",
                    })
                  }
                >
                  <option value="true">Active</option>
                  <option value="false">Inactive</option>
                </select>
              </div>

            </div>

            {editError && (
              <div className="upload-error">
                {editError}
              </div>
            )}

            <div className="add-user-form-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => setEditingUser(null)}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="primary-button"
                disabled={updating}
              >
                {updating ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* User Summary Cards */}
      <div className="user-summary-grid">

        <div className="user-summary-card total">
          <div className="user-summary-icon">
            <Users size={22} />
          </div>
          <div>
            <span>Total Users</span>
            <h3>{users.length}</h3>
          </div>
        </div>

        <div className="user-summary-card active">
          <div className="user-summary-icon">
            <Users size={22} />
          </div>
          <div>
            <span>Active Users</span>
            <h3>{activeUsers}</h3>
          </div>
        </div>

        <div className="user-summary-card inactive">
          <div className="user-summary-icon">
            <UserX size={22} />
          </div>
          <div>
            <span>Inactive Users</span>
            <h3>{inactiveUsers}</h3>
          </div>
        </div>

      </div>

      {error && (
        <div className="upload-error">
          {error}
        </div>
      )}

      {/* Users Table */}
      <div className="user-table-heading">
        <div>
          <h3>Application Users</h3>
        </div>
        <span>{users.length} users</span>
      </div>

      <div className="user-table-container">

        {loading ? (
          <p className="user-loading">Loading users...</p>
        ) : users.length === 0 ? (
          <p className="user-loading">No users found.</p>
        ) : (
          <table className="user-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Status</th>
                <th>Created At</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {users.map((user) => (
                <tr key={user.id}>
                  <td>{user.name}</td>
                  <td>{user.email}</td>

                  <td>
                    <span className={`role-badge ${user.role}`}>
                      {user.role}
                    </span>
                  </td>

                  <td>
                    <span
                      className={`status-badge ${
                        user.is_active ? "active" : "inactive"
                      }`}
                    >
                      {user.is_active ? "Active" : "Inactive"}
                    </span>
                  </td>

                  <td>
                    {user.created_at
                      ? new Date(user.created_at).toLocaleDateString()
                      : "-"}
                  </td>

                  <td>
                    <button
                      className="icon-button"
                      title="Edit User"
                      onClick={() => handleEditUser(user)}
                    >
                      <Pencil size={16} />
                    </button>

                    {user.is_active && (
                      <button
                        className="icon-button delete-button"
                        title="Deactivate User"
                        onClick={() => handleDeleteUser(user)}
                      >
                        <UserX size={16} />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

      </div>
    </div>
  );
}

export default UserManagement;
