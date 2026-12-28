import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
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

type MealType = "all" | "breakfast" | "lunch" | "dinner";

interface AttendanceRecord {
  _id: string;
  date: string;
  mealType: string;
  markedAt: string;
  method: string;
  student?: {
    studentId?: string;
    hostelName?: string;
    roomNumber?: string;
    user?: {
      name?: string;
      email?: string;
    };
  };
}

interface DailyReport {
  date: string;
  total: number;
  breakfast: number;
  lunch: number;
  dinner: number;
}

interface ReportResponse {
  success: boolean;
  mess?: string;
  summary?: {
    total: number;
    breakfast: number;
    lunch: number;
    dinner: number;
  };
  dailyReports?: DailyReport[];
  pagination?: {
    total: number;
    page: number;
    limit: number;
    pages: number;
  };
  attendance?: AttendanceRecord[];
  message?: string;
}

const formatDate = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const getMonthStart = () => {
  const now = new Date();
  return formatDate(new Date(now.getFullYear(), now.getMonth(), 1));
};

const getToday = () => formatDate(new Date());

const escapeHtml = (value: unknown) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

const csvCell = (value: unknown) => {
  const text = String(value ?? "");
  return `"${text.replace(/"/g, '""')}"`;
};

const getRecordTime = (record: AttendanceRecord) => {
  if (!record.markedAt) return "N/A";

  const date = new Date(record.markedAt);

  if (Number.isNaN(date.getTime())) return "N/A";

  return date.toLocaleTimeString("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const StatCard = ({
  title,
  value,
  color,
}: {
  title: string;
  value: number;
  color: string;
}) => (
  <View style={styles.statCard}>
    <View style={[styles.statIndicator, { backgroundColor: color }]} />
    <Text style={styles.statTitle}>{title}</Text>
    <Text style={styles.statValue}>{value}</Text>
  </View>
);

