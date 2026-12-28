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

type Complaint = {
  _id: string;
  category: string;
  subject: string;
  description: string;
  status: "pending" | "in_progress" | "resolved" | "rejected";
  adminReply?: string;
  createdAt: string;
};

const CATEGORIES = [
  { label: "Food Quality", value: "food_quality" },
  { label: "Food Quantity", value: "food_quantity" },
  { label: "Cleanliness", value: "cleanliness" },
  { label: "Staff Behavior", value: "staff_behavior" },
  { label: "Meal Timing", value: "meal_timing" },
  { label: "Payment", value: "payment" },
  { label: "Other", value: "other" },
];

const getStatusStyle = (status: Complaint["status"]) => {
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

export default function ComplaintScreen() {
  const [category, setCategory] = useState("food_quality");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");

  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const loadComplaints = useCallback(async () => {
    try {
      const response = await api.get("/complaints/my");

      const data = response.data;

      const records = Array.isArray(data)
        ? data
        : data?.complaints || data?.data?.complaints || [];

      setComplaints(records);
    } catch (error: any) {
      console.log(
        "Complaint loading error:",
        error.response?.data || error.message,
      );

      Alert.alert(
        "Error",
        error.response?.data?.message || "Unable to load complaints.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadComplaints();
  }, [loadComplaints]);

  const handleSubmit = async () => {
    if (!subject.trim() || !description.trim()) {
      Alert.alert(
        "Missing information",
        "Please enter subject and description.",
      );
      return;
    }

    if (subject.trim().length > 120) {
      Alert.alert("Invalid subject", "Subject cannot exceed 120 characters.");
      return;
    }

    if (description.trim().length > 2000) {
      Alert.alert(
        "Invalid description",
        "Description cannot exceed 2000 characters.",
      );
      return;
    }

    try {
      setSubmitting(true);

      const response = await api.post("/complaints", {
        category,
        subject: subject.trim(),
        description: description.trim(),
      });

      Alert.alert(
        "Success",
        response.data?.message || "Complaint submitted successfully.",
      );

      setSubject("");
      setDescription("");

      await loadComplaints();
    } catch (error: any) {
      console.log(
        "Complaint submission error:",
        error.response?.data || error.message,
      );

      Alert.alert(
        "Submission failed",
        error.response?.data?.message || "Unable to submit complaint.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRefresh = () => {
    setRefreshing(true);
    loadComplaints();
  };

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
          <Text style={styles.title}>Complaints & Feedback</Text>
          <Text style={styles.subtitle}>
            Share your concerns with your mess administration.
          </Text>
        </View>

        {/* Complaint Form */}
        <View style={styles.formCard}>
          <Text style={styles.sectionTitle}>Submit a Complaint</Text>

          <Text style={styles.label}>Complaint Category</Text>

          <View style={styles.categoryContainer}>
            {CATEGORIES.map((item) => (
              <TouchableOpacity
                key={item.value}
                style={[
                  styles.categoryButton,
                  category === item.value && styles.selectedCategory,
                ]}
                onPress={() => setCategory(item.value)}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.categoryText,
                    category === item.value && styles.selectedCategoryText,
                  ]}
                >
                  {item.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.label}>Subject</Text>

          <TextInput
            style={styles.input}
            placeholder="Enter complaint subject"
            placeholderTextColor="#A09CAD"
            value={subject}
            onChangeText={setSubject}
            maxLength={120}
          />

          <Text style={styles.label}>Description</Text>

          <TextInput
            style={[styles.input, styles.descriptionInput]}
            placeholder="Explain your complaint in detail..."
            placeholderTextColor="#A09CAD"
            multiline
            textAlignVertical="top"
            value={description}
            onChangeText={setDescription}
            maxLength={2000}
          />

          <TouchableOpacity
            style={[styles.submitButton, submitting && styles.disabledButton]}
            onPress={handleSubmit}
            disabled={submitting}
            activeOpacity={0.8}
          >
            {submitting ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.submitButtonText}>Submit Complaint</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Complaint History */}
        <View style={styles.historyHeader}>
          <Text style={styles.sectionTitle}>My Complaints</Text>
          <Text style={styles.count}>{complaints.length} Total</Text>
        </View>

        {loading ? (
          <ActivityIndicator
            size="large"
            color="#6D4AFF"
            style={{ marginTop: 25 }}
          />
        ) : complaints.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyIcon}>📋</Text>
            <Text style={styles.emptyTitle}>No complaints yet</Text>
            <Text style={styles.emptyText}>
              Your submitted complaints will appear here.
            </Text>
          </View>
        ) : (
          complaints.map((item) => {
            const statusStyle = getStatusStyle(item.status);

            const categoryLabel =
              CATEGORIES.find((c) => c.value === item.category)?.label ||
              item.category;

            return (
              <View key={item._id} style={styles.complaintCard}>
                <View style={styles.complaintTop}>
                  <Text style={styles.complaintCategory}>{categoryLabel}</Text>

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

                <Text style={styles.complaintSubject}>{item.subject}</Text>

                <Text style={styles.complaintDescription}>
                  {item.description}
                </Text>

                <Text style={styles.dateText}>
                  Submitted:{" "}
                  {new Date(item.createdAt).toLocaleDateString("en-IN")}
                </Text>

                {!!item.adminReply?.trim() && (
                  <View style={styles.replyBox}>
                    <Text style={styles.replyTitle}>Admin Response</Text>
                    <Text style={styles.replyText}>{item.adminReply}</Text>
                  </View>
                )}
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
    padding: 20,
    paddingBottom: 40,
  },

  header: {
    marginBottom: 22,
  },

  title: {
    fontSize: 24,
    fontWeight: "800",
    color: "#201D35",
  },

  subtitle: {
    fontSize: 13,
    color: "#858194",
    marginTop: 7,
    lineHeight: 20,
  },

  formCard: {
    backgroundColor: "#FFFFFF",
    padding: 18,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#EFEDF5",
    marginBottom: 28,
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#302D43",
  },

  label: {
    fontSize: 13,
    fontWeight: "700",
    color: "#49465B",
    marginTop: 18,
    marginBottom: 9,
  },

  categoryContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },

  categoryButton: {
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: "#F5F3FA",
    borderWidth: 1,
    borderColor: "#EFEDF5",
  },

  selectedCategory: {
    backgroundColor: "#6D4AFF",
    borderColor: "#6D4AFF",
  },

  categoryText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#625F73",
  },

  selectedCategoryText: {
    color: "#FFFFFF",
  },

  input: {
    backgroundColor: "#FAF9FD",
    borderWidth: 1,
    borderColor: "#EAE7F2",
    borderRadius: 11,
    paddingHorizontal: 13,
    paddingVertical: 13,
    fontSize: 14,
    color: "#302D43",
  },

  descriptionInput: {
    height: 115,
  },

  submitButton: {
    backgroundColor: "#6D4AFF",
    height: 50,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 22,
  },

  disabledButton: {
    opacity: 0.6,
  },

  submitButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },

  historyHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },

  count: {
    fontSize: 12,
    color: "#6D4AFF",
    fontWeight: "700",
  },

  emptyCard: {
    backgroundColor: "#FFFFFF",
    padding: 28,
    borderRadius: 16,
    alignItems: "center",
  },

  emptyIcon: {
    fontSize: 35,
    marginBottom: 10,
  },

  emptyTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#302D43",
  },

  emptyText: {
    fontSize: 13,
    color: "#858194",
    marginTop: 6,
    textAlign: "center",
  },

  complaintCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 17,
    borderWidth: 1,
    borderColor: "#EFEDF5",
    marginBottom: 13,
  },

  complaintTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
  },

  complaintCategory: {
    fontSize: 12,
    fontWeight: "700",
    color: "#6D4AFF",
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

  complaintSubject: {
    fontSize: 16,
    fontWeight: "800",
    color: "#302D43",
    marginTop: 13,
  },

  complaintDescription: {
    fontSize: 13,
    color: "#77758A",
    lineHeight: 20,
    marginTop: 7,
  },

  dateText: {
    fontSize: 11,
    color: "#A09CAD",
    marginTop: 12,
  },

  replyBox: {
    backgroundColor: "#F3F0FF",
    padding: 13,
    borderRadius: 10,
    marginTop: 14,
  },

  replyTitle: {
    fontSize: 12,
    fontWeight: "800",
    color: "#6D4AFF",
    marginBottom: 6,
  },

  replyText: {
    fontSize: 13,
    color: "#49465B",
    lineHeight: 19,
  },
});
