import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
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

export default function AdminAnnouncementScreen() {
  const [messes, setMesses] = useState<Mess[]>([]);
  const [selectedMess, setSelectedMess] = useState("");
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const loadMesses = useCallback(async () => {
    try {
      setLoading(true);

      const response = await api.get("/messes");

      const data =
        response.data?.messes ??
        response.data?.data?.messes ??
        response.data?.data ??
        response.data;

      const messList = Array.isArray(data) ? data : [];

      setMesses(messList);

      if (messList.length > 0) {
        setSelectedMess((previous) =>
          messList.some((mess: Mess) => mess._id === previous)
            ? previous
            : messList[0]._id,
        );
      } else {
        setSelectedMess("");
      }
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
    }
  }, []);

  useEffect(() => {
    loadMesses();
  }, [loadMesses]);

  const sendAnnouncement = async () => {
    if (sending) return;

    if (!selectedMess) {
      Alert.alert("Select Mess", "Please select a mess first.");
      return;
    }

    if (!title.trim()) {
      Alert.alert("Missing Title", "Please enter an announcement title.");
      return;
    }

    if (title.trim().length > 120) {
      Alert.alert("Invalid Title", "Title cannot exceed 120 characters.");
      return;
    }

    if (!message.trim()) {
      Alert.alert("Missing Message", "Please enter an announcement message.");
      return;
    }

    if (message.trim().length > 2000) {
      Alert.alert("Invalid Message", "Message cannot exceed 2000 characters.");
      return;
    }

    try {
      console.log("Sending announcement...");
      console.log("Selected mess:", selectedMess);

      setSending(true);

      const response = await api.post(`/announcements/${selectedMess}`, {
        title: title.trim(),
        message: message.trim(),
      });

      console.log("Announcement API response:", response.data);

      const sentCount =
        response.data?.sentCount ?? response.data?.data?.sentCount ?? 0;

      Alert.alert(
        "Announcement Sent",
        response.data?.message ||
          `Announcement sent successfully to ${sentCount} students.`,
      );

      setTitle("");
      setMessage("");
    } catch (error: any) {
      console.error(
        "Send announcement error:",
        error.response?.data || error.message,
      );

      const errorMessage =
        error.response?.data?.message ||
        error.message ||
        "Unable to send announcement. Please try again.";

      Alert.alert("Sending Failed", errorMessage);
    } finally {
      setSending(false);
    }
  };

  const handleSendAnnouncement = () => {
    console.log("Send Announcement button pressed");
    sendAnnouncement();
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#6D4AFF" />
        <Text style={styles.loadingText}>Loading messes...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.header}>
            <Text style={styles.brand}>RozBhoj</Text>
            <Text style={styles.heading}>Send Announcement</Text>
            <Text style={styles.subtitle}>
              Share important updates with your students.
            </Text>
          </View>

          <View style={styles.infoCard}>
            <Text style={styles.infoEmoji}>📢</Text>
            <View style={styles.infoTextContainer}>
              <Text style={styles.infoTitle}>Student Announcement</Text>
              <Text style={styles.infoDescription}>
                Your announcement will appear in the notifications of all active
                students belonging to the selected mess.
              </Text>
            </View>
          </View>

          {/* Select Mess */}
          <Text style={styles.label}>Select Mess *</Text>

          {messes.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>
                No mess facilities found. Please create a mess first.
              </Text>
            </View>
          ) : (
            <View style={styles.messList}>
              {messes.map((mess) => (
                <TouchableOpacity
                  key={mess._id}
                  style={[
                    styles.messOption,
                    selectedMess === mess._id && styles.selectedMessOption,
                  ]}
                  onPress={() => setSelectedMess(mess._id)}
                  activeOpacity={0.75}
                >
                  <View style={styles.messOptionInfo}>
                    <Text
                      style={[
                        styles.messName,
                        selectedMess === mess._id && styles.selectedMessText,
                      ]}
                    >
                      {mess.name}
                    </Text>

                    {mess.code ? (
                      <Text style={styles.messCode}>Code: {mess.code}</Text>
                    ) : null}
                  </View>

                  <View
                    style={[
                      styles.radioOuter,
                      selectedMess === mess._id && styles.radioSelected,
                    ]}
                  >
                    {selectedMess === mess._id && (
                      <View style={styles.radioInner} />
                    )}
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {/* Announcement Title */}
          <Text style={styles.label}>Announcement Title *</Text>

          <TextInput
            style={styles.input}
            placeholder="Enter announcement title"
            placeholderTextColor="#94A3B8"
            value={title}
            onChangeText={setTitle}
            maxLength={120}
          />

          <Text style={styles.characterCount}>
            {title.length}/120 characters
          </Text>

          {/* Announcement Message */}
          <Text style={styles.label}>Announcement Message *</Text>

          <TextInput
            style={[styles.input, styles.messageInput]}
            placeholder="Write your announcement here..."
            placeholderTextColor="#94A3B8"
            value={message}
            onChangeText={setMessage}
            multiline
            textAlignVertical="top"
            maxLength={2000}
          />

          <Text style={styles.characterCount}>
            {message.length}/2000 characters
          </Text>

          {/* Send Button */}
          <TouchableOpacity
            style={[
              styles.sendButton,
              (sending || messes.length === 0) && styles.disabledButton,
            ]}
            onPress={handleSendAnnouncement}
            disabled={sending || messes.length === 0}
            activeOpacity={0.8}
          >
            {sending ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.sendButtonText}>📢 Send Announcement</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.refreshButton}
            onPress={loadMesses}
            disabled={loading || sending}
          >
            <Text style={styles.refreshText}>↻ Refresh Mess List</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  container: {
    flex: 1,
    backgroundColor: "#F7F7FC",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F7F7FC",
  },
  loadingText: {
    marginTop: 12,
    color: "#64748B",
  },
  content: {
    padding: 20,
    paddingBottom: 45,
  },
  header: {
    marginBottom: 22,
  },
  brand: {
    color: "#6D4AFF",
    fontSize: 15,
    fontWeight: "800",
  },
  heading: {
    fontSize: 25,
    fontWeight: "800",
    color: "#1E1B4B",
    marginTop: 7,
  },
  subtitle: {
    color: "#64748B",
    marginTop: 7,
    fontSize: 13,
  },
  infoCard: {
    backgroundColor: "#EEE9FF",
    borderRadius: 16,
    padding: 16,
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 25,
  },
  infoEmoji: {
    fontSize: 27,
    marginRight: 12,
  },
  infoTextContainer: {
    flex: 1,
  },
  infoTitle: {
    color: "#4C32B8",
    fontSize: 15,
    fontWeight: "800",
  },
  infoDescription: {
    color: "#5B4B91",
    fontSize: 12,
    lineHeight: 19,
    marginTop: 5,
  },
  label: {
    color: "#1E1B4B",
    fontSize: 14,
    fontWeight: "800",
    marginBottom: 10,
    marginTop: 8,
  },
  messList: {
    gap: 10,
    marginBottom: 18,
  },
  messOption: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E9E7F5",
    borderRadius: 13,
    padding: 15,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  selectedMessOption: {
    borderColor: "#6D4AFF",
    backgroundColor: "#F3F0FF",
  },
  messOptionInfo: {
    flex: 1,
  },
  messName: {
    color: "#1E1B4B",
    fontSize: 14,
    fontWeight: "700",
  },
  selectedMessText: {
    color: "#5B3BD6",
  },
  messCode: {
    color: "#64748B",
    fontSize: 11,
    marginTop: 5,
  },
  radioOuter: {
    width: 21,
    height: 21,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: "#CBD5E1",
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 10,
  },
  radioSelected: {
    borderColor: "#6D4AFF",
  },
  radioInner: {
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: "#6D4AFF",
  },
  emptyCard: {
    padding: 18,
    backgroundColor: "#FFFFFF",
    borderRadius: 13,
    marginBottom: 18,
  },
  emptyText: {
    color: "#64748B",
    fontSize: 13,
  },
  input: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E0EC",
    borderRadius: 12,
    paddingHorizontal: 15,
    paddingVertical: 13,
    color: "#1E1B4B",
    fontSize: 14,
  },
  messageInput: {
    minHeight: 145,
    paddingTop: 14,
  },
  characterCount: {
    textAlign: "right",
    color: "#94A3B8",
    fontSize: 11,
    marginTop: 6,
    marginBottom: 12,
  },
  sendButton: {
    backgroundColor: "#6D4AFF",
    padding: 16,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 15,
    minHeight: 53,
  },
  disabledButton: {
    opacity: 0.55,
  },
  sendButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "800",
  },
  refreshButton: {
    alignItems: "center",
    padding: 15,
    marginTop: 8,
  },
  refreshText: {
    color: "#6D4AFF",
    fontWeight: "700",
    fontSize: 13,
  },
});
