import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import api from "../services/api";

type Mess = {
  _id: string;
  name: string;
  code?: string;
  isActive?: boolean;
};

type Complaint = {
  _id: string;
  category: string;
  subject: string;
  description: string;
  status: "pending" | "in_progress" | "resolved" | "rejected";
  adminReply?: string;
  createdAt: string;
  student?: {
    studentId?: string;
    course?: string;
    department?: string;
    year?: number;
    hostelName?: string;
    roomNumber?: string;
    user?: {
      name?: string;
      email?: string;
      phone?: string;
    };
  };
};

const STATUSES = [
  { label: "All", value: "all" },
  { label: "Pending", value: "pending" },
  { label: "In Progress", value: "in_progress" },
  { label: "Resolved", value: "resolved" },
  { label: "Rejected", value: "rejected" },
];

const getStatusStyle = (status: string) => {
  switch (status) {
    case "resolved":
      return { backgroundColor: "#DCFCE7", color: "#15803D" };
    case "in_progress":
      return { backgroundColor: "#DBEAFE", color: "#1D4ED8" };
    case "rejected":
      return { backgroundColor: "#FEE2E2", color: "#B91C1C" };
    default:
      return { backgroundColor: "#FEF3C7", color: "#B45309" };
  }
};

const CATEGORY_LABELS: Record<string, string> = {
  food_quality: "Food Quality",
  food_quantity: "Food Quantity",
  cleanliness: "Cleanliness",
  staff_behavior: "Staff Behavior",
  meal_timing: "Meal Timing",
  payment: "Payment",
  other: "Other",
};

