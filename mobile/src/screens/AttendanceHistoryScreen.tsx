import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import api from "../services/api";

type AttendanceRecord = {
  _id: string;
  date?: string;
  mealType?: string;
  meal?: {
    mealType?: string;
  };
  markedAt?: string;
  status?: string;
  method?: string;
};

const getMealType = (item: AttendanceRecord) =>
  (item.mealType || item.meal?.mealType || "other").toLowerCase();

const formatDate = (value?: string) => {
  if (!value) return "Date unavailable";

  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatTime = (value?: string) => {
  if (!value) return "Time unavailable";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Time unavailable";

  return date.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });
};

const mealLabel = (meal: string) =>
  meal.charAt(0).toUpperCase() + meal.slice(1);

export default function AttendanceHistoryScreen() {
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const fetchAttendance = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);

      setError("");

      const response = await api.get("/attendance/my");
      const data = response.data;

      const list = Array.isArray(data)
        ? data
        : data?.attendance ||
          data?.records ||
          data?.data?.attendance ||
          data?.data?.records ||
          [];

      setRecords(Array.isArray(list) ? list : []);
    } catch (err: any) {
      setError(
        err?.response?.data?.message ||
          "Unable to load attendance history. Please try again.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchAttendance();
  }, [fetchAttendance]);

  const summary = useMemo(() => {
    const presentRecords = records.filter(
      (item) => (item.status || "present").toLowerCase() === "present",
    );

    return {
      total: presentRecords.length,
      breakfast: presentRecords.filter(
        (item) => getMealType(item) === "breakfast",
      ).length,
      lunch: presentRecords.filter((item) => getMealType(item) === "lunch")
        .length,
      dinner: presentRecords.filter((item) => getMealType(item) === "dinner")
        .length,
    };
  }, [records]);

  const renderItem = ({ item }: { item: AttendanceRecord }) => {
    const meal = getMealType(item);

    return (
      <View style={styles.recordCard}>
        <View style={styles.recordTop}>
          <View>
            <Text style={styles.mealName}>{mealLabel(meal)}</Text>
            <Text style={styles.recordDate}>{formatDate(item.date)}</Text>
          </View>

          <View style={styles.presentBadge}>
            <Text style={styles.presentText}>
              {(item.status || "present").toLowerCase() === "present"
                ? "Present"
                : item.status}
            </Text>
          </View>
        </View>

        <View style={styles.recordFooter}>
          <Text style={styles.detailText}>
            Time: {formatTime(item.markedAt)}
          </Text>
          <Text style={styles.detailText}>Method: {item.method || "QR"}</Text>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <FlatList
        data={records}
        keyExtractor={(item, index) => item._id || String(index)}
        renderItem={renderItem}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => fetchAttendance(true)}
            tintColor="#6D4AFF"
          />
        }
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <View>
            <Text style={styles.heading}>Attendance History</Text>
            <Text style={styles.subtitle}>
              Track your daily mess attendance.
            </Text>

            <View style={styles.totalCard}>
              <Text style={styles.totalLabel}>Total Attendance</Text>
              <Text style={styles.totalNumber}>{summary.total}</Text>
              <Text style={styles.totalCaption}>Meals marked present</Text>
            </View>

            <View style={styles.summaryRow}>
              <View style={styles.summaryCard}>
                <Text style={styles.summaryEmoji}>🌅</Text>
                <Text style={styles.summaryNumber}>{summary.breakfast}</Text>
                <Text style={styles.summaryLabel}>Breakfast</Text>
              </View>

              <View style={styles.summaryCard}>
                <Text style={styles.summaryEmoji}>☀️</Text>
                <Text style={styles.summaryNumber}>{summary.lunch}</Text>
                <Text style={styles.summaryLabel}>Lunch</Text>
              </View>

              <View style={styles.summaryCard}>
                <Text style={styles.summaryEmoji}>🌙</Text>
                <Text style={styles.summaryNumber}>{summary.dinner}</Text>
                <Text style={styles.summaryLabel}>Dinner</Text>
              </View>
            </View>

            <Text style={styles.sectionTitle}>Recent Records</Text>

            {error ? (
              <View style={styles.messageCard}>
                <Text style={styles.errorText}>{error}</Text>
                <Text
                  style={styles.retryText}
                  onPress={() => fetchAttendance()}
                >
                  Tap here to retry
                </Text>
              </View>
            ) : null}

            {loading ? (
              <ActivityIndicator
                size="large"
                color="#6D4AFF"
                style={styles.loader}
              />
            ) : null}
          </View>
        }
        ListEmptyComponent={
          !loading && !error ? (
            <View style={styles.messageCard}>
              <Text style={styles.emptyTitle}>No attendance records yet</Text>
              <Text style={styles.emptyText}>
                Your scanned attendance will appear here.
              </Text>
            </View>
          ) : null
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F4FA",
  },
  listContent: {
    padding: 20,
    paddingBottom: 35,
  },
  heading: {
    fontSize: 26,
    fontWeight: "800",
    color: "#211B3A",
  },
  subtitle: {
    fontSize: 14,
    color: "#77728A",
    marginTop: 6,
    marginBottom: 20,
  },
  totalCard: {
    backgroundColor: "#6D4AFF",
    borderRadius: 20,
    padding: 22,
    marginBottom: 16,
  },
  totalLabel: {
    color: "#E8E1FF",
    fontSize: 14,
    fontWeight: "600",
  },
  totalNumber: {
    color: "#FFFFFF",
    fontSize: 42,
    fontWeight: "800",
    marginTop: 8,
  },
  totalCaption: {
    color: "#E8E1FF",
    fontSize: 13,
    marginTop: 2,
  },
  summaryRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 25,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderRadius: 15,
    paddingVertical: 15,
    alignItems: "center",
    elevation: 2,
  },
  summaryEmoji: {
    fontSize: 21,
  },
  summaryNumber: {
    fontSize: 22,
    fontWeight: "800",
    color: "#29233F",
    marginTop: 7,
  },
  summaryLabel: {
    fontSize: 11,
    color: "#77728A",
    marginTop: 4,
    textAlign: "center",
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: "800",
    color: "#29233F",
    marginBottom: 13,
  },
  recordCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 15,
    padding: 16,
    marginBottom: 12,
    elevation: 2,
  },
  recordTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  mealName: {
    fontSize: 16,
    fontWeight: "700",
    color: "#29233F",
  },
  recordDate: {
    fontSize: 13,
    color: "#77728A",
    marginTop: 5,
  },
  presentBadge: {
    backgroundColor: "#E6F7ED",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  presentText: {
    color: "#168447",
    fontSize: 12,
    fontWeight: "700",
  },
  recordFooter: {
    borderTopWidth: 1,
    borderTopColor: "#F0EEF5",
    marginTop: 13,
    paddingTop: 11,
    flexDirection: "row",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8,
  },
  detailText: {
    fontSize: 12,
    color: "#77728A",
  },
  messageCard: {
    backgroundColor: "#FFFFFF",
    padding: 20,
    borderRadius: 15,
    alignItems: "center",
    marginTop: 8,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#29233F",
  },
  emptyText: {
    fontSize: 13,
    color: "#77728A",
    marginTop: 7,
    textAlign: "center",
  },
  errorText: {
    color: "#C0392B",
    textAlign: "center",
  },
  retryText: {
    color: "#6D4AFF",
    fontWeight: "700",
    marginTop: 10,
  },
  loader: {
    marginVertical: 20,
  },
});
