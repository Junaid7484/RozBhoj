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

type MealType = "breakfast" | "lunch" | "dinner";

type AttendanceRecord = {
  _id: string;
  student?: {
    studentId?: string;
    hostelName?: string;
    roomNumber?: string;
    user?: {
      name?: string;
      email?: string;
    };
  };
  mealType?: MealType;
  meal?: {
    mealType?: MealType;
  };
  date: string;
  markedAt?: string;
  method?: string;
  status?: string;
};

const mealFilters = [
  { label: "All", value: "all" },
  { label: "Breakfast", value: "breakfast" },
  { label: "Lunch", value: "lunch" },
  { label: "Dinner", value: "dinner" },
];

const getToday = () => {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const formatTime = (value?: string) => {
  if (!value) return "Not available";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  });
};

export default function StaffAttendanceScreen() {
  const [messId, setMessId] = useState("");
  const [messName, setMessName] = useState("");
  const [date, setDate] = useState(getToday());
  const [selectedMeal, setSelectedMeal] = useState("all");

  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [summary, setSummary] = useState({
    breakfast: 0,
    lunch: 0,
    dinner: 0,
    total: 0,
  });

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadAttendance = useCallback(async () => {
    try {
      let assignedMessId = messId;

      if (!assignedMessId) {
        const profileResponse = await api.get("/staff/me");
        const mess = profileResponse.data?.mess;

        assignedMessId = String(mess?._id || mess?.id || "");

        if (!assignedMessId) {
          throw new Error("Assigned mess not found.");
        }

        setMessId(assignedMessId);
        setMessName(mess?.name || "My Mess");
      }

      const params: Record<string, string> = { date };

      if (selectedMeal !== "all") {
        params.mealType = selectedMeal;
      }

      const response = await api.get(`/attendance/mess/${assignedMessId}`, {
        params,
      });

      const data = response.data;

      setAttendance(Array.isArray(data?.attendance) ? data.attendance : []);

      setSummary({
        breakfast: Number(data?.summary?.breakfast || 0),
        lunch: Number(data?.summary?.lunch || 0),
        dinner: Number(data?.summary?.dinner || 0),
        total: Number(data?.summary?.total ?? data?.count ?? 0),
      });

      if (data?.mess && typeof data.mess === "string") {
        setMessName(data.mess);
      }
    } catch (error: any) {
      Alert.alert(
        "Attendance Error",
        error?.response?.data?.message ||
          error?.message ||
          "Unable to load attendance records.",
      );
      setAttendance([]);
    }
  }, [messId, date, selectedMeal]);

  useEffect(() => {
    const initialize = async () => {
      setLoading(true);
      await loadAttendance();
      setLoading(false);
    };

    initialize();
  }, [loadAttendance]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadAttendance();
    setRefreshing(false);
  };

  const handleDateChange = (value: string) => {
    setDate(value);
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color="#6D4AFF" />
        <Text style={styles.loadingText}>Loading attendance records...</Text>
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
            colors={["#6D4AFF"]}
          />
        }
      >
        <View style={styles.header}>
          <Text style={styles.heading}>Attendance Records</Text>
          <Text style={styles.subtitle}>
            Monitor student meal attendance at your mess.
          </Text>
        </View>

        <View style={styles.messCard}>
          <Text style={styles.messLabel}>ASSIGNED MESS</Text>
          <Text style={styles.messName}>{messName || "My Mess"}</Text>
        </View>

        {/* Date Filter */}
        <Text style={styles.sectionTitle}>Select Date</Text>

        <TextInput
          style={styles.dateInput}
          value={date}
          onChangeText={handleDateChange}
          placeholder="YYYY-MM-DD"
          placeholderTextColor="#9CA3AF"
          keyboardType="numbers-and-punctuation"
          maxLength={10}
        />

        <TouchableOpacity
          style={styles.applyButton}
          onPress={handleRefresh}
          disabled={refreshing}
        >
          <Text style={styles.applyButtonText}>Apply Filters</Text>
        </TouchableOpacity>

        {/* Summary */}
        <Text style={styles.sectionTitle}>Attendance Summary</Text>

        <View style={styles.summaryGrid}>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryNumber}>{summary.total}</Text>
            <Text style={styles.summaryLabel}>Total</Text>
          </View>

          <View style={styles.summaryCard}>
            <Text style={styles.summaryNumber}>{summary.breakfast}</Text>
            <Text style={styles.summaryLabel}>Breakfast</Text>
          </View>

          <View style={styles.summaryCard}>
            <Text style={styles.summaryNumber}>{summary.lunch}</Text>
            <Text style={styles.summaryLabel}>Lunch</Text>
          </View>

          <View style={styles.summaryCard}>
            <Text style={styles.summaryNumber}>{summary.dinner}</Text>
            <Text style={styles.summaryLabel}>Dinner</Text>
          </View>
        </View>

        {/* Meal Filters */}
        <Text style={styles.sectionTitle}>Filter by Meal</Text>

        <View style={styles.filterContainer}>
          {mealFilters.map((filter) => {
            const active = selectedMeal === filter.value;

            return (
              <TouchableOpacity
                key={filter.value}
                style={[
                  styles.filterButton,
                  active && styles.filterButtonActive,
                ]}
                onPress={() => setSelectedMeal(filter.value)}
              >
                <Text
                  style={[styles.filterText, active && styles.filterTextActive]}
                >
                  {filter.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Attendance List */}
        <Text style={styles.sectionTitle}>
          Student Attendance ({attendance.length})
        </Text>

        {attendance.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No Attendance Found</Text>
            <Text style={styles.emptyText}>
              No student attendance records were found for this date and meal
              selection.
            </Text>
          </View>
        ) : (
          attendance.map((record, index) => {
            const studentName = record.student?.user?.name || "Unknown Student";

            const studentId = record.student?.studentId || "N/A";

            const mealType =
              record.mealType || record.meal?.mealType || "unknown";

            return (
              <View key={record._id || String(index)} style={styles.recordCard}>
                <View style={styles.recordHeader}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>
                      {studentName.charAt(0).toUpperCase()}
                    </Text>
                  </View>

                  <View style={styles.studentInfo}>
                    <Text style={styles.studentName}>{studentName}</Text>
                    <Text style={styles.studentId}>ID: {studentId}</Text>
                  </View>

                  <View style={styles.presentBadge}>
                    <Text style={styles.presentText}>Present</Text>
                  </View>
                </View>

                <View style={styles.recordDivider} />

                <View style={styles.recordDetailRow}>
                  <Text style={styles.detailLabel}>Meal</Text>
                  <Text style={styles.detailValue}>
                    {mealType.charAt(0).toUpperCase() + mealType.slice(1)}
                  </Text>
                </View>

                <View style={styles.recordDetailRow}>
                  <Text style={styles.detailLabel}>Room</Text>
                  <Text style={styles.detailValue}>
                    {record.student?.roomNumber || "N/A"}
                  </Text>
                </View>

                <View style={styles.recordDetailRow}>
                  <Text style={styles.detailLabel}>Marked At</Text>
                  <Text style={styles.detailValue}>
                    {formatTime(record.markedAt)}
                  </Text>
                </View>

                <View style={styles.recordDetailRow}>
                  <Text style={styles.detailLabel}>Method</Text>
                  <Text style={styles.detailValue}>
                    {record.method || "QR"}
                  </Text>
                </View>
              </View>
            );
          })
        )}

        <Text style={styles.footer}>RozBhoj · Mess Management System</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F4FA",
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F5F4FA",
  },
  loadingText: {
    color: "#858197",
    marginTop: 12,
  },
  content: {
    padding: 20,
    paddingBottom: 35,
  },
  header: {
    marginBottom: 22,
  },
  heading: {
    fontSize: 26,
    fontWeight: "900",
    color: "#24213A",
  },
  subtitle: {
    fontSize: 13,
    color: "#858197",
    marginTop: 7,
    lineHeight: 20,
  },
  messCard: {
    backgroundColor: "#EDE8FF",
    padding: 18,
    borderRadius: 16,
    marginBottom: 23,
  },
  messLabel: {
    color: "#6D4AFF",
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 1,
  },
  messName: {
    color: "#3D287F",
    fontSize: 18,
    fontWeight: "900",
    marginTop: 7,
  },
  sectionTitle: {
    color: "#24213A",
    fontSize: 17,
    fontWeight: "900",
    marginTop: 20,
    marginBottom: 12,
  },
  dateInput: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E5E1EF",
    borderRadius: 12,
    padding: 14,
    color: "#29263D",
    fontSize: 15,
  },
  applyButton: {
    backgroundColor: "#6D4AFF",
    padding: 14,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 10,
  },
  applyButtonText: {
    color: "#FFFFFF",
    fontWeight: "800",
  },
  summaryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  summaryCard: {
    width: "48%",
    flexGrow: 1,
    backgroundColor: "#FFFFFF",
    padding: 17,
    borderRadius: 14,
    alignItems: "center",
  },
  summaryNumber: {
    color: "#6D4AFF",
    fontSize: 25,
    fontWeight: "900",
  },
  summaryLabel: {
    color: "#858197",
    fontSize: 12,
    fontWeight: "700",
    marginTop: 5,
  },
  filterContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  filterButton: {
    paddingHorizontal: 13,
    paddingVertical: 10,
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E5E1EF",
  },
  filterButtonActive: {
    backgroundColor: "#6D4AFF",
    borderColor: "#6D4AFF",
  },
  filterText: {
    color: "#625D75",
    fontSize: 12,
    fontWeight: "700",
  },
  filterTextActive: {
    color: "#FFFFFF",
  },
  recordCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#ECEAF2",
  },
  recordHeader: {
    flexDirection: "row",
    alignItems: "center",
  },
  avatar: {
    width: 43,
    height: 43,
    borderRadius: 22,
    backgroundColor: "#EDE8FF",
    justifyContent: "center",
    alignItems: "center",
  },
  avatarText: {
    color: "#6D4AFF",
    fontSize: 18,
    fontWeight: "900",
  },
  studentInfo: {
    flex: 1,
    marginLeft: 12,
  },
  studentName: {
    color: "#29263D",
    fontSize: 14,
    fontWeight: "900",
  },
  studentId: {
    color: "#858197",
    fontSize: 11,
    marginTop: 4,
  },
  presentBadge: {
    backgroundColor: "#DCFCE7",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
  },
  presentText: {
    color: "#15803D",
    fontSize: 10,
    fontWeight: "900",
  },
  recordDivider: {
    height: 1,
    backgroundColor: "#F0EEF5",
    marginVertical: 13,
  },
  recordDetailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 5,
  },
  detailLabel: {
    color: "#858197",
    fontSize: 12,
  },
  detailValue: {
    color: "#29263D",
    fontSize: 12,
    fontWeight: "700",
  },
  emptyCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 15,
    padding: 25,
    alignItems: "center",
  },
  emptyTitle: {
    color: "#29263D",
    fontWeight: "900",
    fontSize: 16,
  },
  emptyText: {
    color: "#858197",
    fontSize: 12,
    lineHeight: 19,
    textAlign: "center",
    marginTop: 8,
  },
  footer: {
    textAlign: "center",
    color: "#A09BAD",
    fontSize: 11,
    marginTop: 25,
  },
});
