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

import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import * as FileSystem from "expo-file-system/legacy";

import api from "../services/api";

type StudentAnalytics = {
  studentId?: string;
  student?: {
    _id?: string;
    studentId?: string;
    user?: {
      name?: string;
      email?: string;
    };
    roomNumber?: string;
    hostelName?: string;
  };
  name?: string;
  attendancePercentage?: number;
  percentage?: number;
  expectedMeals?: number;
  presentMeals?: number;
  breakfast?: number;
  lunch?: number;
  dinner?: number;
  lowAttendance?: boolean;
};

type AnalyticsData = {
  summary?: {
    totalStudents?: number;
    studentsWithEligibleMeals?: number;
    lowAttendanceStudents?: number;
    totalExpectedMeals?: number;
    totalPresentMeals?: number;
    averageAttendance?: number;
  };
  pagination?: {
    page?: number;
    pages?: number;
    total?: number;
  };
  students?: StudentAnalytics[];
};

const getToday = () => {
  const date = new Date();

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const getMonthStart = () => {
  const date = new Date();
  date.setDate(1);

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");

  return `${year}-${month}-01`;
};

export default function AdminStudentAnalyticsScreen() {
  const [messId, setMessId] = useState("");
  const [analytics, setAnalytics] = useState<AnalyticsData>({});

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [exporting, setExporting] = useState(false);

  const [startDate, setStartDate] = useState(getMonthStart());
  const [endDate, setEndDate] = useState(getToday());
  const [threshold, setThreshold] = useState("75");
  const [search, setSearch] = useState("");

  const [page, setPage] = useState(1);

  // Student information helpers.
  const getStudentName = (item: StudentAnalytics) =>
    item.student?.user?.name || item.name || "Unknown Student";

  const getStudentId = (item: StudentAnalytics) =>
    item.student?.studentId || item.studentId || "N/A";

  const getPercentage = (item: StudentAnalytics) =>
    Number(item.attendancePercentage ?? item.percentage ?? 0);

  const getStudentKey = (item: StudentAnalytics, index: number) =>
    item.student?._id || item.studentId || String(index);

  const isLowAttendance = (item: StudentAnalytics) => {
    const percentage = getPercentage(item);

    return item.lowAttendance ?? percentage < Number(threshold || 75);
  };

  // Load attendance analytics.
  const loadAnalytics = useCallback(
    async (selectedPage = 1, showLoader = true) => {
      try {
        if (showLoader) {
          setLoading(true);
        }

        let currentMessId = messId;

        // Automatically find the admin's active mess.
        if (!currentMessId) {
          const messResponse = await api.get("/messes");

          const messes =
            messResponse.data?.messes || messResponse.data?.data?.messes || [];

          const activeMess = messes.find(
            (item: any) => item.isActive !== false,
          );

          if (!activeMess?._id) {
            setAnalytics({});
            Alert.alert("No Mess Found", "Create or activate a mess first.");
            return;
          }

          currentMessId = activeMess._id;
          setMessId(currentMessId);
        }

        const response = await api.get(
          `/attendance/analytics/${currentMessId}`,
          {
            params: {
              startDate,
              endDate,
              lowAttendanceThreshold: threshold,
              page: selectedPage,
              limit: 50,
              search: search.trim(),
            },
          },
        );

        setAnalytics(response.data);
        setPage(selectedPage);
      } catch (error: any) {
        console.error(
          "Student analytics error:",
          error.response?.data || error.message,
        );

        Alert.alert(
          "Error",
          error.response?.data?.message ||
            "Unable to load student attendance analytics.",
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [messId, startDate, endDate, threshold, search],
  );

  useEffect(() => {
    loadAnalytics(1);
  }, []);

  // Validate filters.
  const applyFilters = () => {
    if (!startDate || !endDate) {
      Alert.alert("Validation", "Please enter both dates.");
      return;
    }

    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(startDate) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(endDate)
    ) {
      Alert.alert("Invalid Date", "Use YYYY-MM-DD format.");
      return;
    }

    if (startDate > endDate) {
      Alert.alert("Invalid Date Range", "Start date cannot be after end date.");
      return;
    }

    const value = Number(threshold);

    if (!Number.isFinite(value) || value < 0 || value > 100) {
      Alert.alert(
        "Invalid Threshold",
        "Attendance threshold must be between 0 and 100.",
      );
      return;
    }

    loadAnalytics(1);
  };

  // Pull to refresh.
  const onRefresh = () => {
    setRefreshing(true);
    loadAnalytics(page, false);
  };

  // Fetch all pages for exports.
  const fetchAllStudents = async (): Promise<StudentAnalytics[]> => {
    if (!messId) {
      throw new Error("Mess information is not available.");
    }

    const allStudents: StudentAnalytics[] = [];

    let currentPage = 1;
    let totalPages = 1;

    do {
      const response = await api.get(`/attendance/analytics/${messId}`, {
        params: {
          startDate,
          endDate,
          lowAttendanceThreshold: threshold,
          page: currentPage,
          limit: 100,
          search: search.trim(),
        },
      });

      const data = response.data;

      allStudents.push(...(data.students || []));

      totalPages = data.pagination?.pages || 1;
      currentPage += 1;
    } while (currentPage <= totalPages);

    return allStudents;
  };

  // CSV escaping and Excel formula protection.
  const escapeCSV = (value: any) => {
    let text = String(value ?? "");

    if (/^[=+\-@\t\r]/.test(text)) {
      text = `'${text}`;
    }

    return `"${text.replace(/"/g, '""')}"`;
  };

  // HTML escaping for PDF.
  const escapeHTML = (value: any) =>
    String(value ?? "").replace(/[&<>"']/g, (character) => {
      const entities: Record<string, string> = {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      };

      return entities[character];
    });

  // Export CSV.
  const exportCSV = async () => {
    try {
      setExporting(true);

      const allStudents = await fetchAllStudents();

      if (!allStudents.length) {
        Alert.alert("No Data", "There are no student records to export.");
        return;
      }

      const headers = [
        "Student Name",
        "Student ID",
        "Room",
        "Expected Meals",
        "Present Meals",
        "Attendance Percentage",
        "Breakfast",
        "Lunch",
        "Dinner",
        "Attendance Status",
      ];

      const rows = allStudents.map((item) => {
        const percentage = getPercentage(item);
        const low = isLowAttendance(item);

        return [
          getStudentName(item),
          getStudentId(item),
          item.student?.roomNumber || "N/A",
          item.expectedMeals ?? 0,
          item.presentMeals ?? 0,
          `${percentage.toFixed(1)}%`,
          item.breakfast ?? 0,
          item.lunch ?? 0,
          item.dinner ?? 0,
          low ? "Low Attendance" : "Good Attendance",
        ];
      });

      const csvContent = [
        headers.map(escapeCSV).join(","),
        ...rows.map((row) => row.map(escapeCSV).join(",")),
      ].join("\n");

      const directory = FileSystem.cacheDirectory;

      if (!directory) {
        throw new Error("File storage is not available.");
      }

      const fileUri = `${directory}RozBhoj_Student_Analytics.csv`;

      // BOM helps Excel recognize UTF-8 correctly.
      await FileSystem.writeAsStringAsync(fileUri, "\uFEFF" + csvContent, {
        encoding: FileSystem.EncodingType.UTF8,
      });

      await Sharing.shareAsync(fileUri, {
        mimeType: "text/csv",
        dialogTitle: "Share Student Attendance CSV",
      });
    } catch (error: any) {
      console.error("CSV export error:", error);

      Alert.alert(
        "Export Failed",
        error.message || "Unable to export CSV report.",
      );
    } finally {
      setExporting(false);
    }
  };

  // Export PDF.
  const exportPDF = async () => {
    try {
      setExporting(true);

      const allStudents = await fetchAllStudents();

      if (!allStudents.length) {
        Alert.alert("No Data", "There are no student records to export.");
        return;
      }

      const tableRows = allStudents
        .map((item) => {
          const percentage = getPercentage(item);
          const low = isLowAttendance(item);

          return `
            <tr>
              <td>${escapeHTML(getStudentName(item))}</td>
              <td>${escapeHTML(getStudentId(item))}</td>
              <td>${escapeHTML(item.student?.roomNumber || "N/A")}</td>
              <td>${item.expectedMeals ?? 0}</td>
              <td>${item.presentMeals ?? 0}</td>
              <td>${percentage.toFixed(1)}%</td>
              <td>${item.breakfast ?? 0}</td>
              <td>${item.lunch ?? 0}</td>
              <td>${item.dinner ?? 0}</td>
              <td class="${low ? "low" : "good"}">
                ${low ? "Low" : "Good"}
              </td>
            </tr>
          `;
        })
        .join("");

      const html = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8" />

          <style>
            @page {
              size: A4 landscape;
              margin: 18px;
            }

            body {
              font-family: Arial, sans-serif;
              padding: 10px;
              color: #1e293b;
            }

            h1 {
              color: #5b21b6;
              margin-bottom: 5px;
              font-size: 22px;
            }

            .details {
              color: #64748b;
              font-size: 12px;
              line-height: 1.7;
              margin-bottom: 20px;
            }

            table {
              width: 100%;
              border-collapse: collapse;
              font-size: 9px;
            }

            th {
              background: #5b21b6;
              color: white;
              padding: 9px 5px;
            }

            td {
              border: 1px solid #e2e8f0;
              padding: 8px 5px;
              text-align: center;
            }

            tr:nth-child(even) {
              background: #f8fafc;
            }

            .low {
              color: #b91c1c;
              font-weight: bold;
            }

            .good {
              color: #047857;
              font-weight: bold;
            }

            .footer {
              margin-top: 20px;
              font-size: 10px;
              color: #64748b;
            }
          </style>
        </head>

        <body>
          <h1>RozBhoj Attendance Analytics</h1>

          <div class="details">
            Period: ${escapeHTML(startDate)} to ${escapeHTML(endDate)}
            <br />
            Low attendance threshold: ${escapeHTML(threshold)}%
            <br />
            Total students: ${allStudents.length}
          </div>

          <table>
            <thead>
              <tr>
                <th>Student</th>
                <th>ID</th>
                <th>Room</th>
                <th>Expected</th>
                <th>Present</th>
                <th>Attendance</th>
                <th>Breakfast</th>
                <th>Lunch</th>
                <th>Dinner</th>
                <th>Status</th>
              </tr>
            </thead>

            <tbody>
              ${tableRows}
            </tbody>
          </table>

          <div class="footer">
            Generated by RozBhoj Attendance Management System.
          </div>
        </body>
        </html>
      `;

      const result = await Print.printToFileAsync({
        html,
        width: 842,
        height: 595,
      });

      await Sharing.shareAsync(result.uri, {
        mimeType: "application/pdf",
        dialogTitle: "Share Student Attendance PDF",
      });
    } catch (error: any) {
      console.error("PDF export error:", error);

      Alert.alert(
        "Export Failed",
        error.message || "Unable to export PDF report.",
      );
    } finally {
      setExporting(false);
    }
  };

  // Reusable statistic card.
  const StatCard = ({
    title,
    value,
    color,
  }: {
    title: string;
    value: string | number;
    color: string;
  }) => (
    <View style={styles.statCard}>
      <Text style={styles.statTitle}>{title}</Text>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
    </View>
  );

  const summary = analytics.summary || {};
  const students = analytics.students || [];
  const pagination = analytics.pagination || {};

  if (loading) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color="#6D28D9" />

        <Text style={styles.loadingText}>Loading attendance analytics...</Text>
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
            onRefresh={onRefresh}
            colors={["#6D28D9"]}
          />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.heading}>Student Analytics</Text>

          <Text style={styles.subtitle}>
            Monitor student attendance performance
          </Text>
        </View>

        {/* Filters */}
        <View style={styles.filterCard}>
          <Text style={styles.sectionTitle}>Attendance Filters</Text>

          <Text style={styles.label}>Start Date (YYYY-MM-DD)</Text>

          <TextInput
            style={styles.input}
            value={startDate}
            onChangeText={setStartDate}
            placeholder="2026-12-01"
            autoCapitalize="none"
          />

          <Text style={styles.label}>End Date (YYYY-MM-DD)</Text>

          <TextInput
            style={styles.input}
            value={endDate}
            onChangeText={setEndDate}
            placeholder="2026-12-28"
            autoCapitalize="none"
          />

          <Text style={styles.label}>Low Attendance Threshold (%)</Text>

          <TextInput
            style={styles.input}
            value={threshold}
            onChangeText={setThreshold}
            keyboardType="numeric"
            placeholder="75"
          />

          <Text style={styles.label}>Search Student</Text>

          <TextInput
            style={styles.input}
            value={search}
            onChangeText={setSearch}
            placeholder="Name, student ID or room"
          />

          <TouchableOpacity style={styles.primaryButton} onPress={applyFilters}>
            <Text style={styles.primaryButtonText}>Apply Filters</Text>
          </TouchableOpacity>
        </View>

        {/* Overview */}
        <Text style={styles.sectionTitle}>Attendance Overview</Text>

        <View style={styles.statsGrid}>
          <StatCard
            title="Total Students"
            value={summary.totalStudents ?? 0}
            color="#6D28D9"
          />

          <StatCard
            title="Average Attendance"
            value={`${Number(summary.averageAttendance || 0).toFixed(1)}%`}
            color="#059669"
          />

          <StatCard
            title="Low Attendance"
            value={summary.lowAttendanceStudents ?? 0}
            color="#DC2626"
          />

          <StatCard
            title="Eligible Students"
            value={summary.studentsWithEligibleMeals ?? 0}
            color="#2563EB"
          />

          <StatCard
            title="Expected Meals"
            value={summary.totalExpectedMeals ?? 0}
            color="#7C3AED"
          />

          <StatCard
            title="Present Meals"
            value={summary.totalPresentMeals ?? 0}
            color="#059669"
          />
        </View>

        {/* Export */}
        <View style={styles.exportCard}>
          <Text style={styles.sectionTitle}>Export Analytics</Text>

          <TouchableOpacity
            style={[styles.pdfButton, exporting && styles.disabledButton]}
            onPress={exportPDF}
            disabled={exporting}
          >
            <Text style={styles.exportButtonText}>
              {exporting ? "Preparing Report..." : "Export PDF Report"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.csvButton, exporting && styles.disabledButton]}
            onPress={exportCSV}
            disabled={exporting}
          >
            <Text style={styles.exportButtonText}>
              {exporting ? "Preparing Report..." : "Export CSV Report"}
            </Text>
          </TouchableOpacity>

          {exporting && (
            <ActivityIndicator color="#6D28D9" style={{ marginTop: 12 }} />
          )}
        </View>

        {/* Student Performance */}
        <View style={styles.listHeader}>
          <Text style={styles.sectionTitle}>Student Performance</Text>

          <Text style={styles.totalText}>
            {pagination.total ?? students.length} students
          </Text>
        </View>

        {students.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>
              No student attendance records found.
            </Text>
          </View>
        ) : (
          students.map((item, index) => {
            const percentage = getPercentage(item);
            const low = isLowAttendance(item);

            return (
              <View key={getStudentKey(item, index)} style={styles.studentCard}>
                <View style={styles.studentHeader}>
                  <View style={styles.studentInfo}>
                    <Text style={styles.studentName}>
                      {getStudentName(item)}
                    </Text>

                    <Text style={styles.studentId}>
                      ID: {getStudentId(item)}
                    </Text>

                    <Text style={styles.roomText}>
                      Room: {item.student?.roomNumber || "N/A"}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.percentageBadge,
                      {
                        backgroundColor: low ? "#FEE2E2" : "#D1FAE5",
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.percentageText,
                        {
                          color: low ? "#B91C1C" : "#047857",
                        },
                      ]}
                    >
                      {percentage.toFixed(1)}%
                    </Text>
                  </View>
                </View>

                {/* Progress */}
                <View style={styles.progressBackground}>
                  <View
                    style={[
                      styles.progressFill,
                      {
                        width: `${Math.max(0, Math.min(100, percentage))}%`,
                        backgroundColor: low ? "#DC2626" : "#059669",
                      },
                    ]}
                  />
                </View>

                {/* Meal summary */}
                <View style={styles.mealStats}>
                  <Text style={styles.mealText}>
                    Expected: {item.expectedMeals ?? 0}
                  </Text>

                  <Text style={styles.mealText}>
                    Present: {item.presentMeals ?? 0}
                  </Text>
                </View>

                <View style={styles.mealStats}>
                  <Text style={styles.mealText}>
                    Breakfast: {item.breakfast ?? 0}
                  </Text>

                  <Text style={styles.mealText}>Lunch: {item.lunch ?? 0}</Text>

                  <Text style={styles.mealText}>
                    Dinner: {item.dinner ?? 0}
                  </Text>
                </View>

                {/* Attendance status */}
                <View
                  style={[
                    styles.statusBadge,
                    {
                      backgroundColor: low ? "#FEF2F2" : "#ECFDF5",
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: low ? "#B91C1C" : "#047857",
                      fontWeight: "700",
                      fontSize: 12,
                    }}
                  >
                    {low ? "LOW ATTENDANCE" : "GOOD ATTENDANCE"}
                  </Text>
                </View>
              </View>
            );
          })
        )}

        {/* Pagination */}
        <View style={styles.pagination}>
          <TouchableOpacity
            style={[styles.pageButton, page <= 1 && styles.disabledButton]}
            disabled={page <= 1}
            onPress={() => loadAnalytics(page - 1)}
          >
            <Text style={styles.pageButtonText}>Previous</Text>
          </TouchableOpacity>

          <Text style={styles.pageText}>
            Page {pagination.page ?? page} of {pagination.pages ?? 1}
          </Text>

          <TouchableOpacity
            style={[
              styles.pageButton,
              page >= (pagination.pages ?? 1) && styles.disabledButton,
            ]}
            disabled={page >= (pagination.pages ?? 1)}
            onPress={() => loadAnalytics(page + 1)}
          >
            <Text style={styles.pageButtonText}>Next</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },

  content: {
    padding: 16,
    paddingBottom: 35,
  },

  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F8FAFC",
  },

  loadingText: {
    marginTop: 12,
    color: "#64748B",
  },

  header: {
    marginBottom: 20,
  },

  heading: {
    fontSize: 25,
    fontWeight: "800",
    color: "#1E1B4B",
  },

  subtitle: {
    marginTop: 5,
    color: "#64748B",
    fontSize: 14,
  },

  filterCard: {
    backgroundColor: "#FFFFFF",
    padding: 16,
    borderRadius: 16,
    marginBottom: 22,
    elevation: 2,
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#1E293B",
    marginBottom: 14,
  },

  label: {
    fontSize: 13,
    fontWeight: "700",
    color: "#475569",
    marginBottom: 7,
    marginTop: 10,
  },

  input: {
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14,
    color: "#0F172A",
    backgroundColor: "#FFFFFF",
  },

  primaryButton: {
    backgroundColor: "#6D28D9",
    padding: 14,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 18,
  },

  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "800",
  },

  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginBottom: 22,
  },

  statCard: {
    width: "48%",
    backgroundColor: "#FFFFFF",
    padding: 15,
    borderRadius: 14,
    marginBottom: 12,
    elevation: 2,
  },

  statTitle: {
    color: "#64748B",
    fontSize: 12,
    fontWeight: "600",
  },

  statValue: {
    fontSize: 23,
    fontWeight: "800",
    marginTop: 8,
  },

  exportCard: {
    backgroundColor: "#FFFFFF",
    padding: 16,
    borderRadius: 14,
    marginBottom: 22,
    elevation: 2,
  },

  pdfButton: {
    backgroundColor: "#6D28D9",
    padding: 14,
    borderRadius: 10,
    alignItems: "center",
    marginBottom: 10,
  },

  csvButton: {
    backgroundColor: "#059669",
    padding: 14,
    borderRadius: 10,
    alignItems: "center",
  },

  exportButtonText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 14,
  },

  disabledButton: {
    backgroundColor: "#CBD5E1",
  },

  listHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  totalText: {
    color: "#64748B",
    fontSize: 12,
  },

  emptyCard: {
    backgroundColor: "#FFFFFF",
    padding: 22,
    borderRadius: 14,
    alignItems: "center",
  },

  emptyText: {
    color: "#64748B",
  },

  studentCard: {
    backgroundColor: "#FFFFFF",
    padding: 15,
    borderRadius: 14,
    marginBottom: 12,
    elevation: 2,
  },

  studentHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },

  studentInfo: {
    flex: 1,
    paddingRight: 8,
  },

  studentName: {
    color: "#1E293B",
    fontSize: 16,
    fontWeight: "800",
  },

  studentId: {
    color: "#64748B",
    fontSize: 12,
    marginTop: 5,
  },

  roomText: {
    color: "#64748B",
    fontSize: 12,
    marginTop: 3,
  },

  percentageBadge: {
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 9,
  },

  percentageText: {
    fontSize: 16,
    fontWeight: "800",
  },

  progressBackground: {
    height: 8,
    backgroundColor: "#E2E8F0",
    borderRadius: 10,
    overflow: "hidden",
    marginTop: 15,
  },

  progressFill: {
    height: "100%",
    borderRadius: 10,
  },

  mealStats: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 12,
  },

  mealText: {
    color: "#475569",
    fontSize: 11,
    fontWeight: "600",
  },

  statusBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 7,
    marginTop: 13,
  },

  pagination: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 12,
  },

  pageButton: {
    backgroundColor: "#6D28D9",
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 8,
  },

  pageButtonText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 12,
  },

  pageText: {
    color: "#475569",
    fontWeight: "700",
    fontSize: 12,
  },
});
