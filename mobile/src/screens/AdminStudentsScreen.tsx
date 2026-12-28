import React, { useCallback, useState } from "react";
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
import { useFocusEffect } from "@react-navigation/native";
import api from "../services/api";

type Student = {
  _id: string;
  studentId: string;
  collegeName?: string;
  course?: string;
  department?: string;
  year?: string | number;
  hostelName?: string;
  roomNumber?: string;
  status: string;
  user?: {
    _id?: string;
    name?: string;
    email?: string;
    phone?: string;
  };
};

export default function AdminStudentsScreen({ navigation }: any) {
  const [messId, setMessId] = useState("");
  const [students, setStudents] = useState<Student[]>([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updatingId, setUpdatingId] = useState("");

  const loadStudents = async () => {
    try {
      let selectedMessId = messId;

      if (!selectedMessId) {
        const messResponse = await api.get("/messes");
        const messData =
          messResponse.data.messes || messResponse.data.data || [];

        const activeMess = messData.find(
          (mess: any) => mess.isActive !== false,
        );

        if (!activeMess) {
          setStudents([]);
          setLoading(false);
          setRefreshing(false);
          Alert.alert(
            "No Mess Found",
            "No active mess is assigned to your account.",
          );
          return;
        }

        selectedMessId = activeMess._id || activeMess.id;
        setMessId(selectedMessId);
      }

      const response = await api.get(
        `/admin/messes/${selectedMessId}/students`,
      );

      const studentData =
        response.data.students ||
        response.data.data?.students ||
        response.data.data ||
        [];

      setStudents(Array.isArray(studentData) ? studentData : []);
    } catch (error: any) {
      console.error(
        "Load students error:",
        error.response?.data || error.message,
      );
      Alert.alert(
        "Error",
        error.response?.data?.message || "Unable to load students.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadStudents();
    }, [messId]),
  );

  const updateStudentStatus = (student: Student) => {
    const newStatus = student.status === "active" ? "inactive" : "active";

    Alert.alert(
      `${newStatus === "active" ? "Activate" : "Deactivate"} Student`,
      `Are you sure you want to ${newStatus} ${student.user?.name || "this student"}?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Confirm",
          onPress: async () => {
            try {
              setUpdatingId(student._id);

              await api.patch(
                `/admin/messes/${messId}/students/${student._id}/status`,
                { status: newStatus },
              );

              setStudents((previous) =>
                previous.map((item) =>
                  item._id === student._id
                    ? { ...item, status: newStatus }
                    : item,
                ),
              );

              Alert.alert("Success", `Student ${newStatus} successfully.`);
            } catch (error: any) {
              Alert.alert(
                "Error",
                error.response?.data?.message || "Unable to update student.",
              );
            } finally {
              setUpdatingId("");
            }
          },
        },
      ],
    );
  };

  const filteredStudents = students.filter((student) => {
    const name = student.user?.name || "";
    const email = student.user?.email || "";
    const studentId = student.studentId || "";

    const matchesSearch = `${name} ${email} ${studentId}`
      .toLowerCase()
      .includes(search.toLowerCase());

    const matchesFilter = filter === "all" || student.status === filter;

    return matchesSearch && matchesFilter;
  });

  const activeCount = students.filter(
    (student) => student.status === "active",
  ).length;

  const inactiveCount = students.length - activeCount;

  if (loading) {
    return (
      <SafeAreaView style={styles.loading}>
        <ActivityIndicator size="large" color="#6D4AFF" />
        <Text style={styles.loadingText}>Loading students...</Text>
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
            onRefresh={() => {
              setRefreshing(true);
              loadStudents();
            }}
          />
        }
      >
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.backText}>← Back to Dashboard</Text>
        </TouchableOpacity>

        <Text style={styles.brand}>RozBhoj</Text>
        <Text style={styles.heading}>Student Management</Text>
        <Text style={styles.subtitle}>
          Manage registered students in your mess.
        </Text>

        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{students.length}</Text>
            <Text style={styles.statLabel}>Total</Text>
          </View>

          <View style={styles.statCard}>
            <Text style={[styles.statValue, { color: "#16A34A" }]}>
              {activeCount}
            </Text>
            <Text style={styles.statLabel}>Active</Text>
          </View>

          <View style={styles.statCard}>
            <Text style={[styles.statValue, { color: "#DC2626" }]}>
              {inactiveCount}
            </Text>
            <Text style={styles.statLabel}>Inactive</Text>
          </View>
        </View>

        <TextInput
          style={styles.searchInput}
          placeholder="Search name, email or student ID..."
          value={search}
          onChangeText={setSearch}
          autoCapitalize="none"
        />

        <View style={styles.filters}>
          {["all", "active", "inactive"].map((item) => (
            <TouchableOpacity
              key={item}
              style={[
                styles.filterButton,
                filter === item && styles.activeFilter,
              ]}
              onPress={() => setFilter(item)}
            >
              <Text
                style={[
                  styles.filterText,
                  filter === item && styles.activeFilterText,
                ]}
              >
                {item.charAt(0).toUpperCase() + item.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.listTitle}>
          Students ({filteredStudents.length})
        </Text>

        {filteredStudents.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>No students found.</Text>
          </View>
        ) : (
          filteredStudents.map((student) => (
            <View key={student._id} style={styles.studentCard}>
              <View style={styles.studentHeader}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>
                    {(student.user?.name || "S").charAt(0).toUpperCase()}
                  </Text>
                </View>

                <View style={styles.studentInfo}>
                  <Text style={styles.studentName}>
                    {student.user?.name || "Unknown Student"}
                  </Text>
                  <Text style={styles.studentId}>{student.studentId}</Text>
                  <Text style={styles.email}>
                    {student.user?.email || "No email"}
                  </Text>
                </View>

                <View
                  style={[
                    styles.statusBadge,
                    student.status === "active"
                      ? styles.activeBadge
                      : styles.inactiveBadge,
                  ]}
                >
                  <Text
                    style={[
                      styles.statusText,
                      student.status === "active"
                        ? styles.activeStatusText
                        : styles.inactiveStatusText,
                    ]}
                  >
                    {student.status}
                  </Text>
                </View>
              </View>

              <View style={styles.details}>
                <Text style={styles.detailText}>
                  Hostel: {student.hostelName || "Not provided"}
                </Text>
                <Text style={styles.detailText}>
                  Room: {student.roomNumber || "Not provided"}
                </Text>
                <Text style={styles.detailText}>
                  Course: {student.course || "Not provided"}
                </Text>
                <Text style={styles.detailText}>
                  Phone: {student.user?.phone || "Not provided"}
                </Text>
              </View>

              <TouchableOpacity
                style={[
                  styles.statusButton,
                  student.status === "active"
                    ? styles.deactivateButton
                    : styles.activateButton,
                ]}
                disabled={updatingId === student._id}
                onPress={() => updateStudentStatus(student)}
              >
                <Text style={styles.statusButtonText}>
                  {updatingId === student._id
                    ? "Updating..."
                    : student.status === "active"
                      ? "Deactivate Student"
                      : "Activate Student"}
                </Text>
              </TouchableOpacity>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F7F7FC" },
  loading: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F7F7FC",
  },
  loadingText: { marginTop: 12, color: "#64748B" },
  content: { padding: 20, paddingBottom: 40 },
  backButton: { marginBottom: 20 },
  backText: { color: "#6D4AFF", fontWeight: "700" },
  brand: { color: "#6D4AFF", fontWeight: "800", fontSize: 15 },
  heading: {
    fontSize: 25,
    fontWeight: "800",
    color: "#1E1B4B",
    marginTop: 5,
  },
  subtitle: { color: "#64748B", marginTop: 6, marginBottom: 22 },
  statsRow: { flexDirection: "row", gap: 10, marginBottom: 20 },
  statCard: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    padding: 14,
    borderRadius: 14,
    alignItems: "center",
  },
  statValue: { fontSize: 23, fontWeight: "800", color: "#6D4AFF" },
  statLabel: { fontSize: 11, color: "#64748B", marginTop: 4 },
  searchInput: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 15,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    marginBottom: 14,
  },
  filters: { flexDirection: "row", gap: 8, marginBottom: 22 },
  filterButton: {
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 20,
    backgroundColor: "#EAE8F5",
  },
  activeFilter: { backgroundColor: "#6D4AFF" },
  filterText: { color: "#64748B", fontWeight: "600" },
  activeFilterText: { color: "#FFFFFF" },
  listTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#1E1B4B",
    marginBottom: 14,
  },
  studentCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#E9E7F5",
  },
  studentHeader: { flexDirection: "row", alignItems: "center" },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#EDE9FE",
    justifyContent: "center",
    alignItems: "center",
  },
  avatarText: { color: "#6D4AFF", fontSize: 19, fontWeight: "800" },
  studentInfo: { flex: 1, marginLeft: 11 },
  studentName: { fontSize: 15, fontWeight: "800", color: "#1E1B4B" },
  studentId: { fontSize: 12, color: "#6D4AFF", marginTop: 3 },
  email: { fontSize: 11, color: "#64748B", marginTop: 3 },
  statusBadge: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 12 },
  activeBadge: { backgroundColor: "#DCFCE7" },
  inactiveBadge: { backgroundColor: "#FEE2E2" },
  statusText: { fontSize: 10, fontWeight: "800" },
  activeStatusText: { color: "#15803D" },
  inactiveStatusText: { color: "#B91C1C" },
  details: {
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#F1F0F7",
    gap: 7,
  },
  detailText: { fontSize: 12, color: "#475569" },
  statusButton: {
    marginTop: 15,
    padding: 12,
    borderRadius: 10,
    alignItems: "center",
  },
  deactivateButton: { backgroundColor: "#FEE2E2" },
  activateButton: { backgroundColor: "#DCFCE7" },
  statusButtonText: { fontWeight: "700", color: "#1E293B" },
  emptyCard: {
    backgroundColor: "#FFFFFF",
    padding: 25,
    borderRadius: 14,
    alignItems: "center",
  },
  emptyText: { color: "#64748B" },
});
