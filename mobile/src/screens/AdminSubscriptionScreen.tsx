import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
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

type Student = {
  _id: string;
  studentId?: string;
  hostelName?: string;
  roomNumber?: string;
  status?: string;
  user?: {
    name?: string;
    email?: string;
    phone?: string;
  };
};

type Subscription = {
  _id: string;
  student?: Student;
  planName?: string;
  amount?: number;
  startDate?: string;
  endDate?: string;
  status?: string;
  effectiveStatus?: string;
  paymentStatus?: string;
  paymentMethod?: string;
  transactionId?: string;
};

type Mess = {
  _id: string;
  name: string;
  isActive?: boolean;
};

const getLocalDate = () => {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const getArray = (data: any, key: string): any[] => {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.[key])) return data[key];
  if (Array.isArray(data?.data?.[key])) return data.data[key];
  if (Array.isArray(data?.data)) return data.data;
  return [];
};

export default function AdminSubscriptionScreen({ navigation }: any) {
  const [messes, setMesses] = useState<Mess[]>([]);
  const [messId, setMessId] = useState("");

  const [students, setStudents] = useState<Student[]>([]);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);

  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);

  const [planName, setPlanName] = useState("Monthly Mess Subscription");
  const [amount, setAmount] = useState("");
  const [startDate, setStartDate] = useState(getLocalDate());
  const [paymentStatus, setPaymentStatus] = useState<"paid" | "unpaid">(
    "unpaid",
  );
  const [paymentMethod, setPaymentMethod] = useState("manual");
  const [transactionId, setTransactionId] = useState("");

  const [search, setSearch] = useState("");
  const [studentSearch, setStudentSearch] = useState("");
  const [filter, setFilter] = useState("all");

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [processingId, setProcessingId] = useState("");

  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"success" | "error">(
    "success",
  );

  const showMessage = (text: string, type: "success" | "error" = "success") => {
    setMessage(text);
    setMessageType(type);
  };

  const loadMesses = async () => {
    const response = await api.get("/messes");
    const list = getArray(response.data, "messes");

    setMesses(list);

    const activeMess = list.find((mess: Mess) => mess.isActive !== false);

    if (activeMess) {
      setMessId((previous) => previous || activeMess._id);
      return activeMess._id;
    }

    return "";
  };

  const loadData = useCallback(
    async (selectedMessId?: string) => {
      const currentMessId = selectedMessId || messId;

      if (!currentMessId) return;

      try {
        const [subscriptionResponse, studentResponse] = await Promise.all([
          api.get(
            `/admin/messes/${currentMessId}/subscriptions?page=1&limit=100`,
          ),
          api.get(`/admin/messes/${currentMessId}/students`),
        ]);

        const subscriptionList = getArray(
          subscriptionResponse.data,
          "subscriptions",
        );

        const studentList = getArray(studentResponse.data, "students");

        setSubscriptions(subscriptionList);
        setStudents(studentList);
      } catch (error: any) {
        console.error(
          "Subscription data loading error:",
          error.response?.data || error.message,
        );

        showMessage(
          error.response?.data?.message ||
            "Unable to load subscriptions or students.",
          "error",
        );
      }
    },
    [messId],
  );

  const initialize = async () => {
    try {
      setLoading(true);
      const firstMessId = await loadMesses();

      if (firstMessId) {
        setMessId(firstMessId);
        await loadData(firstMessId);
      } else {
        showMessage("No active mess found.", "error");
      }
    } catch (error: any) {
      console.error(
        "Initialization error:",
        error.response?.data || error.message,
      );
      showMessage(
        error.response?.data?.message || "Unable to load mess information.",
        "error",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    initialize();
  }, []);

  const onRefresh = async () => {
    try {
      setRefreshing(true);
      await loadData();
    } finally {
      setRefreshing(false);
    }
  };

  const resetForm = () => {
    setSelectedStudent(null);
    setPlanName("Monthly Mess Subscription");
    setAmount("");
    setStartDate(getLocalDate());
    setPaymentStatus("unpaid");
    setPaymentMethod("manual");
    setTransactionId("");
    setStudentSearch("");
  };

  const createSubscription = async () => {
    setMessage("");

    if (saving) return;

    if (!messId) {
      showMessage(
        "Mess information is not loaded. Refresh and try again.",
        "error",
      );
      return;
    }

    if (!selectedStudent?._id) {
      showMessage("Please select a student.", "error");
      return;
    }

    if (!planName.trim()) {
      showMessage("Please enter a subscription plan name.", "error");
      return;
    }

    const numericAmount = Number(amount);

    if (
      !amount.trim() ||
      !Number.isFinite(numericAmount) ||
      numericAmount <= 0
    ) {
      showMessage("Enter a valid amount greater than zero.", "error");
      return;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
      showMessage("Enter the start date in YYYY-MM-DD format.", "error");
      return;
    }

    const parsedDate = new Date(`${startDate}T00:00:00`);

    if (
      Number.isNaN(parsedDate.getTime()) ||
      getLocalDateFromDate(parsedDate) !== startDate
    ) {
      showMessage("Please enter a valid start date.", "error");
      return;
    }

    try {
      setSaving(true);

      const payload = {
        studentId: selectedStudent._id,
        planName: planName.trim(),
        amount: numericAmount,
        startDate,
        paymentStatus,
        paymentMethod,
        ...(transactionId.trim()
          ? { transactionId: transactionId.trim() }
          : {}),
      };

      console.log("Creating subscription:", {
        ...payload,
        studentId: selectedStudent._id,
      });

      const response = await api.post(
        `/admin/messes/${messId}/subscriptions`,
        payload,
      );

      showMessage(
        response.data?.message || "Subscription created successfully.",
        "success",
      );

      resetForm();
      await loadData(messId);
    } catch (error: any) {
      console.error(
        "Create subscription error:",
        error.response?.data || error.message,
      );

      showMessage(
        error.response?.data?.message ||
          error.message ||
          "Unable to create subscription.",
        "error",
      );
    } finally {
      setSaving(false);
    }
  };

  const markAsPaid = async (subscriptionId: string) => {
    try {
      setProcessingId(subscriptionId);
      setMessage("");

      const response = await api.patch(
        `/admin/messes/${messId}/subscriptions/${subscriptionId}/payment`,
        {
          paymentMethod: "manual",
        },
      );

      showMessage(
        response.data?.message || "Payment marked as paid.",
        "success",
      );

      await loadData(messId);
    } catch (error: any) {
      console.error(
        "Payment update error:",
        error.response?.data || error.message,
      );
      showMessage(
        error.response?.data?.message || "Unable to update payment.",
        "error",
      );
    } finally {
      setProcessingId("");
    }
  };

  const cancelSubscription = async (subscriptionId: string) => {
    try {
      setProcessingId(subscriptionId);
      setMessage("");

      const response = await api.patch(
        `/admin/messes/${messId}/subscriptions/${subscriptionId}/cancel`,
      );

      showMessage(
        response.data?.message || "Subscription cancelled.",
        "success",
      );

      await loadData(messId);
    } catch (error: any) {
      console.error(
        "Cancellation error:",
        error.response?.data || error.message,
      );
      showMessage(
        error.response?.data?.message || "Unable to cancel subscription.",
        "error",
      );
    } finally {
      setProcessingId("");
    }
  };

  const getLocalDateFromDate = (date: Date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  const getStudentName = (student?: Student) =>
    student?.user?.name || "Unknown Student";

  const filteredStudents = students.filter((student) => {
    const value = studentSearch.toLowerCase();

    return (
      getStudentName(student).toLowerCase().includes(value) ||
      (student.studentId || "").toLowerCase().includes(value) ||
      (student.user?.email || "").toLowerCase().includes(value)
    );
  });

  const filteredSubscriptions = subscriptions.filter((subscription) => {
    const status = (
      subscription.effectiveStatus ||
      subscription.status ||
      ""
    ).toLowerCase();

    const matchesFilter = filter === "all" || status === filter;

    const studentName = getStudentName(subscription.student).toLowerCase();
    const studentId = (subscription.student?.studentId || "").toLowerCase();

    const matchesSearch =
      studentName.includes(search.toLowerCase()) ||
      studentId.includes(search.toLowerCase()) ||
      (subscription.planName || "")
        .toLowerCase()
        .includes(search.toLowerCase()) ||
      (subscription.transactionId || "")
        .toLowerCase()
        .includes(search.toLowerCase());

    return matchesFilter && matchesSearch;
  });

  const activeCount = subscriptions.filter(
    (item) => item.effectiveStatus === "active",
  ).length;

  const pendingCount = subscriptions.filter(
    (item) => item.effectiveStatus === "pending",
  ).length;

  const expiredCount = subscriptions.filter(
    (item) => item.effectiveStatus === "expired",
  ).length;

  if (loading) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color="#6D28D9" />
        <Text style={styles.loadingText}>Loading subscriptions...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.heading}>Subscriptions</Text>
            <Text style={styles.subheading}>
              Manage student plans and payments
            </Text>
          </View>

          <TouchableOpacity style={styles.refreshButton} onPress={onRefresh}>
            <Text style={styles.refreshButtonText}>Refresh</Text>
          </TouchableOpacity>
        </View>

        {message ? (
          <View
            style={[
              styles.messageBox,
              messageType === "error"
                ? styles.errorMessage
                : styles.successMessage,
            ]}
          >
            <Text style={styles.messageText}>{message}</Text>
          </View>
        ) : null}

        <View style={styles.statsContainer}>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{subscriptions.length}</Text>
            <Text style={styles.statLabel}>Total</Text>
          </View>

          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{activeCount}</Text>
            <Text style={styles.statLabel}>Active</Text>
          </View>

          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{pendingCount}</Text>
            <Text style={styles.statLabel}>Pending</Text>
          </View>

          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{expiredCount}</Text>
            <Text style={styles.statLabel}>Expired</Text>
          </View>
        </View>

        {/* CREATE SUBSCRIPTION */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Create Subscription</Text>

          <Text style={styles.label}>Select Mess</Text>

          {messes.map((mess) => (
            <TouchableOpacity
              key={mess._id}
              style={[
                styles.optionButton,
                messId === mess._id && styles.selectedOption,
              ]}
              onPress={async () => {
                setMessId(mess._id);
                setSelectedStudent(null);
                await loadData(mess._id);
              }}
            >
              <Text
                style={[
                  styles.optionText,
                  messId === mess._id && styles.selectedOptionText,
                ]}
              >
                {mess.name}
              </Text>
            </TouchableOpacity>
          ))}

          <Text style={styles.label}>Search Student</Text>

          <TextInput
            style={styles.input}
            placeholder="Search name, student ID or email"
            placeholderTextColor="#999"
            value={studentSearch}
            onChangeText={setStudentSearch}
          />

          <View style={styles.studentList}>
            {filteredStudents.length === 0 ? (
              <Text style={styles.emptyText}>No students found.</Text>
            ) : (
              filteredStudents.slice(0, 30).map((student) => (
                <TouchableOpacity
                  key={student._id}
                  style={[
                    styles.studentOption,
                    selectedStudent?._id === student._id &&
                      styles.selectedStudent,
                  ]}
                  onPress={() => setSelectedStudent(student)}
                >
                  <View style={styles.studentInfo}>
                    <Text style={styles.studentName}>
                      {getStudentName(student)}
                    </Text>
                    <Text style={styles.studentDetails}>
                      ID: {student.studentId || "N/A"} | Room:{" "}
                      {student.roomNumber || "N/A"}
                    </Text>
                    <Text style={styles.studentDetails}>
                      {student.user?.email || ""}
                    </Text>
                  </View>

                  <Text style={styles.selectMark}>
                    {selectedStudent?._id === student._id ? "✓" : "Select"}
                  </Text>
                </TouchableOpacity>
              ))
            )}
          </View>

          {selectedStudent && (
            <View style={styles.selectedStudentBox}>
              <Text style={styles.selectedStudentText}>
                Selected: {getStudentName(selectedStudent)} (
                {selectedStudent.studentId || "No ID"})
              </Text>
            </View>
          )}

          <Text style={styles.label}>Plan Name</Text>
          <TextInput
            style={styles.input}
            placeholder="Monthly Mess Subscription"
            placeholderTextColor="#999"
            value={planName}
            onChangeText={setPlanName}
          />

          <Text style={styles.label}>Amount (INR)</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter amount"
            placeholderTextColor="#999"
            keyboardType="numeric"
            value={amount}
            onChangeText={setAmount}
          />

          <Text style={styles.label}>Start Date (YYYY-MM-DD)</Text>
          <TextInput
            style={styles.input}
            placeholder="2026-12-28"
            placeholderTextColor="#999"
            value={startDate}
            onChangeText={setStartDate}
          />

          <Text style={styles.label}>Payment Status</Text>
          <View style={styles.row}>
            <TouchableOpacity
              style={[
                styles.choiceButton,
                paymentStatus === "unpaid" && styles.selectedChoice,
              ]}
              onPress={() => setPaymentStatus("unpaid")}
            >
              <Text
                style={[
                  styles.choiceText,
                  paymentStatus === "unpaid" && styles.selectedChoiceText,
                ]}
              >
                Unpaid
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.choiceButton,
                paymentStatus === "paid" && styles.selectedChoice,
              ]}
              onPress={() => setPaymentStatus("paid")}
            >
              <Text
                style={[
                  styles.choiceText,
                  paymentStatus === "paid" && styles.selectedChoiceText,
                ]}
              >
                Paid
              </Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.label}>Payment Method</Text>
          <View style={styles.row}>
            {["manual", "cash", "upi", "bank"].map((method) => (
              <TouchableOpacity
                key={method}
                style={[
                  styles.methodButton,
                  paymentMethod === method && styles.selectedChoice,
                ]}
                onPress={() => setPaymentMethod(method)}
              >
                <Text
                  style={[
                    styles.choiceText,
                    paymentMethod === method && styles.selectedChoiceText,
                  ]}
                >
                  {method.toUpperCase()}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.label}>Transaction ID (Optional)</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter transaction ID"
            placeholderTextColor="#999"
            value={transactionId}
            onChangeText={setTransactionId}
          />

          <TouchableOpacity
            style={[styles.createButton, saving && styles.disabledButton]}
            disabled={saving}
            activeOpacity={0.8}
            onPress={createSubscription}
          >
            {saving ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.createButtonText}>Create Subscription</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* SUBSCRIPTION LIST */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>All Subscriptions</Text>

          <TextInput
            style={styles.input}
            placeholder="Search subscriptions"
            placeholderTextColor="#999"
            value={search}
            onChangeText={setSearch}
          />

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.filterScroll}
          >
            {["all", "active", "pending", "expired", "cancelled"].map(
              (item) => (
                <TouchableOpacity
                  key={item}
                  style={[
                    styles.filterButton,
                    filter === item && styles.selectedFilter,
                  ]}
                  onPress={() => setFilter(item)}
                >
                  <Text
                    style={[
                      styles.filterText,
                      filter === item && styles.selectedFilterText,
                    ]}
                  >
                    {item.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ),
            )}
          </ScrollView>

          {filteredSubscriptions.length === 0 ? (
            <Text style={styles.emptyText}>No subscriptions found.</Text>
          ) : (
            filteredSubscriptions.map((subscription) => {
              const status =
                subscription.effectiveStatus ||
                subscription.status ||
                "unknown";

              return (
                <View key={subscription._id} style={styles.subscriptionCard}>
                  <View style={styles.subscriptionHeader}>
                    <Text style={styles.studentName}>
                      {getStudentName(subscription.student)}
                    </Text>

                    <Text style={styles.amountText}>
                      ₹{subscription.amount ?? 0}
                    </Text>
                  </View>

                  <Text style={styles.subscriptionDetails}>
                    Student ID: {subscription.student?.studentId || "N/A"}
                  </Text>

                  <Text style={styles.subscriptionDetails}>
                    Plan: {subscription.planName || "Monthly Plan"}
                  </Text>

                  <Text style={styles.subscriptionDetails}>
                    Start:{" "}
                    {subscription.startDate
                      ? new Date(subscription.startDate).toLocaleDateString()
                      : "N/A"}
                  </Text>

                  <Text style={styles.subscriptionDetails}>
                    End:{" "}
                    {subscription.endDate
                      ? new Date(subscription.endDate).toLocaleDateString()
                      : "N/A"}
                  </Text>

                  <View style={styles.statusRow}>
                    <Text style={styles.statusLabel}>Status:</Text>
                    <Text
                      style={[
                        styles.statusValue,
                        status === "active"
                          ? styles.activeStatus
                          : status === "pending"
                            ? styles.pendingStatus
                            : styles.otherStatus,
                      ]}
                    >
                      {status.toUpperCase()}
                    </Text>
                  </View>

                  <Text style={styles.subscriptionDetails}>
                    Payment:{" "}
                    {(subscription.paymentStatus || "unpaid").toUpperCase()}
                  </Text>

                  {subscription.transactionId ? (
                    <Text style={styles.subscriptionDetails}>
                      Transaction: {subscription.transactionId}
                    </Text>
                  ) : null}

                  <View style={styles.actionRow}>
                    {subscription.paymentStatus !== "paid" &&
                      status !== "cancelled" && (
                        <TouchableOpacity
                          style={styles.paidButton}
                          disabled={processingId === subscription._id}
                          onPress={() => markAsPaid(subscription._id)}
                        >
                          <Text style={styles.actionButtonText}>
                            {processingId === subscription._id
                              ? "Please wait..."
                              : "Mark Paid"}
                          </Text>
                        </TouchableOpacity>
                      )}

                    {status !== "cancelled" && (
                      <TouchableOpacity
                        style={styles.cancelButton}
                        disabled={processingId === subscription._id}
                        onPress={() => cancelSubscription(subscription._id)}
                      >
                        <Text style={styles.actionButtonText}>Cancel</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              );
            })
          )}
        </View>

        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.backButtonText}>Back</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F3FF",
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F5F3FF",
  },
  loadingText: {
    marginTop: 12,
    color: "#6B7280",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 18,
  },
  heading: {
    fontSize: 25,
    fontWeight: "800",
    color: "#25134A",
  },
  subheading: {
    color: "#77718B",
    marginTop: 4,
    fontSize: 13,
  },
  refreshButton: {
    backgroundColor: "#E9D5FF",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },
  refreshButtonText: {
    color: "#6D28D9",
    fontWeight: "700",
  },
  messageBox: {
    padding: 13,
    borderRadius: 10,
    marginBottom: 15,
  },
  successMessage: {
    backgroundColor: "#DCFCE7",
  },
  errorMessage: {
    backgroundColor: "#FEE2E2",
  },
  messageText: {
    color: "#222222",
    fontWeight: "600",
    fontSize: 13,
  },
  statsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 16,
  },
  statCard: {
    flex: 1,
    minWidth: "22%",
    backgroundColor: "#FFFFFF",
    padding: 13,
    borderRadius: 12,
    alignItems: "center",
    elevation: 2,
  },
  statNumber: {
    fontSize: 21,
    fontWeight: "800",
    color: "#6D28D9",
  },
  statLabel: {
    fontSize: 11,
    color: "#77718B",
    marginTop: 4,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: "800",
    color: "#25134A",
    marginBottom: 16,
  },
  label: {
    color: "#39304F",
    fontSize: 13,
    fontWeight: "700",
    marginTop: 14,
    marginBottom: 7,
  },
  input: {
    backgroundColor: "#FAFAFC",
    borderWidth: 1,
    borderColor: "#E5E1EE",
    borderRadius: 10,
    paddingHorizontal: 13,
    paddingVertical: 12,
    color: "#222222",
    fontSize: 14,
  },
  optionButton: {
    borderWidth: 1,
    borderColor: "#E5E1EE",
    padding: 12,
    borderRadius: 9,
    marginBottom: 7,
  },
  selectedOption: {
    borderColor: "#7C3AED",
    backgroundColor: "#F3E8FF",
  },
  optionText: {
    color: "#49415B",
    fontWeight: "600",
  },
  selectedOptionText: {
    color: "#6D28D9",
  },
  studentList: {
    maxHeight: 240,
    marginTop: 8,
  },
  studentOption: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 11,
    borderWidth: 1,
    borderColor: "#EAE7F0",
    borderRadius: 10,
    marginBottom: 7,
  },
  selectedStudent: {
    borderColor: "#7C3AED",
    backgroundColor: "#F5F0FF",
  },
  studentInfo: {
    flex: 1,
  },
  studentName: {
    color: "#25134A",
    fontWeight: "800",
    fontSize: 14,
  },
  studentDetails: {
    color: "#77718B",
    fontSize: 11,
    marginTop: 3,
  },
  selectMark: {
    color: "#6D28D9",
    fontWeight: "800",
    marginLeft: 8,
  },
  selectedStudentBox: {
    backgroundColor: "#EDE9FE",
    padding: 11,
    borderRadius: 9,
    marginTop: 8,
  },
  selectedStudentText: {
    color: "#5B21B6",
    fontWeight: "700",
    fontSize: 12,
  },
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  choiceButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#DDD6E8",
    padding: 12,
    borderRadius: 9,
    alignItems: "center",
  },
  selectedChoice: {
    backgroundColor: "#6D28D9",
    borderColor: "#6D28D9",
  },
  choiceText: {
    color: "#514766",
    fontSize: 12,
    fontWeight: "700",
  },
  selectedChoiceText: {
    color: "#FFFFFF",
  },
  methodButton: {
    flex: 1,
    minWidth: "20%",
    borderWidth: 1,
    borderColor: "#DDD6E8",
    padding: 10,
    borderRadius: 9,
    alignItems: "center",
  },
  createButton: {
    backgroundColor: "#6D28D9",
    padding: 15,
    borderRadius: 11,
    alignItems: "center",
    marginTop: 22,
  },
  disabledButton: {
    opacity: 0.6,
  },
  createButtonText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 15,
  },
  filterScroll: {
    marginTop: 12,
    marginBottom: 14,
  },
  filterButton: {
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 20,
    backgroundColor: "#F1EDF7",
    marginRight: 7,
  },
  selectedFilter: {
    backgroundColor: "#6D28D9",
  },
  filterText: {
    color: "#625A70",
    fontSize: 11,
    fontWeight: "700",
  },
  selectedFilterText: {
    color: "#FFFFFF",
  },
  subscriptionCard: {
    borderWidth: 1,
    borderColor: "#EAE7F0",
    borderRadius: 12,
    padding: 13,
    marginBottom: 11,
  },
  subscriptionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  amountText: {
    color: "#6D28D9",
    fontWeight: "900",
    fontSize: 17,
  },
  subscriptionDetails: {
    color: "#716A80",
    fontSize: 12,
    marginTop: 5,
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 8,
  },
  statusLabel: {
    color: "#716A80",
    fontSize: 12,
    marginRight: 7,
  },
  statusValue: {
    fontSize: 11,
    fontWeight: "900",
  },
  activeStatus: {
    color: "#15803D",
  },
  pendingStatus: {
    color: "#D97706",
  },
  otherStatus: {
    color: "#6B7280",
  },
  actionRow: {
    flexDirection: "row",
    gap: 9,
    marginTop: 13,
  },
  paidButton: {
    backgroundColor: "#15803D",
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderRadius: 8,
  },
  cancelButton: {
    backgroundColor: "#DC2626",
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderRadius: 8,
  },
  actionButtonText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "800",
  },
  emptyText: {
    color: "#8A8497",
    textAlign: "center",
    padding: 18,
    fontSize: 13,
  },
  backButton: {
    backgroundColor: "#E9D5FF",
    padding: 14,
    borderRadius: 10,
    alignItems: "center",
  },
  backButtonText: {
    color: "#6D28D9",
    fontWeight: "800",
  },
});
