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

type StaffMember = {
  _id: string;
  employeeId: string;
  designation: string;
  status: string;
  user?: {
    _id?: string;
    name?: string;
    email?: string;
    phone?: string;
  };
};

export default function AdminStaffScreen({ navigation }: any) {
  const [messId, setMessId] = useState("");
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updatingId, setUpdatingId] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [designation, setDesignation] = useState("Mess Staff");
  const [creating, setCreating] = useState(false);

  const loadStaff = async () => {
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
          setStaff([]);
          Alert.alert(
            "No Mess Found",
            "No active mess is assigned to your account.",
          );
          return;
        }

        selectedMessId = activeMess._id || activeMess.id;
        setMessId(selectedMessId);
      }

      const response = await api.get(`/admin/messes/${selectedMessId}/staff`);

      const staffData =
        response.data.staff ||
        response.data.data?.staff ||
        response.data.data ||
        [];

      setStaff(Array.isArray(staffData) ? staffData : []);
    } catch (error: any) {
      console.error("Load staff error:", error.response?.data || error.message);
      Alert.alert(
        "Error",
        error.response?.data?.message || "Unable to load staff.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadStaff();
    }, [messId]),
  );

  const createStaff = async () => {
    if (!name.trim() || !email.trim() || !password.trim()) {
      Alert.alert("Required Fields", "Name, email and password are required.");
      return;
    }

    if (password.length < 8) {
      Alert.alert(
        "Invalid Password",
        "Password must contain at least 8 characters.",
      );
      return;
    }

    try {
      setCreating(true);

      const response = await api.post(`/admin/messes/${messId}/staff`, {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
        phone: phone.trim(),
        designation: designation.trim() || "Mess Staff",
      });

      Alert.alert(
        "Success",
        `Staff account created successfully.\nEmployee ID: ${
          response.data.staff?.employeeId || "Generated"
        }`,
      );

      setName("");
      setEmail("");
      setPassword("");
      setPhone("");
      setDesignation("Mess Staff");
      setShowForm(false);

      await loadStaff();
    } catch (error: any) {
      Alert.alert(
        "Error",
        error.response?.data?.message || "Unable to create staff account.",
      );
    } finally {
      setCreating(false);
    }
  };

  const updateStaffStatus = (member: StaffMember) => {
    const newStatus = member.status === "active" ? "inactive" : "active";

    Alert.alert(
      "Confirm Action",
      `Are you sure you want to ${newStatus} ${
        member.user?.name || "this staff member"
      }?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Confirm",
          onPress: async () => {
            try {
              setUpdatingId(member._id);

              await api.patch(
                `/admin/messes/${messId}/staff/${member._id}/status`,
                { status: newStatus },
              );

              setStaff((previous) =>
                previous.map((item) =>
                  item._id === member._id
                    ? { ...item, status: newStatus }
                    : item,
                ),
              );

              Alert.alert("Success", `Staff ${newStatus} successfully.`);
            } catch (error: any) {
              Alert.alert(
                "Error",
                error.response?.data?.message || "Unable to update staff.",
              );
            } finally {
              setUpdatingId("");
            }
          },
        },
      ],
    );
  };

  const filteredStaff = staff.filter((member) => {
    const searchText = [
      member.user?.name || "",
      member.user?.email || "",
      member.employeeId || "",
      member.designation || "",
    ]
      .join(" ")
      .toLowerCase();

    const matchesSearch = searchText.includes(search.toLowerCase());
    const matchesFilter = filter === "all" || member.status === filter;

    return matchesSearch && matchesFilter;
  });

  const activeCount = staff.filter(
    (member) => member.status === "active",
  ).length;

  const inactiveCount = staff.length - activeCount;

  if (loading) {
    return (
      <SafeAreaView style={styles.loading}>
        <ActivityIndicator size="large" color="#6D4AFF" />
        <Text style={styles.loadingText}>Loading staff...</Text>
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
              loadStaff();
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
        <Text style={styles.heading}>Staff Management</Text>
        <Text style={styles.subtitle}>
          Manage your mess employees and staff accounts.
        </Text>

        <View style={styles.statsRow}>
          <StatCard title="Total" value={staff.length} />
          <StatCard title="Active" value={activeCount} color="#16A34A" />
          <StatCard title="Inactive" value={inactiveCount} color="#DC2626" />
        </View>

        <TouchableOpacity
          style={styles.addButton}
          onPress={() => setShowForm(!showForm)}
        >
          <Text style={styles.addButtonText}>
            {showForm ? "− Close Form" : "+ Add New Staff"}
          </Text>
        </TouchableOpacity>

        {showForm && (
          <View style={styles.formCard}>
            <Text style={styles.formTitle}>Create Staff Account</Text>

            <TextInput
              style={styles.input}
              placeholder="Full Name *"
              value={name}
              onChangeText={setName}
            />

            <TextInput
              style={styles.input}
              placeholder="Email Address *"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />

            <TextInput
              style={styles.input}
              placeholder="Password (minimum 8 characters) *"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />

            <TextInput
              style={styles.input}
              placeholder="Phone Number"
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
            />

            <TextInput
              style={styles.input}
              placeholder="Designation"
              value={designation}
              onChangeText={setDesignation}
            />

            <TouchableOpacity
              style={styles.submitButton}
              disabled={creating}
              onPress={createStaff}
            >
              <Text style={styles.submitText}>
                {creating ? "Creating..." : "Create Staff Account"}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        <TextInput
          style={styles.searchInput}
          placeholder="Search name, email or employee ID..."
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
          Staff Members ({filteredStaff.length})
        </Text>

        {filteredStaff.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>No staff members found.</Text>
          </View>
        ) : (
          filteredStaff.map((member) => (
            <View key={member._id} style={styles.staffCard}>
              <View style={styles.staffHeader}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>
                    {(member.user?.name || "S").charAt(0).toUpperCase()}
                  </Text>
                </View>

                <View style={styles.staffInfo}>
                  <Text style={styles.staffName}>
                    {member.user?.name || "Unknown Staff"}
                  </Text>
                  <Text style={styles.employeeId}>{member.employeeId}</Text>
                  <Text style={styles.email}>
                    {member.user?.email || "No email"}
                  </Text>
                </View>

                <View
                  style={[
                    styles.statusBadge,
                    member.status === "active"
                      ? styles.activeBadge
                      : styles.inactiveBadge,
                  ]}
                >
                  <Text
                    style={[
                      styles.statusText,
                      member.status === "active"
                        ? styles.activeStatusText
                        : styles.inactiveStatusText,
                    ]}
                  >
                    {member.status}
                  </Text>
                </View>
              </View>

              <View style={styles.details}>
                <Text style={styles.detailText}>
                  Designation: {member.designation || "Mess Staff"}
                </Text>
                <Text style={styles.detailText}>
                  Phone: {member.user?.phone || "Not provided"}
                </Text>
              </View>

              <TouchableOpacity
                style={[
                  styles.statusButton,
                  member.status === "active"
                    ? styles.deactivateButton
                    : styles.activateButton,
                ]}
                disabled={updatingId === member._id}
                onPress={() => updateStaffStatus(member)}
              >
                <Text style={styles.statusButtonText}>
                  {updatingId === member._id
                    ? "Updating..."
                    : member.status === "active"
                      ? "Deactivate Staff"
                      : "Activate Staff"}
                </Text>
              </TouchableOpacity>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function StatCard({
  title,
  value,
  color = "#6D4AFF",
}: {
  title: string;
  value: number;
  color?: string;
}) {
  return (
    <View style={styles.statCard}>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      <Text style={styles.statLabel}>{title}</Text>
    </View>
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
  statsRow: { flexDirection: "row", gap: 10, marginBottom: 18 },
  statCard: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    padding: 14,
    borderRadius: 14,
    alignItems: "center",
  },
  statValue: { fontSize: 23, fontWeight: "800" },
  statLabel: { fontSize: 11, color: "#64748B", marginTop: 4 },
  addButton: {
    backgroundColor: "#6D4AFF",
    padding: 15,
    borderRadius: 12,
    alignItems: "center",
    marginBottom: 18,
  },
  addButtonText: { color: "#FFFFFF", fontWeight: "800" },
  formCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 17,
    marginBottom: 20,
  },
  formTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: "#1E1B4B",
    marginBottom: 15,
  },
  input: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 10,
    padding: 13,
    marginBottom: 11,
    color: "#1E293B",
  },
  submitButton: {
    backgroundColor: "#16A34A",
    padding: 14,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 5,
  },
  submitText: { color: "#FFFFFF", fontWeight: "800" },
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
  staffCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#E9E7F5",
  },
  staffHeader: { flexDirection: "row", alignItems: "center" },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#EDE9FE",
    justifyContent: "center",
    alignItems: "center",
  },
  avatarText: { color: "#6D4AFF", fontSize: 19, fontWeight: "800" },
  staffInfo: { flex: 1, marginLeft: 11 },
  staffName: { fontSize: 15, fontWeight: "800", color: "#1E1B4B" },
  employeeId: { fontSize: 12, color: "#6D4AFF", marginTop: 3 },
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
