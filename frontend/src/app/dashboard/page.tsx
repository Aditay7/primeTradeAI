"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError } from "../../utils/api";
import Toast, { ToastMessage } from "../../components/Toast";
import TaskModal, { TaskFormData } from "../../components/TaskModal";
import styles from "../../styles/dashboard.module.css";

interface Task {
  id: string;
  title: string;
  description?: string;
  status: string;
  priority: string;
  owner_id: string;
  created_at: string;
  updated_at: string;
}

interface UserProfile {
  id: string;
  email: string;
  full_name?: string;
  role: string;
  is_active?: boolean;
}

export default function Dashboard() {
  const router = useRouter();
  
  // Navigation Tabs: 'dashboard' | 'tasks' | 'users'
  const [activeTab, setActiveTab] = useState<"dashboard" | "tasks" | "users">("dashboard");

  // Core Entity States
  const [user, setUser] = useState<UserProfile | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [systemUsers, setSystemUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [showAllTasks, setShowAllTasks] = useState(false); // Admin toggle

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");

  // Edit / Create Modals
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);

  // Toast Alerts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const addToast = (message: string, type: "success" | "error") => {
    const id = Math.random().toString(36).substr(2, 9);
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => removeToast(id), 5000);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Auth Guard & User Profile fetch
  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      router.push("/login");
      return;
    }

    const loadUserProfile = async () => {
      try {
        const profile = await api.get<UserProfile>("/auth/me");
        setUser(profile);
      } catch (err) {
        addToast("Authentication session expired.", "error");
      }
    };

    loadUserProfile();
  }, [router]);

  // Load User's tasks (or all tasks for Admin if showAllTasks is true)
  const loadTasks = async () => {
    if (!localStorage.getItem("token")) return;
    setLoading(true);
    try {
      const endpoint = showAllTasks ? "/tasks?all_tasks=true" : "/tasks";
      const fetchedTasks = await api.get<Task[]>(endpoint);
      setTasks(fetchedTasks);
    } catch (err: any) {
      const apiErr = err as ApiError;
      addToast(apiErr.message || "Failed to load tasks.", "error");
    } finally {
      setLoading(false);
    }
  };

  // Load all system users (Admin Only)
  const loadSystemUsers = async () => {
    if (user?.role !== "admin" || !localStorage.getItem("token")) return;
    setLoadingUsers(true);
    try {
      const fetchedUsers = await api.get<UserProfile[]>("/users");
      setSystemUsers(fetchedUsers);
    } catch (err: any) {
      const apiErr = err as ApiError;
      addToast(apiErr.message || "Failed to fetch user directory.", "error");
    } finally {
      setLoadingUsers(false);
    }
  };

  useEffect(() => {
    if (user) {
      loadTasks();
      if (user.role === "admin") {
        loadSystemUsers();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, showAllTasks]);

  // Refetch when switching tabs to ensure data consistency
  useEffect(() => {
    if (activeTab === "users" && user?.role === "admin") {
      loadSystemUsers();
    } else if (activeTab === "tasks") {
      loadTasks();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    router.push("/login");
  };

  // Filtered Task records
  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      const matchesSearch =
        t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (t.description && t.description.toLowerCase().includes(searchQuery.toLowerCase()));
      const matchesStatus = statusFilter === "all" || t.status === statusFilter;
      const matchesPriority = priorityFilter === "all" || t.priority === priorityFilter;

      return matchesSearch && matchesStatus && matchesPriority;
    });
  }, [tasks, searchQuery, statusFilter, priorityFilter]);

  // Statistics summaries
  const metrics = useMemo(() => {
    const stats = { total: 0, pending: 0, inProgress: 0, completed: 0 };
    tasks.forEach((t) => {
      stats.total++;
      if (t.status === "completed") stats.completed++;
      else if (t.status === "in_progress") stats.inProgress++;
      else stats.pending++;
    });
    return stats;
  }, [tasks]);

  // CRUD handlers
  const handleCreateOrUpdateTask = async (formData: TaskFormData) => {
    try {
      if (editingTask) {
        const updatedTask = await api.put<Task>(`/tasks/${editingTask.id}`, formData);
        setTasks((prev) => prev.map((t) => (t.id === editingTask.id ? updatedTask : t)));
        addToast("Task updated successfully!", "success");
      } else {
        const newTask = await api.post<Task>("/tasks", formData);
        setTasks((prev) => [newTask, ...prev]);
        addToast("Task created successfully!", "success");
      }
      setIsModalOpen(false);
      setEditingTask(null);
    } catch (err: any) {
      const apiErr = err as ApiError;
      addToast(apiErr.message || "Failed to submit task.", "error");
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    if (!window.confirm("Are you sure you want to delete this task?")) return;
    try {
      await api.delete(`/tasks/${taskId}`);
      setTasks((prev) => prev.filter((t) => t.id !== taskId));
      addToast("Task deleted successfully!", "success");
    } catch (err: any) {
      const apiErr = err as ApiError;
      addToast(apiErr.message || "Failed to delete task.", "error");
    }
  };

  const toggleTaskCompletion = async (task: Task) => {
    try {
      const newStatus = task.status === "completed" ? "pending" : "completed";
      const updatedTask = await api.put<Task>(`/tasks/${task.id}`, {
        status: newStatus,
      });
      setTasks((prev) => prev.map((t) => (t.id === task.id ? updatedTask : t)));
      addToast(
        newStatus === "completed" ? "Task completed!" : "Task active.",
        "success"
      );
    } catch (err: any) {
      const apiErr = err as ApiError;
      addToast(apiErr.message || "Failed to toggle status.", "error");
    }
  };

  // User management handlers (Admin Only)
  const handlePromoteUser = async (targetUser: UserProfile) => {
    if (!window.confirm(`Promote ${targetUser.email} to Administrator?`)) return;
    try {
      const updated = await api.put<UserProfile>(`/users/${targetUser.id}`, {
        role: "admin",
      });
      setSystemUsers((prev) => prev.map((u) => (u.id === targetUser.id ? updated : u)));
      addToast(`${targetUser.email} promoted to admin!`, "success");
    } catch (err: any) {
      const apiErr = err as ApiError;
      addToast(apiErr.message || "Failed to promote user.", "error");
    }
  };

  const handleDeleteUser = async (targetUserId: string) => {
    if (!window.confirm("Delete this user? All their tasks will be permanently removed.")) return;
    try {
      await api.delete(`/users/${targetUserId}`);
      setSystemUsers((prev) => prev.filter((u) => u.id !== targetUserId));
      addToast("User account deleted.", "success");
      // Reload tasks since cascading delete will have removed their tasks in database
      loadTasks();
    } catch (err: any) {
      const apiErr = err as ApiError;
      addToast(apiErr.message || "Failed to delete user.", "error");
    }
  };

  const openCreateModal = () => {
    setEditingTask(null);
    setIsModalOpen(true);
  };

  const openEditModal = (task: Task) => {
    setEditingTask(task);
    setIsModalOpen(true);
  };

  if (!user) {
    return (
      <div className={styles.dashboardContainer} style={{ justifyContent: "center", alignItems: "center" }}>
        <p>Syncing dashboard portal...</p>
      </div>
    );
  }

  const userInitial = (user.full_name || user.email)[0].toUpperCase();

  return (
    <div className={styles.dashboardContainer}>
      <Toast toasts={toasts} onClose={removeToast} />

      {/* Sidebar Panel */}
      <aside className={styles.sidebar}>
        <div>
          <div className={styles.profileSection}>
            <div className={styles.avatar}>{userInitial}</div>
            <div className={styles.profileInfo}>
              <span className={styles.profileName}>{user.full_name || user.email.split("@")[0]}</span>
              <span className={`${styles.profileRoleBadge} ${user.role === "admin" ? styles.roleAdmin : styles.roleUser}`}>
                {user.role}
              </span>
            </div>
          </div>

          <nav className={styles.navMenu}>
            <button
              onClick={() => setActiveTab("dashboard")}
              className={`${styles.navItem} ${activeTab === "dashboard" ? styles.navItemActive : ""}`}
            >
              <span className={styles.navIcon}>📊</span> Dashboard
            </button>
            <button
              onClick={() => setActiveTab("tasks")}
              className={`${styles.navItem} ${activeTab === "tasks" ? styles.navItemActive : ""}`}
            >
              <span className={styles.navIcon}>📝</span> Task Manager
            </button>
            
            {user.role === "admin" && (
              <button
                onClick={() => setActiveTab("users")}
                className={`${styles.navItem} ${activeTab === "users" ? styles.navItemActive : ""}`}
              >
                <span className={styles.navIcon}>👥</span> User Directory
              </button>
            )}
          </nav>
        </div>

        <div className={styles.logoutSection}>
          <button className={styles.logoutBtn} onClick={handleLogout}>
            <span className={styles.navIcon}>🚪</span> Log Out
          </button>
        </div>
      </aside>

      {/* Main Content Workspace */}
      <main className={styles.mainContent}>
        {/* TAB 1: OVERVIEW DASHBOARD */}
        {activeTab === "dashboard" && (
          <div>
            <div className={styles.headerContainer}>
              <h2 className={styles.headerTitle}>Dashboard Summary</h2>
              <p className={styles.headerSubtitle}>System statistics overview and operational indexes.</p>
            </div>

            <section className={styles.metricsGrid}>
              <div className={styles.metricCard}>
                <span className={styles.metricLabel}>Total Tasks</span>
                <span className={styles.metricValue}>{metrics.total}</span>
                <div className={`${styles.metricDecoration} ${styles.metricBlue}`} />
              </div>
              <div className={styles.metricCard}>
                <span className={styles.metricLabel}>Pending Tasks</span>
                <span className={styles.metricValue}>{metrics.pending}</span>
                <div className={`${styles.metricDecoration} ${styles.metricOrange}`} />
              </div>
              <div className={styles.metricCard}>
                <span className={styles.metricLabel}>In Progress</span>
                <span className={styles.metricValue}>{metrics.inProgress}</span>
                <div className={`${styles.metricDecoration} ${styles.metricPurple}`} />
              </div>
              <div className={styles.metricCard}>
                <span className={styles.metricLabel}>Completed Tasks</span>
                <span className={styles.metricValue}>{metrics.completed}</span>
                <div className={`${styles.metricDecoration} ${styles.metricGreen}`} />
              </div>
              {user.role === "admin" && (
                <div className={styles.metricCard}>
                  <span className={styles.metricLabel}>Total Users</span>
                  <span className={styles.metricValue}>{systemUsers.length}</span>
                  <div className={`${styles.metricDecoration}`} style={{ background: "#ec4899" }} />
                </div>
              )}
            </section>

            <div style={{ display: "flex", gap: "1.5rem", flexWrap: "wrap" }}>
              <div className={styles.metricCard} style={{ flex: "1", minWidth: "300px" }}>
                <h4 className={styles.sectionTitle} style={{ marginBottom: "1rem" }}>Workspace Breakdown</h4>
                <p style={{ fontSize: "0.9rem", color: "var(--text-muted)", lineHeight: "1.6" }}>
                  Currently running in <strong>{user.role}</strong> authorization mode. 
                  {user.role === "admin" 
                    ? " You have administrative access to toggle global listings, change user configurations, promote personnel, and prune system records."
                    : " You can structure personal tasks, configure timelines, edit descriptions, and toggle task status values."}
                </p>
                <button 
                  onClick={() => setActiveTab("tasks")} 
                  className={styles.actionBtn} 
                  style={{ marginTop: "1.5rem", width: "fit-content" }}
                >
                  Manage Tasks ➔
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: TASK MANAGER */}
        {activeTab === "tasks" && (
          <div className={styles.tasksContainer}>
            <div className={styles.tasksHeader}>
              <h3 className={styles.sectionTitle}>
                {showAllTasks ? "All System Tasks" : "My Tasks"}
              </h3>
              
              <div className={styles.controlsGroup}>
                <input
                  type="text"
                  placeholder="Search tasks..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className={styles.searchInput}
                />
                
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className={styles.selectInput}
                >
                  <option value="all">All Statuses</option>
                  <option value="pending">Pending</option>
                  <option value="in_progress">In Progress</option>
                  <option value="completed">Completed</option>
                </select>

                <select
                  value={priorityFilter}
                  onChange={(e) => setPriorityFilter(e.target.value)}
                  className={styles.selectInput}
                >
                  <option value="all">All Priorities</option>
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>

                {user.role === "admin" && (
                  <button
                    onClick={() => setShowAllTasks(!showAllTasks)}
                    className={`${styles.actionBtn} ${styles.secondaryBtn} ${showAllTasks ? styles.activeToggleBtn : ""}`}
                  >
                    {showAllTasks ? "Showing All Users" : "Show All Users' Tasks"}
                  </button>
                )}

                <button onClick={openCreateModal} className={styles.actionBtn}>
                  + Create Task
                </button>
              </div>
            </div>

            {loading ? (
              <div style={{ textAlign: "center", padding: "4rem", color: "var(--text-muted)" }}>
                <p>Syncing task records...</p>
              </div>
            ) : (
              <div className={styles.tasksGrid}>
                {filteredTasks.length === 0 ? (
                  <div className={styles.noTasksMsg}>
                    <h4>No tasks matching constraints</h4>
                    <p style={{ marginTop: "0.25rem", fontSize: "0.85rem" }}>Try adjusting filters or create a new task card above.</p>
                  </div>
                ) : (
                  filteredTasks.map((task) => (
                    <div key={task.id} className={styles.taskCard}>
                      <div>
                        <div className={styles.taskHeader}>
                          <input
                            type="checkbox"
                            checked={task.status === "completed"}
                            onChange={() => toggleTaskCompletion(task)}
                            className={styles.checkbox}
                            title="Toggle status"
                          />
                          <h4 className={`${styles.taskTitle} ${task.status === "completed" ? styles.taskTitleCompleted : ""}`}>
                            {task.title}
                          </h4>
                        </div>
                        {task.description && (
                          <p className={styles.taskDesc}>{task.description}</p>
                        )}
                        <div className={styles.taskTags}>
                          <span className={`${styles.outlineBadge} ${styles[`badge${task.priority.charAt(0).toUpperCase() + task.priority.slice(1)}`]}`}>
                            {task.priority}
                          </span>
                          <span className={`${styles.outlineBadge} ${styles[`badge${task.status.charAt(0).toUpperCase() + task.status.slice(1)}`]}`}>
                            {task.status.replace("_", " ")}
                          </span>
                        </div>
                      </div>

                      <div className={styles.taskFooter}>
                        <div className={styles.taskMeta}>
                          {showAllTasks && (
                            <span className={styles.taskOwner}>
                              Owner ID: {task.owner_id.substring(0, 8)}...
                            </span>
                          )}
                          <span className={styles.taskDate}>
                            Updated: {new Date(task.updated_at).toLocaleDateString()}
                          </span>
                        </div>
                        <div className={styles.rowActions}>
                          <button
                            onClick={() => openEditModal(task)}
                            className={`${styles.actionIconBtn} ${styles.editIconBtn}`}
                            title="Edit"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleDeleteTask(task.id)}
                            className={`${styles.actionIconBtn} ${styles.deleteIconBtn}`}
                            title="Delete"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: USER DIRECTORY (ADMIN ONLY) */}
        {activeTab === "users" && user.role === "admin" && (
          <div>
            <div className={styles.headerContainer}>
              <h2 className={styles.headerTitle}>User Registry Directory</h2>
              <p className={styles.headerSubtitle}>Manage registered accounts, promote privilege credentials, or delete records.</p>
            </div>

            <div className={styles.userTableContainer}>
              {loadingUsers ? (
                <div style={{ padding: "4rem", textAlign: "center", color: "var(--text-muted)" }}>
                  Syncing user records...
                </div>
              ) : (
                <table className={styles.userTable}>
                  <thead>
                    <tr>
                      <th>Email ID</th>
                      <th>Account ID</th>
                      <th>System Credentials</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {systemUsers.map((item) => (
                      <tr key={item.id}>
                        <td style={{ fontWeight: 600 }}>{item.email}</td>
                        <td style={{ fontSize: "0.85rem", color: "var(--text-muted)" }}>{item.id}</td>
                        <td>
                          <span className={`${styles.profileRoleBadge} ${item.role === "admin" ? styles.roleAdmin : styles.roleUser}`}>
                            {item.role}
                          </span>
                        </td>
                        <td>
                          <span className={`${styles.statusPill} ${item.is_active !== false ? styles.statusActive : styles.statusInactive}`}>
                            {item.is_active !== false ? "Active" : "Inactive"}
                          </span>
                        </td>
                        <td>
                          {item.role !== "admin" && (
                            <button
                              onClick={() => handlePromoteUser(item)}
                              className={styles.promoteBtn}
                            >
                              Promote Admin
                            </button>
                          )}
                          {item.id !== user.id && (
                            <button
                              onClick={() => handleDeleteUser(item.id)}
                              className={styles.deleteUserBtn}
                            >
                              Delete Account
                            </button>
                          )}
                          {item.id === user.id && (
                            <span style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>Self</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Task Creation & Editing Modal */}
      <TaskModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingTask(null);
        }}
        onSubmit={handleCreateOrUpdateTask}
        task={editingTask}
      />
    </div>
  );
}
