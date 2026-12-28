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

type Mess = {
  _id: string;
  name: string;
  code: string;
  collegeName: string;
  address?: string;
  contactNumber?: string;
  isActive: boolean;
};

export default function AdminMessScreen({ navigation }: any) {
  const [messes, setMesses] = useState<Mess[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [updatingId, setUpdatingId] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState("");

  const [name, setName] = useState("");
  const [collegeName, setCollegeName] = useState("");
  const [address, setAddress] = useState("");
  const [contactNumber, setContactNumber] = useState("");
  const [search, setSearch] = useState("");

  const loadMesses = async () => {
    try {
      const response = await api.get("/messes");

      const data = response.data.messes || [];

      setMesses(Array.isArray(data) ? data : []);
    } catch (error: any) {
      console.error(
        "Load messes error:",
        error.response?.data || error.message,
      );

      Alert.alert(
        "Error",
        error.response?.data?.message || "Unable to load messes.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadMesses();
    }, []),
  );

  const resetForm = () => {
    setName("");
    setCollegeName("");
    setAddress("");
    setContactNumber("");
    setEditingId("");
    setShowForm(false);
  };

  const openEditForm = async (mess: Mess) => {
    try {
      const response = await api.get(`/messes/${mess._id}`);
      const data = response.data.mess;

      setEditingId(mess._id);
      setName(data.name || "");
      setCollegeName(data.collegeName || "");
      setAddress(data.address || "");
      setContactNumber(data.contactNumber || "");
      setShowForm(true);
    } catch (error: any) {
      Alert.alert(
        "Error",
        error.response?.data?.message || "Unable to load mess details.",
      );
    }
  };

  const saveMess = async () => {
    if (!name.trim() || !collegeName.trim()) {
      Alert.alert(
        "Required Fields",
        "Mess name and college name are required.",
      );
      return;
    }

    try {
      setSaving(true);

      const payload = {
        name: name.trim(),
        collegeName: collegeName.trim(),
        address: address.trim(),
        contactNumber: contactNumber.trim(),
      };

      if (editingId) {
        await api.put(`/messes/${editingId}`, payload);
        Alert.alert("Success", "Mess details updated successfully.");
      } else {
        const response = await api.post("/messes", payload);

        Alert.alert(
          "Mess Created",
          `Registration Code: ${
            response.data.registrationCode ||
            response.data.mess?.code ||
            "Generated"
          }`,
        );
      }

      resetForm();
      await loadMesses();
    } catch (error: any) {
      Alert.alert(
        "Error",
        error.response?.data?.message || "Unable to save mess details.",
      );
    } finally {
      setSaving(false);
    }
  };

  const toggleMessStatus = (mess: Mess) => {
    const nextStatus = !mess.isActive;

    Alert.alert(
      "Confirm Action",
      `Are you sure you want to ${
        nextStatus ? "activate" : "deactivate"
      } ${mess.name}?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Confirm",
          onPress: async () => {
            try {
              setUpdatingId(mess._id);

              await api.patch(`/messes/${mess._id}/status`, {
                isActive: nextStatus,
              });

              setMesses((previous) =>
                previous.map((item) =>
                  item._id === mess._id
                    ? { ...item, isActive: nextStatus }
                    : item,
                ),
              );

              Alert.alert(
                "Success",
                `Mess ${nextStatus ? "activated" : "deactivated"} successfully.`,
              );
            } catch (error: any) {
              Alert.alert(
                "Error",
                error.response?.data?.message ||
                  "Unable to update mess status.",
              );
            } finally {
              setUpdatingId("");
            }
          },
        },
      ],
    );
  };

  const filteredMesses = messes.filter((mess) =>
    [mess.name, mess.code, mess.collegeName, mess.address || ""]
      .join(" ")
      .toLowerCase()
      .includes(search.toLowerCase()),
  );

  const activeCount = messes.filter((mess) => mess.isActive).length;

  if (loading) {
    return (
      <SafeAreaView style={styles.loading}>
        <ActivityIndicator size="large" color="#6D4AFF" />
        <Text style={styles.loadingText}>Loading messes...</Text>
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
              loadMesses();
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
        <Text style={styles.heading}>Mess Management</Text>
        <Text style={styles.subtitle}>
          Create and manage your hostel mess facilities.
        </Text>

        <View style={styles.statsRow}>
          <StatCard title="Total Messes" value={messes.length} />
          <StatCard title="Active" value={activeCount} color="#16A34A" />
          <StatCard
            title="Inactive"
            value={messes.length - activeCount}
            color="#DC2626"
          />
        </View>

        <TouchableOpacity
          style={styles.addButton}
          onPress={() => {
            if (showForm) {
              resetForm();
            } else {
              setEditingId("");
              setName("");
              setCollegeName("");
              setAddress("");
              setContactNumber("");
              setShowForm(true);
            }
          }}
        >
          <Text style={styles.addButtonText}>
            {showForm ? "− Close Form" : "+ Add New Mess"}
          </Text>
        </TouchableOpacity>

        {showForm && (
          <View style={styles.formCard}>
            <Text style={styles.formTitle}>
              {editingId ? "Update Mess Details" : "Create New Mess"}
            </Text>

            <TextInput
              style={styles.input}
              placeholder="Mess Name *"
              value={name}
              onChangeText={setName}
            />

            <TextInput
              style={styles.input}
              placeholder="College Name *"
              value={collegeName}
              onChangeText={setCollegeName}
            />

            <TextInput
              style={styles.input}
              placeholder="Address"
              value={address}
              onChangeText={setAddress}
              multiline
            />

            <TextInput
              style={styles.input}
              placeholder="Contact Number"
              value={contactNumber}
              onChangeText={setContactNumber}
              keyboardType="phone-pad"
            />

            <TouchableOpacity
              style={styles.submitButton}
              disabled={saving}
              onPress={saveMess}
            >
              <Text style={styles.submitText}>
                {saving
                  ? "Saving..."
                  : editingId
                    ? "Update Mess"
                    : "Create Mess"}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        <TextInput
          style={styles.searchInput}
          placeholder="Search mess name, code or college..."
          value={search}
          onChangeText={setSearch}
          autoCapitalize="none"
        />

        <Text style={styles.listTitle}>
          Your Messes ({filteredMesses.length})
        </Text>

        {filteredMesses.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>No messes found.</Text>
          </View>
        ) : (
          filteredMesses.map((mess) => (
            <View key={mess._id} style={styles.messCard}>
              <View style={styles.messHeader}>
                <View style={styles.messIcon}>
                  <Text style={styles.messIconText}>M</Text>
                </View>

                <View style={styles.messInfo}>
                  <Text style={styles.messName}>{mess.name}</Text>
                  <Text style={styles.collegeName}>{mess.collegeName}</Text>
                </View>

                <View
                  style={[
                    styles.statusBadge,
                    mess.isActive ? styles.activeBadge : styles.inactiveBadge,
                  ]}
                >
                  <Text
                    style={[
                      styles.statusText,
                      mess.isActive
                        ? styles.activeStatusText
                        : styles.inactiveStatusText,
                    ]}
                  >
                    {mess.isActive ? "Active" : "Inactive"}
                  </Text>
                </View>
              </View>

              <View style={styles.codeBox}>
                <Text style={styles.codeLabel}>REGISTRATION CODE</Text>
                <Text style={styles.codeValue}>{mess.code}</Text>
              </View>

              <Text style={styles.detailText}>
                Address: {mess.address || "Not provided"}
              </Text>
              <Text style={styles.detailText}>
                Contact: {mess.contactNumber || "Not provided"}
              </Text>

              <View style={styles.actions}>
                <TouchableOpacity
                  style={styles.editButton}
                  onPress={() => openEditForm(mess)}
                >
                  <Text style={styles.editButtonText}>Edit Details</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.statusButton,
                    mess.isActive
                      ? styles.deactivateButton
                      : styles.activateButton,
                  ]}
                  disabled={updatingId === mess._id}
                  onPress={() => toggleMessStatus(mess)}
                >
                  <Text style={styles.statusButtonText}>
                    {updatingId === mess._id
                      ? "Updating..."
                      : mess.isActive
                        ? "Deactivate"
                        : "Activate"}
                  </Text>
                </TouchableOpacity>
              </View>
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
    marginBottom: 18,
  },
  listTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#1E1B4B",
    marginBottom: 14,
  },
  messCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#E9E7F5",
  },
  messHeader: { flexDirection: "row", alignItems: "center" },
  messIcon: {
    width: 44,
    height: 44,
    borderRadius: 13,
    backgroundColor: "#EDE9FE",
    alignItems: "center",
    justifyContent: "center",
  },
  messIconText: { color: "#6D4AFF", fontSize: 20, fontWeight: "800" },
  messInfo: { flex: 1, marginLeft: 11 },
  messName: { fontSize: 15, fontWeight: "800", color: "#1E1B4B" },
  collegeName: { fontSize: 12, color: "#64748B", marginTop: 4 },
  statusBadge: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 12 },
  activeBadge: { backgroundColor: "#DCFCE7" },
  inactiveBadge: { backgroundColor: "#FEE2E2" },
  statusText: { fontSize: 10, fontWeight: "800" },
  activeStatusText: { color: "#15803D" },
  inactiveStatusText: { color: "#B91C1C" },
  codeBox: {
    backgroundColor: "#F5F3FF",
    borderRadius: 10,
    padding: 12,
    marginTop: 16,
    marginBottom: 12,
  },
  codeLabel: { color: "#7C6BAF", fontSize: 10, fontWeight: "700" },
  codeValue: {
    color: "#6D4AFF",
    fontSize: 17,
    fontWeight: "900",
    marginTop: 4,
    letterSpacing: 1,
  },
  detailText: { color: "#475569", fontSize: 12, marginTop: 7 },
  actions: { flexDirection: "row", gap: 9, marginTop: 16 },
  editButton: {
    flex: 1,
    backgroundColor: "#EDE9FE",
    padding: 12,
    borderRadius: 10,
    alignItems: "center",
  },
  editButtonText: { color: "#6D4AFF", fontWeight: "700", fontSize: 12 },
  statusButton: {
    flex: 1,
    padding: 12,
    borderRadius: 10,
    alignItems: "center",
  },
  deactivateButton: { backgroundColor: "#FEE2E2" },
  activateButton: { backgroundColor: "#DCFCE7" },
  statusButtonText: { color: "#1E293B", fontWeight: "700", fontSize: 12 },
  emptyCard: {
    backgroundColor: "#FFFFFF",
    padding: 25,
    borderRadius: 14,
    alignItems: "center",
  },
  emptyText: { color: "#64748B" },
});