const AdminAttendanceReportsScreen = () => {
  const [messId, setMessId] = useState("");
  const [messName, setMessName] = useState("");
  const [startDate, setStartDate] = useState(getMonthStart());
  const [endDate, setEndDate] = useState(getToday());
  const [mealType, setMealType] = useState<MealType>("all");

  const [summary, setSummary] = useState({
    total: 0,
    breakfast: 0,
    lunch: 0,
    dinner: 0,
  });

  const [dailyReports, setDailyReports] = useState<DailyReport[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);

  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportType, setExportType] = useState<"pdf" | "csv" | "">("");
  const [error, setError] = useState("");

  const loadMess = useCallback(async () => {
    const response = await api.get("/messes");
    const messes = response.data?.messes || response.data?.data?.messes || [];

    const activeMess = messes.find((mess: any) => mess.isActive);

    if (!activeMess?._id) {
      throw new Error("No active mess found for this admin.");
    }

    setMessId(activeMess._id);
    setMessName(activeMess.name || "Mess");
    return activeMess._id as string;
  }, []);

  const loadReport = useCallback(
    async (selectedMessId: string, selectedPage: number, showLoader = true) => {
      if (!selectedMessId) return;

      if (showLoader) setLoading(true);
      setError("");

      try {
        const response = await api.get<ReportResponse>(
          `/attendance/reports/${selectedMessId}`,
          {
            params: {
              startDate,
              endDate,
              mealType: mealType === "all" ? undefined : mealType,
              page: selectedPage,
              limit: 50,
            },
          },
        );

        const data = response.data;

        if (!data.success) {
          throw new Error(data.message || "Unable to load attendance report.");
        }

        setSummary(
          data.summary || {
            total: 0,
            breakfast: 0,
            lunch: 0,
            dinner: 0,
          },
        );

        setDailyReports(data.dailyReports || []);
        setAttendance(data.attendance || []);
        setPage(data.pagination?.page || selectedPage);
        setPages(data.pagination?.pages || 1);
        setTotalRecords(data.pagination?.total || 0);
      } catch (err: any) {
        console.error("Attendance report error:", err);
        setError(
          err.response?.data?.message ||
            err.message ||
            "Failed to load attendance report.",
        );
      } finally {
        if (showLoader) setLoading(false);
      }
    },
    [startDate, endDate, mealType],
  );

  const initialize = useCallback(async () => {
    setLoading(true);

    try {
      const id = await loadMess();
      await loadReport(id, 1, false);
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to load mess details.",
      );
    } finally {
      setLoading(false);
    }
  }, [loadMess, loadReport]);

  useEffect(() => {
    initialize();
  }, [initialize]);

  const validateFilters = () => {
    if (!startDate || !endDate) {
      Alert.alert("Missing dates", "Please enter both dates.");
      return false;
    }

    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(startDate) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(endDate)
    ) {
      Alert.alert("Invalid dates", "Use YYYY-MM-DD date format.");
      return false;
    }

    const start = new Date(`${startDate}T00:00:00`);
    const end = new Date(`${endDate}T00:00:00`);

    if (
      Number.isNaN(start.getTime()) ||
      Number.isNaN(end.getTime()) ||
      formatDate(start) !== startDate ||
      formatDate(end) !== endDate
    ) {
      Alert.alert("Invalid dates", "Please enter valid calendar dates.");
      return false;
    }

    if (startDate > endDate) {
      Alert.alert("Invalid date range", "Start date cannot be after end date.");
      return false;
    }

    if (!messId) {
      Alert.alert("Mess unavailable", "Mess information is not available.");
      return false;
    }

    return true;
  };

  const applyFilters = async () => {
    if (!validateFilters()) return;
    await loadReport(messId, 1);
  };

  const changePage = async (nextPage: number) => {
    if (nextPage < 1 || nextPage > pages || !messId) return;
    await loadReport(messId, nextPage);
  };

  const onRefresh = async () => {
    if (!messId) {
      await initialize();
      return;
    }

    setRefreshing(true);
    await loadReport(messId, page, false);
    setRefreshing(false);
  };

  const matchesSearch = (record: AttendanceRecord, query: string) => {
    if (!query) return true;

    const name = record.student?.user?.name || "";
    const studentId = record.student?.studentId || "";
    const room = record.student?.roomNumber || "";

    return (
      name.toLowerCase().includes(query) ||
      studentId.toLowerCase().includes(query) ||
      room.toLowerCase().includes(query)
    );
  };

  const filteredAttendance = useMemo(() => {
    const query = search.trim().toLowerCase();

    return attendance.filter((record) => matchesSearch(record, query));
  }, [attendance, search]);

  // Fetch every page so exports are not limited to the 50 visible records.
  const getAllExportRecords = async (): Promise<AttendanceRecord[]> => {
    const firstResponse = await api.get<ReportResponse>(
      `/attendance/reports/${messId}`,
      {
        params: {
          startDate,
          endDate,
          mealType: mealType === "all" ? undefined : mealType,
          page: 1,
          limit: 100,
        },
      },
    );

    const firstData = firstResponse.data;

    if (!firstData.success) {
      throw new Error(
        firstData.message || "Unable to retrieve export records.",
      );
    }

    const allRecords = [...(firstData.attendance || [])];
    const totalPages = Math.max(1, firstData.pagination?.pages || 1);

    for (let currentPage = 2; currentPage <= totalPages; currentPage += 1) {
      const response = await api.get<ReportResponse>(
        `/attendance/reports/${messId}`,
        {
          params: {
            startDate,
            endDate,
            mealType: mealType === "all" ? undefined : mealType,
            page: currentPage,
            limit: 100,
          },
        },
      );

      if (!response.data.success) {
        throw new Error(
          response.data.message ||
            `Unable to retrieve report page ${currentPage}.`,
        );
      }

      allRecords.push(...(response.data.attendance || []));
    }

    const query = search.trim().toLowerCase();

    return allRecords.filter((record) => matchesSearch(record, query));
  };

  const exportCsv = async () => {
    if (!validateFilters()) return;

    setExporting(true);
    setExportType("csv");

    try {
      const records = await getAllExportRecords();

      if (records.length === 0) {
        Alert.alert("No records", "There are no matching records to export.");
        return;
      }

      const headers = [
        "Student Name",
        "Student ID",
        "Email",
        "Hostel",
        "Room",
        "Date",
        "Meal",
        "Time (IST)",
        "Method",
      ];

      const rows = records.map((record) => [
        record.student?.user?.name || "Student",
        record.student?.studentId || "N/A",
        record.student?.user?.email || "N/A",
        record.student?.hostelName || "N/A",
        record.student?.roomNumber || "N/A",
        record.date || "N/A",
        record.mealType || "N/A",
        getRecordTime(record),
        record.method || "manual",
      ]);

      // BOM helps Microsoft Excel detect UTF-8 correctly.
      const csvContent =
        "\uFEFF" +
        [headers, ...rows]
          .map((row) => row.map(csvCell).join(","))
          .join("\r\n");

      const directory = FileSystem.cacheDirectory;

      if (!directory) {
        throw new Error("File storage is not available on this device.");
      }

      const fileUri = `${directory}RozBhoj_Attendance_${startDate}_${endDate}.csv`;

      await FileSystem.writeAsStringAsync(fileUri, csvContent, {
        encoding: FileSystem.EncodingType.UTF8,
      });

      const canShare = await Sharing.isAvailableAsync();

      if (!canShare) {
        Alert.alert("CSV created", `The CSV file was saved at:\n${fileUri}`);
        return;
      }

      await Sharing.shareAsync(fileUri, {
        mimeType: "text/csv",
        dialogTitle: "Export RozBhoj Attendance CSV",
        UTI: "public.comma-separated-values-text",
      });
    } catch (err: any) {
      console.error("CSV export error:", err);
      Alert.alert(
        "CSV export failed",
        err.message || "Unable to export CSV file.",
      );
    } finally {
      setExporting(false);
      setExportType("");
    }
  };

  const exportPdf = async () => {
    if (!validateFilters()) return;

    setExporting(true);
    setExportType("pdf");

    try {
      const records = await getAllExportRecords();

      if (records.length === 0) {
        Alert.alert("No records", "There are no matching records to export.");
        return;
      }

      const recordRows = records
        .map(
          (record) => `
            <tr>
              <td>${escapeHtml(record.student?.user?.name || "Student")}</td>
              <td>${escapeHtml(record.student?.studentId || "N/A")}</td>
              <td>${escapeHtml(record.student?.roomNumber || "N/A")}</td>
              <td>${escapeHtml(record.student?.hostelName || "N/A")}</td>
              <td>${escapeHtml(record.date || "N/A")}</td>
              <td>${escapeHtml(record.mealType || "N/A")}</td>
              <td>${escapeHtml(getRecordTime(record))}</td>
              <td>${escapeHtml(record.method || "manual")}</td>
            </tr>
          `,
        )
        .join("");

      const dailyRows = dailyReports
        .map(
          (day) => `
            <tr>
              <td>${escapeHtml(day.date)}</td>
              <td>${day.breakfast}</td>
              <td>${day.lunch}</td>
              <td>${day.dinner}</td>
              <td>${day.total}</td>
            </tr>
          `,
        )
        .join("");

      const html = `
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8" />
            <style>
              body {
                font-family: Arial, sans-serif;
                color: #24134D;
                padding: 22px;
                font-size: 11px;
              }
              h1 {
                color: #6D28D9;
                margin-bottom: 5px;
                font-size: 23px;
              }
              h2 {
                margin-top: 25px;
                font-size: 15px;
                color: #24134D;
              }
              .muted {
                color: #77718A;
                margin-bottom: 20px;
              }
              .summary {
                display: flex;
                flex-wrap: wrap;
                gap: 10px;
                margin: 15px 0;
              }
              .stat {
                border: 1px solid #DDD6FE;
                border-radius: 7px;
                padding: 10px;
                min-width: 85px;
              }
              .stat strong {
                display: block;
                font-size: 18px;
                margin-top: 5px;
                color: #6D28D9;
              }
              table {
                width: 100%;
                border-collapse: collapse;
                margin-top: 10px;
              }
              th {
                background: #6D28D9;
                color: white;
                padding: 8px 5px;
                text-align: left;
              }
              td {
                border: 1px solid #E5E0F0;
                padding: 7px 5px;
                word-break: break-word;
              }
              tr:nth-child(even) {
                background: #F5F3FF;
              }
              .footer {
                margin-top: 25px;
                color: #77718A;
                font-size: 9px;
              }
            </style>
          </head>
          <body>
            <h1>RozBhoj Attendance Report</h1>
            <div class="muted">
              ${escapeHtml(messName)} |
              ${escapeHtml(startDate)} to ${escapeHtml(endDate)} |
              Timezone: Asia/Kolkata
            </div>

            <h2>Attendance Summary</h2>
            <div class="summary">
              <div class="stat">Total Attendance<strong>${summary.total}</strong></div>
              <div class="stat">Breakfast<strong>${summary.breakfast}</strong></div>
              <div class="stat">Lunch<strong>${summary.lunch}</strong></div>
              <div class="stat">Dinner<strong>${summary.dinner}</strong></div>
            </div>

            <h2>Daily Breakdown</h2>
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Breakfast</th>
                  <th>Lunch</th>
                  <th>Dinner</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                ${dailyRows || "<tr><td colspan='5'>No daily data</td></tr>"}
              </tbody>
            </table>

            <h2>Attendance Records (${records.length})</h2>
            <table>
              <thead>
                <tr>
                  <th>Student</th>
                  <th>ID</th>
                  <th>Room</th>
                  <th>Hostel</th>
                  <th>Date</th>
                  <th>Meal</th>
                  <th>Time</th>
                  <th>Method</th>
                </tr>
              </thead>
              <tbody>${recordRows}</tbody>
            </table>

            <div class="footer">
              Generated by RozBhoj | ${escapeHtml(new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }))}
            </div>
          </body>
        </html>
      `;

      const result = await Print.printToFileAsync({ html });

      const canShare = await Sharing.isAvailableAsync();

      if (!canShare) {
        Alert.alert("PDF created", `The PDF file was saved at:\n${result.uri}`);
        return;
      }

      await Sharing.shareAsync(result.uri, {
        mimeType: "application/pdf",
        dialogTitle: "Export RozBhoj Attendance PDF",
        UTI: "com.adobe.pdf",
      });
    } catch (err: any) {
      console.error("PDF export error:", err);
      Alert.alert(
        "PDF export failed",
        err.message || "Unable to export PDF file.",
      );
    } finally {
      setExporting(false);
      setExportType("");
    }
  };

  const renderRecord = ({ item }: { item: AttendanceRecord }) => (
    <View style={styles.recordCard}>
      <View style={styles.recordTop}>
        <View style={{ flex: 1 }}>
          <Text style={styles.studentName}>
            {item.student?.user?.name || "Student"}
          </Text>
          <Text style={styles.studentMeta}>
            ID: {item.student?.studentId || "N/A"}
          </Text>
        </View>

        <View style={styles.mealBadge}>
          <Text style={styles.mealBadgeText}>
            {item.mealType?.toUpperCase()}
          </Text>
        </View>
      </View>

      <View style={styles.recordDetails}>
        <Text style={styles.recordDetail}>
          Room: {item.student?.roomNumber || "N/A"}
        </Text>
        <Text style={styles.recordDetail}>
          Hostel: {item.student?.hostelName || "N/A"}
        </Text>
      </View>

      <View style={styles.recordFooter}>
        <Text style={styles.recordDate}>{item.date}</Text>
        <Text style={styles.recordTime}>{getRecordTime(item)}</Text>
        <Text style={styles.methodText}>
          {(item.method || "manual").toUpperCase()}
        </Text>
      </View>
    </View>
  );

  if (loading && !refreshing) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#6D28D9" />
        <Text style={styles.loadingText}>Loading attendance reports...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={filteredAttendance}
        keyExtractor={(item) => item._id}
        renderItem={renderRecord}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        ListHeaderComponent={
          <View>
            <Text style={styles.heading}>Attendance Reports</Text>
            <Text style={styles.subtitle}>{messName} · Asia/Kolkata</Text>

            {error ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
                <TouchableOpacity onPress={initialize}>
                  <Text style={styles.retryText}>Retry</Text>
                </TouchableOpacity>
              </View>
            ) : null}

            <View style={styles.filterCard}>
              <Text style={styles.sectionTitle}>Report Filters</Text>

              <Text style={styles.inputLabel}>Start Date (YYYY-MM-DD)</Text>
              <TextInput
                style={styles.input}
                value={startDate}
                onChangeText={setStartDate}
                placeholder="2026-12-01"
                autoCapitalize="none"
              />

              <Text style={styles.inputLabel}>End Date (YYYY-MM-DD)</Text>
              <TextInput
                style={styles.input}
                value={endDate}
                onChangeText={setEndDate}
                placeholder="2026-12-28"
                autoCapitalize="none"
              />

              <Text style={styles.inputLabel}>Meal Type</Text>
              <View style={styles.mealFilters}>
                {(["all", "breakfast", "lunch", "dinner"] as MealType[]).map(
                  (type) => (
                    <TouchableOpacity
                      key={type}
                      style={[
                        styles.filterButton,
                        mealType === type && styles.filterButtonActive,
                      ]}
                      onPress={() => setMealType(type)}
                    >
                      <Text
                        style={[
                          styles.filterButtonText,
                          mealType === type && styles.filterButtonTextActive,
                        ]}
                      >
                        {type === "all"
                          ? "All"
                          : type.charAt(0).toUpperCase() + type.slice(1)}
                      </Text>
                    </TouchableOpacity>
                  ),
                )}
              </View>

              <TouchableOpacity
                style={styles.applyButton}
                onPress={applyFilters}
              >
                <Text style={styles.applyButtonText}>Apply Filters</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.sectionTitle}>Attendance Summary</Text>

            <View style={styles.statsGrid}>
              <StatCard title="Total" value={summary.total} color="#6D28D9" />
              <StatCard
                title="Breakfast"
                value={summary.breakfast}
                color="#D97706"
              />
              <StatCard title="Lunch" value={summary.lunch} color="#059669" />
              <StatCard title="Dinner" value={summary.dinner} color="#2563EB" />
            </View>

            <View style={styles.dailyHeader}>
              <Text style={styles.sectionTitle}>Daily Breakdown</Text>
              <Text style={styles.smallMuted}>{dailyReports.length} days</Text>
            </View>

            {dailyReports.length === 0 ? (
              <Text style={styles.emptyText}>
                No attendance found for this date range.
              </Text>
            ) : (
              dailyReports.map((day) => (
                <View key={day.date} style={styles.dailyCard}>
                  <View style={styles.dailyTop}>
                    <Text style={styles.dailyDate}>{day.date}</Text>
                    <Text style={styles.dailyTotal}>Total: {day.total}</Text>
                  </View>
                  <View style={styles.dailyMeals}>
                    <Text style={styles.dailyMealText}>
                      Breakfast: {day.breakfast}
                    </Text>
                    <Text style={styles.dailyMealText}>Lunch: {day.lunch}</Text>
                    <Text style={styles.dailyMealText}>
                      Dinner: {day.dinner}
                    </Text>
                  </View>
                </View>
              ))
            )}

            <View style={styles.exportCard}>
              <Text style={styles.sectionTitle}>Export Attendance Report</Text>
              <Text style={styles.exportDescription}>
                Export all matching records for the selected date range, meal
                type, and search.
              </Text>

              <TouchableOpacity
                style={[styles.pdfButton, exporting && styles.exportDisabled]}
                onPress={exportPdf}
                disabled={exporting}
              >
                {exporting && exportType === "pdf" ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.exportButtonText}>Export PDF Report</Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.csvButton, exporting && styles.exportDisabled]}
                onPress={exportCsv}
                disabled={exporting}
              >
                {exporting && exportType === "csv" ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.exportButtonText}>
                    Export CSV (Excel)
                  </Text>
                )}
              </TouchableOpacity>

              {exporting ? (
                <Text style={styles.exportingText}>
                  Preparing {exportType.toUpperCase()} report. Please wait...
                </Text>
              ) : null}
            </View>

            <View style={styles.recordsHeader}>
              <Text style={styles.sectionTitle}>Attendance Records</Text>
              <Text style={styles.smallMuted}>{totalRecords} records</Text>
            </View>

            <TextInput
              style={styles.input}
              value={search}
              onChangeText={setSearch}
              placeholder="Search student name, ID or room..."
            />
          </View>
        }
        ListEmptyComponent={
          <Text style={styles.emptyText}>
            No attendance records on this page.
          </Text>
        }
        ListFooterComponent={
          <View style={styles.pagination}>
            <TouchableOpacity
              style={[styles.pageButton, page <= 1 && styles.disabledButton]}
              disabled={page <= 1}
              onPress={() => changePage(page - 1)}
            >
              <Text style={styles.pageButtonText}>Previous</Text>
            </TouchableOpacity>

            <Text style={styles.pageText}>
              Page {page} of {pages}
            </Text>

            <TouchableOpacity
              style={[
                styles.pageButton,
                page >= pages && styles.disabledButton,
              ]}
              disabled={page >= pages}
              onPress={() => changePage(page + 1)}
            >
              <Text style={styles.pageButtonText}>Next</Text>
            </TouchableOpacity>
          </View>
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F5F3FF" },
  listContent: { padding: 16, paddingBottom: 35 },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F5F3FF",
  },
  loadingText: { marginTop: 12, color: "#6B7280" },
  heading: { fontSize: 25, fontWeight: "800", color: "#24134D" },
  subtitle: {
    fontSize: 13,
    color: "#77718A",
    marginTop: 5,
    marginBottom: 18,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: "#24134D",
    marginBottom: 12,
  },
  filterCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
    marginBottom: 20,
    elevation: 2,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: "#51476B",
    marginBottom: 6,
    marginTop: 10,
  },
  input: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E5E0F0",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    color: "#24134D",
    marginBottom: 10,
  },
  mealFilters: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
    marginTop: 4,
  },
  filterButton: {
    borderWidth: 1,
    borderColor: "#DDD6FE",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
  },
  filterButtonActive: {
    backgroundColor: "#6D28D9",
    borderColor: "#6D28D9",
  },
  filterButtonText: {
    color: "#5B4B7A",
    fontSize: 12,
    fontWeight: "700",
  },
  filterButtonTextActive: { color: "#FFFFFF" },
  applyButton: {
    backgroundColor: "#6D28D9",
    borderRadius: 10,
    padding: 13,
    alignItems: "center",
    marginTop: 15,
  },
  applyButtonText: { color: "#FFFFFF", fontWeight: "800" },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 22,
  },
  statCard: {
    width: "48%",
    flexGrow: 1,
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 14,
    elevation: 2,
  },
  statIndicator: {
    width: 30,
    height: 4,
    borderRadius: 5,
    marginBottom: 10,
  },
  statTitle: { color: "#77718A", fontSize: 12, fontWeight: "600" },
  statValue: {
    color: "#24134D",
    fontSize: 25,
    fontWeight: "800",
    marginTop: 5,
  },
  dailyHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  dailyCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 13,
    marginBottom: 9,
  },
  dailyTop: { flexDirection: "row", justifyContent: "space-between" },
  dailyDate: { color: "#24134D", fontWeight: "800" },
  dailyTotal: { color: "#6D28D9", fontWeight: "800" },
  dailyMeals: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginTop: 10,
  },
  dailyMealText: { color: "#6B647C", fontSize: 11 },
  exportCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
    marginTop: 12,
    marginBottom: 20,
    elevation: 2,
  },
  exportDescription: {
    color: "#77718A",
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 12,
  },
  pdfButton: {
    backgroundColor: "#6D28D9",
    borderRadius: 10,
    padding: 14,
    alignItems: "center",
    marginTop: 5,
  },
  csvButton: {
    backgroundColor: "#059669",
    borderRadius: 10,
    padding: 14,
    alignItems: "center",
    marginTop: 10,
  },
  exportButtonText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 13,
  },
  exportDisabled: { opacity: 0.6 },
  exportingText: {
    color: "#6D28D9",
    textAlign: "center",
    fontSize: 11,
    marginTop: 12,
  },
  recordsHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 18,
  },
  smallMuted: { color: "#817A91", fontSize: 12 },
  recordCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    elevation: 1,
  },
  recordTop: { flexDirection: "row", alignItems: "center" },
  studentName: { color: "#24134D", fontSize: 15, fontWeight: "800" },
  studentMeta: { color: "#77718A", fontSize: 12, marginTop: 4 },
  mealBadge: {
    backgroundColor: "#EDE9FE",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
  },
  mealBadgeText: { color: "#6D28D9", fontSize: 10, fontWeight: "800" },
  recordDetails: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 14,
    marginTop: 12,
  },
  recordDetail: { color: "#6B647C", fontSize: 11 },
  recordFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    flexWrap: "wrap",
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#F0EDF5",
  },
  recordDate: { color: "#51476B", fontSize: 11, fontWeight: "700" },
  recordTime: { color: "#51476B", fontSize: 11 },
  methodText: { color: "#6D28D9", fontSize: 10, fontWeight: "800" },
  emptyText: {
    color: "#817A91",
    textAlign: "center",
    padding: 20,
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    marginBottom: 12,
  },
  pagination: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 15,
  },
  pageButton: {
    backgroundColor: "#6D28D9",
    borderRadius: 9,
    paddingHorizontal: 15,
    paddingVertical: 10,
  },
  disabledButton: { backgroundColor: "#B9B2C9" },
  pageButtonText: { color: "#FFFFFF", fontWeight: "700", fontSize: 12 },
  pageText: { color: "#51476B", fontWeight: "700", fontSize: 12 },
  errorBox: {
    backgroundColor: "#FEE2E2",
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
  },
  errorText: { color: "#B91C1C", fontSize: 13 },
  retryText: {
    color: "#6D28D9",
    fontWeight: "800",
    marginTop: 8,
  },
});

export default AdminAttendanceReportsScreen;