export default function AdminComplaintScreen() {
  const [messes, setMesses] = useState<Mess[]>([]);
  const [selectedMessId, setSelectedMessId] = useState("");
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [filter, setFilter] = useState("all");

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updatingId, setUpdatingId] = useState("");

  const [replyInputs, setReplyInputs] = useState<Record<string, string>>({});
  const [statusInputs, setStatusInputs] = useState<Record<string, string>>({});

  const loadMesses = useCallback(async () => {
    try {
      const response = await api.get("/messes");

      const data = response.data;
      const records: Mess[] = Array.isArray(data)
        ? data
        : data?.messes || data?.data?.messes || data?.data || [];

      setMesses(records);

      if (records.length > 0) {
        setSelectedMessId((previous) => {
          if (previous && records.some((mess) => mess._id === previous)) {
            return previous;
          }
          return records[0]._id;
        });
      } else {
        setSelectedMessId("");
        setComplaints([]);
      }
    } catch (error: any) {
      console.log("Load messes error:", error.response?.data || error.message);
      Alert.alert(
        "Error",
        error.response?.data?.message || "Unable to load messes.",
      );
    }
  }, []);

  const loadComplaints = useCallback(async (messId: string) => {
    if (!messId) {
      setComplaints([]);
      return;
    }

    try {
      const response = await api.get(`/complaints/mess/${messId}`);

      const data = response.data;
      const records = Array.isArray(data)
        ? data
        : data?.complaints || data?.data?.complaints || [];

      setComplaints(records);

      setStatusInputs((previous) => {
        const updated = { ...previous };

        records.forEach((item: Complaint) => {
          if (!updated[item._id]) {
            updated[item._id] = item.status;
          }
        });

        return updated;
      });

      setReplyInputs((previous) => {
        const updated = { ...previous };

        records.forEach((item: Complaint) => {
          if (updated[item._id] === undefined) {
            updated[item._id] = item.adminReply || "";
          }
        });

        return updated;
      });
    } catch (error: any) {
      console.log(
        "Load complaints error:",
        error.response?.data || error.message,
      );

      Alert.alert(
        "Error",
        error.response?.data?.message || "Unable to load complaints.",
      );
    }
  }, []);

  useEffect(() => {
    const initialize = async () => {
      setLoading(true);
      await loadMesses();
      setLoading(false);
    };

    initialize();
  }, [loadMesses]);

  useEffect(() => {
    if (selectedMessId) {
      loadComplaints(selectedMessId);
    }
  }, [selectedMessId, loadComplaints]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadMesses();

    if (selectedMessId) {
      await loadComplaints(selectedMessId);
    }

    setRefreshing(false);
  };

  const updateComplaint = async (complaint: Complaint) => {
    const status = statusInputs[complaint._id] || complaint.status;
    const adminReply = replyInputs[complaint._id] ?? "";

    if (!status) {
      Alert.alert("Error", "Please select a complaint status.");
      return;
    }

    if (adminReply.length > 2000) {
      Alert.alert("Invalid reply", "Reply cannot exceed 2000 characters.");
      return;
    }

    try {
      setUpdatingId(complaint._id);

      const response = await api.patch(`/complaints/${complaint._id}`, {
        status,
        adminReply: adminReply.trim(),
      });

      Alert.alert(
        "Success",
        response.data?.message || "Complaint updated successfully.",
      );

      await loadComplaints(selectedMessId);
    } catch (error: any) {
      console.log(
        "Update complaint error:",
        error.response?.data || error.message,
      );

      Alert.alert(
        "Update failed",
        error.response?.data?.message || "Unable to update complaint.",
      );
    } finally {
      setUpdatingId("");
    }
  };

  const filteredComplaints =
    filter === "all"
      ? complaints
      : complaints.filter((item) => item.status === filter);

  const pendingCount = complaints.filter(
    (item) => item.status === "pending",
  ).length;

  const resolvedCount = complaints.filter(
    (item) => item.status === "resolved",
  ).length;

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
          <Text style={styles.loadingText}>Loading complaints...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor="#6D4AFF"
          />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Complaint Management</Text>
          <Text style={styles.subtitle}>
            Review student complaints and manage their resolutions.
          </Text>
        </View>

        {/* Mess Selection */}
        <Text style={styles.label}>Select Mess</Text>

        {messes.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No mess found</Text>
            <Text style={styles.emptyText}>
              Create or assign a mess to your admin account first.
            </Text>
          </View>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.messScroll}
          >
            {messes.map((mess) => (
              <TouchableOpacity
                key={mess._id}
                style={[
                  styles.messButton,
                  selectedMessId === mess._id && styles.selectedMessButton,
                ]}
                onPress={() => setSelectedMessId(mess._id)}
              >
                <Text
                  style={[
                    styles.messButtonText,
                    selectedMessId === mess._id &&
                      styles.selectedMessButtonText,
                  ]}
                >
                  {mess.name}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        {/* Summary */}
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{complaints.length}</Text>
            <Text style={styles.statLabel}>Total</Text>
          </View>

          <View style={styles.statCard}>
            <Text style={[styles.statNumber, { color: "#D97706" }]}>
              {pendingCount}
            </Text>
            <Text style={styles.statLabel}>Pending</Text>
          </View>

          <View style={styles.statCard}>
            <Text style={[styles.statNumber, { color: "#15803D" }]}>
              {resolvedCount}
            </Text>
            <Text style={styles.statLabel}>Resolved</Text>
          </View>
        </View>

        {/* Filters */}
        <Text style={styles.sectionTitle}>Student Complaints</Text>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filterScroll}
        >
          {STATUSES.map((item) => (
            <TouchableOpacity
              key={item.value}
              style={[
                styles.filterButton,
                filter === item.value && styles.selectedFilter,
              ]}
              onPress={() => setFilter(item.value)}
            >
              <Text
                style={[
                  styles.filterText,
                  filter === item.value && styles.selectedFilterText,
                ]}
              >
                {item.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Complaints */}
        {!selectedMessId ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>
              Select a mess to view complaints.
            </Text>
          </View>
        ) : filteredComplaints.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyIcon}>📋</Text>
            <Text style={styles.emptyTitle}>No complaints found</Text>
            <Text style={styles.emptyText}>
              There are no complaints in this category.
            </Text>
          </View>
        ) : (
          filteredComplaints.map((item) => {
            const statusStyle = getStatusStyle(item.status);

            const studentName = item.student?.user?.name || "Student";
            const studentId = item.student?.studentId || "N/A";

            return (
              <View key={item._id} style={styles.complaintCard}>
                {/* Complaint Header */}
                <View style={styles.complaintTop}>
                  <Text style={styles.category}>
                    {CATEGORY_LABELS[item.category] || item.category}
                  </Text>

                  <View
                    style={[
                      styles.statusBadge,
                      { backgroundColor: statusStyle.backgroundColor },
                    ]}
                  >
                    <Text
                      style={[styles.statusText, { color: statusStyle.color }]}
                    >
                      {item.status.replace("_", " ").toUpperCase()}
                    </Text>
                  </View>
                </View>

                {/* Student Details */}
                <View style={styles.studentBox}>
                  <Text style={styles.studentName}>{studentName}</Text>
                  <Text style={styles.studentDetail}>
                    Student ID: {studentId}
                  </Text>

                  {!!item.student?.user?.email && (
                    <Text style={styles.studentDetail}>
                      Email: {item.student.user.email}
                    </Text>
                  )}

                  {!!item.student?.hostelName && (
                    <Text style={styles.studentDetail}>
                      Hostel: {item.student.hostelName}
                      {item.student.roomNumber
                        ? ` | Room: ${item.student.roomNumber}`
                        : ""}
                    </Text>
                  )}
                </View>

                {/* Complaint Details */}
                <Text style={styles.complaintSubject}>{item.subject}</Text>

                <Text style={styles.description}>{item.description}</Text>

                <Text style={styles.dateText}>
                  Submitted:{" "}
                  {new Date(item.createdAt).toLocaleDateString("en-IN")}
                </Text>

                {/* Existing Reply */}
                {!!item.adminReply?.trim() && (
                  <View style={styles.previousReply}>
                    <Text style={styles.replyHeading}>Previous Reply</Text>
                    <Text style={styles.replyText}>{item.adminReply}</Text>
                  </View>
                )}

                {/* Status Selection */}
                <Text style={styles.label}>Update Status</Text>

                <View style={styles.statusOptions}>
                  {STATUSES.filter((s) => s.value !== "all").map((status) => {
                    const selected =
                      (statusInputs[item._id] || item.status) === status.value;

                    return (
                      <TouchableOpacity
                        key={status.value}
                        style={[
                          styles.statusOption,
                          selected && styles.selectedStatusOption,
                        ]}
                        onPress={() =>
                          setStatusInputs((previous) => ({
                            ...previous,
                            [item._id]: status.value,
                          }))
                        }
                      >
                        <Text
                          style={[
                            styles.statusOptionText,
                            selected && styles.selectedStatusOptionText,
                          ]}
                        >
                          {status.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* Admin Reply */}
                <Text style={styles.label}>Reply to Student</Text>

                <TextInput
                  style={styles.replyInput}
                  placeholder="Write your response here..."
                  placeholderTextColor="#A09CAD"
                  multiline
                  textAlignVertical="top"
                  maxLength={2000}
                  value={replyInputs[item._id] ?? ""}
                  onChangeText={(value) =>
                    setReplyInputs((previous) => ({
                      ...previous,
                      [item._id]: value,
                    }))
                  }
                />

                <TouchableOpacity
                  style={[
                    styles.updateButton,
                    updatingId === item._id && styles.disabledButton,
                  ]}
                  disabled={updatingId === item._id}
                  onPress={() => updateComplaint(item)}
                >
                  {updatingId === item._id ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.updateButtonText}>
                      Save Status & Reply
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8F7FF",
  },

  content: {
    padding: 19,
    paddingBottom: 45,
  },

  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },

  loadingText: {
    color: "#858194",
    marginTop: 12,
    fontSize: 13,
  },

  header: {
    marginBottom: 22,
  },

  title: {
    fontSize: 23,
    fontWeight: "800",
    color: "#201D35",
  },

  subtitle: {
    fontSize: 13,
    color: "#858194",
    lineHeight: 20,
    marginTop: 7,
  },

  label: {
    fontSize: 13,
    fontWeight: "700",
    color: "#49465B",
    marginTop: 15,
    marginBottom: 9,
  },

  messScroll: {
    marginBottom: 18,
  },

  messButton: {
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 15,
    paddingVertical: 11,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#EAE7F2",
    marginRight: 8,
  },

  selectedMessButton: {
    backgroundColor: "#6D4AFF",
    borderColor: "#6D4AFF",
  },

  messButtonText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#625F73",
  },

  selectedMessButtonText: {
    color: "#FFFFFF",
  },

  statsRow: {
    flexDirection: "row",
    gap: 9,
    marginBottom: 25,
  },

  statCard: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderRadius: 13,
    paddingVertical: 16,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#EFEDF5",
  },

  statNumber: {
    fontSize: 23,
    fontWeight: "800",
    color: "#6D4AFF",
  },

  statLabel: {
    fontSize: 11,
    color: "#858194",
    marginTop: 5,
    fontWeight: "600",
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#302D43",
    marginBottom: 13,
  },

  filterScroll: {
    marginBottom: 15,
  },

  filterButton: {
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 9,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#EAE7F2",
    marginRight: 7,
  },

  selectedFilter: {
    backgroundColor: "#6D4AFF",
    borderColor: "#6D4AFF",
  },

  filterText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#625F73",
  },

  selectedFilterText: {
    color: "#FFFFFF",
  },

  emptyCard: {
    backgroundColor: "#FFFFFF",
    padding: 25,
    borderRadius: 15,
    alignItems: "center",
    marginTop: 10,
  },

  emptyIcon: {
    fontSize: 32,
    marginBottom: 8,
  },

  emptyTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: "#302D43",
  },

  emptyText: {
    fontSize: 12,
    color: "#858194",
    marginTop: 7,
    textAlign: "center",
    lineHeight: 18,
  },

  complaintCard: {
    backgroundColor: "#FFFFFF",
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#EFEDF5",
    marginBottom: 15,
  },

  complaintTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
  },

  category: {
    color: "#6D4AFF",
    fontSize: 12,
    fontWeight: "800",
  },

  statusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
  },

  statusText: {
    fontSize: 10,
    fontWeight: "800",
  },

  studentBox: {
    backgroundColor: "#F8F7FF",
    padding: 12,
    borderRadius: 10,
    marginTop: 14,
  },

  studentName: {
    fontSize: 14,
    fontWeight: "800",
    color: "#302D43",
  },

  studentDetail: {
    fontSize: 11,
    color: "#77758A",
    marginTop: 4,
  },

  complaintSubject: {
    fontSize: 16,
    fontWeight: "800",
    color: "#302D43",
    marginTop: 15,
  },

  description: {
    fontSize: 13,
    color: "#77758A",
    lineHeight: 20,
    marginTop: 7,
  },

  dateText: {
    fontSize: 11,
    color: "#A09CAD",
    marginTop: 11,
  },

  previousReply: {
    backgroundColor: "#F3F0FF",
    padding: 12,
    borderRadius: 10,
    marginTop: 14,
  },

  replyHeading: {
    fontSize: 12,
    fontWeight: "800",
    color: "#6D4AFF",
    marginBottom: 5,
  },

  replyText: {
    fontSize: 12,
    color: "#49465B",
    lineHeight: 19,
  },

  statusOptions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
  },

  statusOption: {
    paddingHorizontal: 10,
    paddingVertical: 9,
    backgroundColor: "#F5F3FA",
    borderRadius: 9,
    borderWidth: 1,
    borderColor: "#EAE7F2",
  },

  selectedStatusOption: {
    backgroundColor: "#6D4AFF",
    borderColor: "#6D4AFF",
  },

  statusOptionText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#625F73",
  },

  selectedStatusOptionText: {
    color: "#FFFFFF",
  },

  replyInput: {
    minHeight: 90,
    backgroundColor: "#FAF9FD",
    borderWidth: 1,
    borderColor: "#EAE7F2",
    borderRadius: 11,
    padding: 12,
    fontSize: 13,
    color: "#302D43",
  },

  updateButton: {
    backgroundColor: "#6D4AFF",
    height: 47,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 15,
  },

  disabledButton: {
    opacity: 0.6,
  },

  updateButtonText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800",
  },
});
